import { Router, Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../db";
import {
  decryptPan,
  encryptPan,
  generateTotpSecret,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  verifyTotpCode,
} from "../utils/crypto";
import { config } from "../config";
import { AuthenticatedRequest, requireAdmin, requireAuth } from "../middleware/auth";
import { rateLimit } from "../middleware/rateLimit";
import { verifyFirebaseIdToken } from "../services/firebaseAuth";
import {
  evaluateAgeCompliance,
  signParentalConsentToken,
} from "../services/compliance";
import { sendEmail } from "../services/email/mailer";

export const authRouter = Router();
const BCRYPT_ROUNDS = 12;

const sendOtpSchema = z.object({
  identifier: z.string().min(4), // phone or email
});

const verifyOtpSchema = z.object({
  identifier: z.string().min(4),
  otp: z.string().min(4).max(8),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name."),
  phone: z.string().trim().min(10, "Enter a valid 10-digit Indian mobile number."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .optional()
    .or(z.literal("")),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(72, "Password must be 72 characters or fewer."),
  dateOfBirth: z
    .string()
    .min(8, "Date of birth is required for age verification."),
  guardianEmail: z
    .string()
    .trim()
    .email("Please enter a valid guardian email address.")
    .optional()
    .or(z.literal("")),
  marketingOptIn: z.boolean().optional().default(false),
});

const customerLoginSchema = z.object({
  identifier: z.string().min(4),
  password: z.string().min(4).max(72),
  totpCode: z.string().trim().optional(),
});

const adminLoginSchema = z.object({
  identifier: z.string().min(4),
  password: z.string().min(4).max(72),
  totpCode: z.string().trim().optional(),
});

const firebaseAuthSchema = z.object({
  idToken: z.string().min(20),
  mode: z.enum(["signin", "register", "google"]).optional().default("signin"),
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().optional(),
  password: z.string().min(6).max(72).optional(),
  dateOfBirth: z.string().optional(),
  guardianEmail: z.string().trim().email().optional().or(z.literal("")),
  marketingOptIn: z.boolean().optional(),
});

interface SessionUserRecord {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  role: string;
  tier: string;
  rewardPoints: number;
  memberSince: number;
  avatarUrl: string | null;
  panNumberEnc: string | null;
  panLast4: string | null;
  mfaEnabled?: boolean;
  dateOfBirth?: Date | null;
  isAgeVerified?: boolean;
  parentalConsentStatus?: string;
  marketingOptIn?: boolean;
}

function getAuthCookieOptions(maxAgeMs: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: config.isProduction,
    path: "/",
    maxAge: maxAgeMs,
  };
}

function isAccountSuspended(user: { role: string }, res: Response): boolean {
  if (user.role === "suspended") {
    res.status(403).json({
      error: "Your account has been suspended by an administrator.",
    });
    return true;
  }
  return false;
}

function issueAuthSession(
  res: Response,
  user: SessionUserRecord,
  statusCode = 200,
  extra: Record<string, unknown> = {}
) {
  const payload = {
    sub: user.id,
    role: user.role as "customer" | "admin",
    phone: user.phone,
    name: user.name,
  };

  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  res.cookie("devi_access", accessToken, getAuthCookieOptions(15 * 60 * 1000));
  res.cookie("devi_refresh", refreshToken, getAuthCookieOptions(30 * 24 * 60 * 60 * 1000));

  const isWebBrowserClient = res.req?.headers?.["x-client-platform"] === "web";
  return res.status(statusCode).json({
    ...(isWebBrowserClient ? {} : { accessToken }),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      tier: user.tier,
      rewardPoints: user.rewardPoints,
      memberSince: user.memberSince,
      avatarUrl: user.avatarUrl,
      panVerified: Boolean(user.panNumberEnc),
      panLast4: user.panLast4,
      mfaEnabled: Boolean(user.mfaEnabled),
      dateOfBirth: user.dateOfBirth ?? null,
      isAgeVerified: Boolean(user.isAgeVerified),
      parentalConsentStatus: user.parentalConsentStatus ?? "NOT_REQUIRED",
      marketingOptIn: Boolean(user.marketingOptIn),
    },
    ...extra,
  });
}

function normalizeIdentifier(raw: string): {
  type: "phone" | "email";
  value: string;
} {
  const trimmed = raw.trim();
  if (trimmed.includes("@")) {
    return { type: "email", value: trimmed.toLowerCase() };
  }
  const digits = trimmed.replace(/\D/g, "");
  const phone = digits.length > 10 ? digits.slice(-10) : digits;
  return { type: "phone", value: phone };
}

authRouter.post(
  "/auth/send-otp",
  rateLimit("send-otp", 20, 60),
  async (req: Request, res: Response) => {
    const parsed = sendOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please enter a valid mobile number or email." });
      return;
    }

    const { type, value } = normalizeIdentifier(parsed.data.identifier);
    if (type === "phone" && !/^[6-9]\d{9}$/.test(value)) {
      res.status(400).json({ error: "Enter a valid 10-digit Indian mobile number." });
      return;
    }

    const existingUser =
      type === "email"
        ? await prisma.user.findUnique({ where: { email: value } })
        : await prisma.user.findUnique({ where: { phone: value } });
    if (!existingUser) {
      res.status(404).json({
        error: "No account found with this mobile number or email. Please create a new account first.",
      });
      return;
    }
    if (isAccountSuspended(existingUser, res)) return;
    if (existingUser.role === "admin") {
      res.status(403).json({
        error: "Administrator accounts must sign in with admin credentials.",
      });
      return;
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const otpHash = await bcrypt.hash(otpCode, BCRYPT_ROUNDS);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.otpSession.create({
      data: {
        identifier: value,
        otpHash,
        expiresAt,
      },
    });

    res.json({
      sent: true,
      channel: type,
      identifier: value,
      expiresInSeconds: 600,
    });
  }
);

authRouter.post(
  "/auth/verify-otp",
  rateLimit("verify-otp", 30, 60),
  async (req: Request, res: Response) => {
    const parsed = verifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid OTP request payload." });
      return;
    }

    const { type, value } = normalizeIdentifier(parsed.data.identifier);
    const otp = parsed.data.otp.trim();

    const user =
      type === "email"
        ? await prisma.user.findUnique({ where: { email: value } })
        : await prisma.user.findUnique({ where: { phone: value } });

    if (!user) {
      res.status(404).json({
        error: "No account found with this mobile number or email. Please create a new account first.",
      });
      return;
    }
    if (isAccountSuspended(user, res)) return;

    if (user.role === "admin") {
      res.status(403).json({
        error: "Administrator accounts must sign in using admin credentials.",
      });
      return;
    }

    const latestOtp = await prisma.otpSession.findFirst({
      where: { identifier: value },
      orderBy: { createdAt: "desc" },
    });

    if (!latestOtp || latestOtp.expiresAt < new Date()) {
      res.status(401).json({ error: "OTP expired. Please request a new code." });
      return;
    }
    if (latestOtp.attempts >= 5) {
      res.status(429).json({
        error: "Too many failed OTP attempts. Please request a new OTP.",
      });
      return;
    }
    const valid = await bcrypt.compare(otp, latestOtp.otpHash);
    if (!valid) {
      await prisma.otpSession.update({
        where: { id: latestOtp.id },
        data: { attempts: { increment: 1 } },
      });
      res.status(401).json({ error: "Incorrect OTP code." });
      return;
    }

    // Prevent OTP replay within validity window
    await prisma.otpSession.deleteMany({ where: { identifier: value } });

    issueAuthSession(res, user);
  }
);

authRouter.post(
  "/auth/firebase",
  rateLimit("firebase-auth", 30, 60),
  async (req: Request, res: Response) => {
    const parsed = firebaseAuthSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error:
          parsed.error.issues[0]?.message ||
          "Invalid Firebase authentication request.",
      });
      return;
    }

    let fbUser;
    try {
      fbUser = await verifyFirebaseIdToken(parsed.data.idToken);
    } catch (err) {
      res.status(401).json({
        error:
          err instanceof Error
            ? err.message
            : "Invalid or expired Firebase token.",
      });
      return;
    }

    if (!fbUser.email) {
      res.status(400).json({
        error: "A valid email address from Firebase Authentication is required.",
      });
      return;
    }

    const mode = parsed.data.mode;
    const normalizedEmail = fbUser.email;
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (mode === "register") {
      if (existingUser) {
        res.status(409).json({
          error: "An account with this email already exists. Please sign in.",
        });
        return;
      }

      if (!parsed.data.name || parsed.data.name.trim().length < 2) {
        res.status(400).json({ error: "Please enter your full name." });
        return;
      }

      const rawPhone = parsed.data.phone || fbUser.phoneNumber || "";
      const { value: normalizedPhone } = normalizeIdentifier(rawPhone);
      if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
        res.status(400).json({
          error: "Enter a valid 10-digit Indian mobile number.",
        });
        return;
      }

      const existingPhone = await prisma.user.findUnique({
        where: { phone: normalizedPhone },
      });
      if (existingPhone) {
        res.status(409).json({
          error:
            "An account with this mobile number already exists. Please sign in.",
        });
        return;
      }

      const ageEval = evaluateAgeCompliance({
        dateOfBirthRaw: parsed.data.dateOfBirth || "",
        guardianEmail: parsed.data.guardianEmail,
        subscriberEmail: normalizedEmail,
      });
      if (!ageEval.allowed) {
        res.status(ageEval.code === "MINOR_BLOCKED" ? 403 : 400).json({
          error: ageEval.error,
          code: ageEval.code,
        });
        return;
      }

      const passwordSource =
        parsed.data.password || crypto.randomBytes(24).toString("hex");
      const passwordHash = await bcrypt.hash(passwordSource, BCRYPT_ROUNDS);

      const user = await prisma.user.create({
        data: {
          name: parsed.data.name.trim(),
          phone: normalizedPhone,
          email: normalizedEmail,
          passwordHash,
          role: "customer",
          tier: "Silver Patron",
          rewardPoints: 0,
          memberSince: new Date().getFullYear(),
          avatarUrl: fbUser.picture,
          dateOfBirth: ageEval.dateOfBirth,
          isAgeVerified: ageEval.isAgeVerified,
          parentalConsentStatus: ageEval.parentalConsentStatus,
          guardianEmail: ageEval.guardianEmail,
          marketingOptIn: Boolean(parsed.data.marketingOptIn),
        },
      });

      if (ageEval.isMinor && ageEval.guardianEmail) {
        const consentToken = signParentalConsentToken(user.id, ageEval.guardianEmail);
        const apiBase = (config.apiPublicUrl || "http://localhost:4000").replace(/\/+$/, "");
        const verifyUrl = `${apiBase}/api/auth/parental-consent/verify?token=${encodeURIComponent(consentToken)}`;
        await sendEmail({
          category: "transactional",
          userId: user.id,
          to: ageEval.guardianEmail,
          subject: "DEVI — Verifiable Parental Consent Request (DPDP Act 2023)",
          htmlBody: `<p>Approve parental consent for ${user.name}: <a href="${verifyUrl}">Verify Consent</a></p>`,
        });
      }

      issueAuthSession(res, user, 201, {
        firebaseUid: fbUser.uid,
        emailVerified: fbUser.emailVerified,
        requiresAgeVerification: !user.isAgeVerified,
      });
      return;
    }

    // mode === "signin" | "google"
    if (existingUser) {
      if (isAccountSuspended(existingUser, res)) return;
      // Security anti-hijack guard:
      // If an attacker registers an unverified Firebase password user for an existing DB email
      // (such as an existing customer or admin), reject unless email is verified or existing bcrypt password matches.
      if (!fbUser.emailVerified) {
        if (!parsed.data.password) {
          res.status(403).json({
            error:
              "Please verify your email address via the verification link in your inbox before signing in.",
          });
          return;
        }
        const passwordMatches = await bcrypt.compare(
          parsed.data.password,
          existingUser.passwordHash
        );
        if (!passwordMatches) {
          res.status(401).json({
            error: "Incorrect password or unverified account.",
          });
          return;
        }
      }

      const updatedUser =
        !existingUser.avatarUrl && fbUser.picture
          ? await prisma.user.update({
              where: { id: existingUser.id },
              data: { avatarUrl: fbUser.picture },
            })
          : existingUser;

      issueAuthSession(res, updatedUser, 200, {
        firebaseUid: fbUser.uid,
        emailVerified: fbUser.emailVerified,
      });
      return;
    }

    const isVerifiedFirebaseUser =
      fbUser.emailVerified || (mode === "google" && fbUser.signInProvider === "google.com");

    if (!isVerifiedFirebaseUser) {
      if (mode !== "google") {
        res.status(404).json({
          error:
            "No account found with this email. Please create a new account first.",
        });
        return;
      }
      res.status(401).json({
        error: "Google account email must be verified to sign in.",
      });
      return;
    }

    let finalPhone = `g-${fbUser.uid.slice(0, 14)}`;
    if (parsed.data.phone || fbUser.phoneNumber) {
      const { value: cleanedPhone } = normalizeIdentifier(
        parsed.data.phone || fbUser.phoneNumber || ""
      );
      if (/^[6-9]\d{9}$/.test(cleanedPhone)) {
        const clash = await prisma.user.findUnique({
          where: { phone: cleanedPhone },
        });
        if (!clash) {
          finalPhone = cleanedPhone;
        }
      }
    }

    const displayName = (
      parsed.data.name ||
      fbUser.name ||
      normalizedEmail.split("@")[0] ||
      "DEVI Patron"
    ).slice(0, 100);
    const passwordSeed =
      parsed.data.password || crypto.randomBytes(24).toString("hex");
    const oauthPasswordHash = await bcrypt.hash(passwordSeed, 10);

    let oauthAgeFields: {
      dateOfBirth?: Date;
      isAgeVerified: boolean;
      parentalConsentStatus: string;
      guardianEmail?: string | null;
    } = {
      isAgeVerified: false,
      parentalConsentStatus: "NOT_REQUIRED",
    };

    if (parsed.data.dateOfBirth) {
      const evalOauth = evaluateAgeCompliance({
        dateOfBirthRaw: parsed.data.dateOfBirth,
        guardianEmail: parsed.data.guardianEmail,
        subscriberEmail: normalizedEmail,
      });
      if (!evalOauth.allowed) {
        res.status(evalOauth.code === "MINOR_BLOCKED" ? 403 : 400).json({
          error: evalOauth.error,
          code: evalOauth.code,
        });
        return;
      }
      oauthAgeFields = {
        dateOfBirth: evalOauth.dateOfBirth,
        isAgeVerified: evalOauth.isAgeVerified,
        parentalConsentStatus: evalOauth.parentalConsentStatus,
        guardianEmail: evalOauth.guardianEmail,
      };
    }

    const syncedFirebaseUser = await prisma.user.create({
      data: {
        name: displayName,
        phone: finalPhone,
        email: normalizedEmail,
        passwordHash: oauthPasswordHash,
        role: "customer",
        tier: "Silver Patron",
        rewardPoints: 0,
        memberSince: new Date().getFullYear(),
        avatarUrl: fbUser.picture,
        dateOfBirth: oauthAgeFields.dateOfBirth,
        isAgeVerified: oauthAgeFields.isAgeVerified,
        parentalConsentStatus: oauthAgeFields.parentalConsentStatus,
        guardianEmail: oauthAgeFields.guardianEmail ?? null,
        marketingOptIn: Boolean(parsed.data.marketingOptIn),
      },
    });

    issueAuthSession(res, syncedFirebaseUser, 201, {
      firebaseUid: fbUser.uid,
      emailVerified: fbUser.emailVerified,
      isNewGoogleUser: mode === "google",
      requiresAgeVerification: !syncedFirebaseUser.isAgeVerified,
    });
  }
);

authRouter.post(
  "/auth/register",
  rateLimit("register", 10, 60),
  async (req: Request, res: Response) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Invalid registration details.",
      });
      return;
    }

    const { value: normalizedPhone } = normalizeIdentifier(parsed.data.phone);
    if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
      res.status(400).json({
        error: "Enter a valid 10-digit Indian mobile number.",
      });
      return;
    }

    const normalizedEmail = parsed.data.email?.trim()
      ? parsed.data.email.trim().toLowerCase()
      : null;

    const existingPhone = await prisma.user.findUnique({
      where: { phone: normalizedPhone },
    });
    if (existingPhone) {
      res.status(409).json({
        error: "An account with this mobile number already exists. Please sign in.",
      });
      return;
    }

    if (normalizedEmail) {
      const existingEmail = await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });
      if (existingEmail) {
        res.status(409).json({
          error: "An account with this email already exists. Please sign in.",
        });
        return;
      }
    }

    const ageEval = evaluateAgeCompliance({
      dateOfBirthRaw: parsed.data.dateOfBirth,
      guardianEmail: parsed.data.guardianEmail,
      subscriberEmail: normalizedEmail,
    });
    if (!ageEval.allowed) {
      res.status(ageEval.code === "MINOR_BLOCKED" ? 403 : 400).json({
        error: ageEval.error,
        code: ageEval.code,
      });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, BCRYPT_ROUNDS);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name.trim(),
        phone: normalizedPhone,
        email: normalizedEmail,
        passwordHash,
        role: "customer",
        tier: "Silver Patron",
        rewardPoints: 0,
        memberSince: new Date().getFullYear(),
        dateOfBirth: ageEval.dateOfBirth,
        isAgeVerified: ageEval.isAgeVerified,
        parentalConsentStatus: ageEval.parentalConsentStatus,
        guardianEmail: ageEval.guardianEmail,
        marketingOptIn: Boolean(parsed.data.marketingOptIn),
      },
    });

    if (ageEval.isMinor && ageEval.guardianEmail) {
      const consentToken = signParentalConsentToken(user.id, ageEval.guardianEmail);
      const apiBase = (config.apiPublicUrl || "http://localhost:4000").replace(/\/+$/, "");
      const verifyUrl = `${apiBase}/api/auth/parental-consent/verify?token=${encodeURIComponent(consentToken)}`;
      await sendEmail({
        category: "transactional",
        userId: user.id,
        to: ageEval.guardianEmail,
        subject: "DEVI — Verifiable Parental Consent Request (DPDP Act 2023)",
        htmlBody: `<p>Approve parental consent for ${user.name}: <a href="${verifyUrl}">Verify Consent</a></p>`,
      });
    }

    issueAuthSession(res, user, 201, {
      requiresAgeVerification: !user.isAgeVerified,
    });
  }
);

authRouter.post(
  "/auth/login",
  rateLimit("customer-login", 30, 60),
  async (req: Request, res: Response) => {
    const parsed = customerLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please enter your mobile/email and password." });
      return;
    }

    const { type, value } = normalizeIdentifier(parsed.data.identifier);
    const user =
      type === "email"
        ? await prisma.user.findUnique({ where: { email: value } })
        : await prisma.user.findUnique({ where: { phone: value } });

    if (!user) {
      res.status(404).json({
        error: "No account found with this mobile number or email. Please create a new account first.",
      });
      return;
    }
    if (isAccountSuspended(user, res)) return;

    const passwordValid = await bcrypt.compare(
      parsed.data.password,
      user.passwordHash
    );
    if (!passwordValid) {
      res.status(401).json({ error: "Incorrect password." });
      return;
    }

    if (user.role === "admin" && user.mfaEnabled && user.totpSecretEnc) {
      const code = (parsed.data.totpCode || "").trim();
      if (!code) {
        res.status(200).json({
          mfaRequired: true,
          message: "Enter the 6-digit authenticator code for this admin account.",
        });
        return;
      }
      if (!verifyTotpCode(decryptPan(user.totpSecretEnc), code)) {
        res.status(401).json({ error: "Invalid MFA authenticator code." });
        return;
      }
    }

    issueAuthSession(res, user, 200, {
      firebaseSyncEmail: user.email || null,
    });
  }
);

authRouter.post(
  "/auth/admin-login",
  rateLimit("admin-login", 20, 60),
  async (req: Request, res: Response) => {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please enter valid admin credentials." });
      return;
    }

    const { type, value } = normalizeIdentifier(parsed.data.identifier);
    const user =
      type === "email"
        ? await prisma.user.findUnique({ where: { email: value } })
        : await prisma.user.findUnique({ where: { phone: value } });

    if (!user || user.role !== "admin") {
      res.status(401).json({ error: "Invalid admin credentials." });
      return;
    }

    const passwordValid = await bcrypt.compare(
      parsed.data.password,
      user.passwordHash
    );
    if (!passwordValid) {
      res.status(401).json({ error: "Invalid admin credentials." });
      return;
    }

    if (user.mfaEnabled && user.totpSecretEnc) {
      const code = (parsed.data.totpCode || "").trim();
      if (!code) {
        res.status(200).json({
          mfaRequired: true,
          message: "Enter the 6-digit authenticator code for this admin account.",
        });
        return;
      }
      if (!verifyTotpCode(decryptPan(user.totpSecretEnc), code)) {
        res.status(401).json({ error: "Invalid MFA authenticator code." });
        return;
      }
    }

    issueAuthSession(res, user);
  }
);

authRouter.post(
  "/auth/admin/mfa/setup",
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    const admin = await prisma.user.findUnique({ where: { id: req.user!.sub } });
    if (!admin) {
      res.status(404).json({ error: "Admin account not found." });
      return;
    }
    const secret = generateTotpSecret();
    await prisma.user.update({
      where: { id: admin.id },
      data: { totpSecretEnc: encryptPan(secret) },
    });
    const label = encodeURIComponent(`DEVI:${admin.email || admin.phone}`);
    const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=DEVI%20Jewels&algorithm=SHA1&digits=6&period=30`;
    res.json({ otpauthUrl, manualSecret: secret, mfaEnabled: admin.mfaEnabled });
  }
);

authRouter.post(
  "/auth/admin/mfa/enable",
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({ totpCode: z.string().regex(/^\d{6}$/) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Enter a valid 6-digit authenticator code." });
      return;
    }
    const admin = await prisma.user.findUnique({ where: { id: req.user!.sub } });
    if (!admin?.totpSecretEnc) {
      res.status(400).json({ error: "Initialize MFA setup first." });
      return;
    }
    if (!verifyTotpCode(decryptPan(admin.totpSecretEnc), parsed.data.totpCode)) {
      res.status(400).json({ error: "Invalid verification code." });
      return;
    }
    await prisma.user.update({
      where: { id: admin.id },
      data: { mfaEnabled: true },
    });
    res.json({ mfaEnabled: true });
  }
);

authRouter.post(
  "/auth/admin/mfa/disable",
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({ totpCode: z.string().regex(/^\d{6}$/) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Enter your current 6-digit authenticator code." });
      return;
    }
    const admin = await prisma.user.findUnique({ where: { id: req.user!.sub } });
    if (!admin?.totpSecretEnc || !verifyTotpCode(decryptPan(admin.totpSecretEnc), parsed.data.totpCode)) {
      res.status(401).json({ error: "Invalid verification code." });
      return;
    }
    await prisma.user.update({
      where: { id: admin.id },
      data: { mfaEnabled: false, totpSecretEnc: null },
    });
    res.json({ mfaEnabled: false });
  }
);

authRouter.post(
  "/auth/refresh",
  rateLimit("auth-refresh", 30, 60),
  async (req: Request, res: Response) => {
    const origin = req.headers.origin;
    if (req.cookies?.devi_refresh && origin) {
      const allowedOrigins = config.webOrigin
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean);
      if (!config.isProduction) {
        allowedOrigins.push("http://localhost:3000", "http://127.0.0.1:3000");
      }
      if (!allowedOrigins.includes(origin)) {
        res.status(403).json({ error: "Cross-site token refresh denied." });
        return;
      }
    }

    const token =
      (req.cookies?.devi_refresh as string | undefined) ||
      (req.body?.refreshToken as string | undefined);

    if (!token) {
      res.status(401).json({ error: "Missing refresh token" });
      return;
    }

    try {
      const decoded = verifyRefreshToken(token);
      const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
      if (!user) {
        res.status(401).json({ error: "User not found" });
        return;
      }
      if (isAccountSuspended(user, res)) return;

      const payload = {
        sub: user.id,
        role: user.role as "customer" | "admin",
        phone: user.phone,
        name: user.name,
      };
      const accessToken = signAccessToken(payload);
      const newRefreshToken = signRefreshToken(payload);

      res.cookie("devi_access", accessToken, getAuthCookieOptions(15 * 60 * 1000));
      res.cookie("devi_refresh", newRefreshToken, getAuthCookieOptions(30 * 24 * 60 * 60 * 1000));

      const isWebBrowserClient = req.headers["x-client-platform"] === "web";
      res.json(
        isWebBrowserClient
          ? { refreshed: true }
          : { accessToken, refreshed: true }
      );
    } catch {
      res.status(401).json({ error: "Invalid refresh token" });
    }
  }
);

authRouter.post("/auth/logout", (_req: Request, res: Response) => {
  res.clearCookie("devi_refresh", {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    path: "/",
  });
  res.clearCookie("devi_access", {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    path: "/",
  });
  res.json({ ok: true });
});

authRouter.get(
  "/users/me",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.sub },
      include: {
        addresses: { orderBy: [{ isDefault: "desc" }] },
        _count: {
          select: {
            orders: true,
            wishlists: true,
            cartItems: true,
            bespokeAppointments: true,
          },
        },
      },
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const activeOrdersCount = await prisma.order.count({
      where: {
        userId: user.id,
        status: { in: ["pending", "paid", "shipped"] },
      },
    });

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      tier: user.tier,
      rewardPoints: user.rewardPoints,
      memberSince: user.memberSince,
      avatarUrl: user.avatarUrl,
      panVerified: Boolean(user.panNumberEnc),
      panLast4: user.panLast4,
      mfaEnabled: Boolean(user.mfaEnabled),
      dateOfBirth: user.dateOfBirth ?? null,
      isAgeVerified: Boolean(user.isAgeVerified),
      parentalConsentStatus: user.parentalConsentStatus ?? "NOT_REQUIRED",
      guardianEmail: user.guardianEmail ?? null,
      marketingOptIn: Boolean(user.marketingOptIn),
      unsubscribedAt: user.unsubscribedAt ?? null,
      addresses: user.addresses,
      stats: {
        totalOrders: user._count.orders,
        activeOrders: activeOrdersCount,
        wishlistCount: user._count.wishlists,
        cartCount: user._count.cartItems,
        appointmentsCount: user._count.bespokeAppointments,
      },
    });
  }
);

authRouter.patch(
  "/users/me",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      name: z.string().min(2).max(100).optional(),
      email: z.string().email().optional(),
      phone: z.string().min(10).max(15).optional(),
      marketingOptIn: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid profile payload" });
      return;
    }

    let normalizedPhoneUpdate: string | undefined;
    if (parsed.data.phone) {
      const { value: cleaned } = normalizeIdentifier(parsed.data.phone);
      if (!/^[6-9]\d{9}$/.test(cleaned)) {
        res.status(400).json({ error: "Enter a valid 10-digit Indian mobile number." });
        return;
      }
      const existing = await prisma.user.findUnique({ where: { phone: cleaned } });
      if (existing && existing.id !== req.user!.sub) {
        res.status(409).json({ error: "This mobile number is already linked to another account." });
        return;
      }
      normalizedPhoneUpdate = cleaned;
    }

    let normalizedEmailUpdate: string | undefined;
    if (parsed.data.email) {
      const cleanedEmail = parsed.data.email.trim().toLowerCase();
      const existingEmailOwner = await prisma.user.findUnique({
        where: { email: cleanedEmail },
      });
      if (existingEmailOwner && existingEmailOwner.id !== req.user!.sub) {
        res.status(409).json({ error: "This email address is already linked to another account." });
        return;
      }
      normalizedEmailUpdate = cleanedEmail;
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.sub },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name.trim() } : {}),
        ...(normalizedEmailUpdate ? { email: normalizedEmailUpdate } : {}),
        ...(normalizedPhoneUpdate ? { phone: normalizedPhoneUpdate } : {}),
        ...(parsed.data.marketingOptIn !== undefined
          ? {
              marketingOptIn: parsed.data.marketingOptIn,
              unsubscribedAt: parsed.data.marketingOptIn ? null : new Date(),
            }
          : {}),
      },
    });

    res.json({
      id: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      marketingOptIn: updated.marketingOptIn,
      unsubscribedAt: updated.unsubscribedAt,
    });
  }
);

authRouter.patch(
  "/users/me/kyc",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      panNumber: z
        .string()
        .regex(/^[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}$/, "Invalid PAN format (e.g. ABCDE1234F)"),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid PAN" });
      return;
    }

    const normalized = parsed.data.panNumber.toUpperCase();
    const encrypted = encryptPan(normalized);
    const last4 = normalized.slice(-4);

    await prisma.user.update({
      where: { id: req.user!.sub },
      data: {
        panNumberEnc: encrypted,
        panLast4: last4,
      },
    });

    res.json({ panVerified: true, panLast4: last4 });
  }
);

authRouter.put(
  "/users/me/addresses",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      id: z.string().optional(),
      fullName: z.string().trim().min(2, "Full name is required"),
      phone: z.string().trim().min(10, "Valid 10-digit mobile number is required"),
      line1: z.string().trim().min(4, "Address Line 1 is required"),
      line2: z.string().trim().min(2, "Nearest landmark is required"),
      city: z.string().trim().min(2, "City is required"),
      state: z.string().trim().min(2, "State is required"),
      pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Valid 6-digit PIN required"),
      isDefault: z.boolean().optional(),
    });

    const rawBody = (req.body || {}) as Record<string, unknown>;
    const parsed = schema.safeParse({
      ...rawBody,
      line2: rawBody.line2 ?? rawBody.landmark ?? "",
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid address" });
      return;
    }

    const userId = req.user!.sub;
    const data = parsed.data;

    let existingAddress: { id: string; isDefault: boolean } | null = null;
    if (data.id) {
      existingAddress = await prisma.address.findFirst({
        where: { id: data.id, userId },
        select: { id: true, isDefault: true },
      });
      if (!existingAddress) {
        res.status(404).json({ error: "Address not found" });
        return;
      }
    }

    if (data.isDefault) {
      await prisma.address.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    }

    let address;
    if (existingAddress) {
      address = await prisma.address.update({
        where: { id: existingAddress.id },
        data: {
          fullName: data.fullName,
          phone: data.phone,
          line1: data.line1,
          line2: data.line2,
          city: data.city,
          state: data.state,
          pincode: data.pincode,
          isDefault: data.isDefault ?? existingAddress.isDefault,
        },
      });
    } else {
      const existingCount = await prisma.address.count({ where: { userId } });
      address = await prisma.address.create({
        data: {
          userId,
          fullName: data.fullName,
          phone: data.phone,
          line1: data.line1,
          line2: data.line2,
          city: data.city,
          state: data.state,
          pincode: data.pincode,
          isDefault: data.isDefault ?? existingCount === 0,
        },
      });
    }

    const addresses = await prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: "desc" }],
    });

    res.json({ address, addresses });
  }
);

authRouter.delete(
  "/users/me/addresses/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    await prisma.address.deleteMany({
      where: { id: String(req.params.id), userId: req.user!.sub },
    });
    res.json({ deleted: true });
  }
);
