import { Router, Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../db";
import {
  encryptPan,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../utils/crypto";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth";
import { rateLimit } from "../middleware/rateLimit";

export const authRouter = Router();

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
  password: z.string().min(6, "Password must be at least 6 characters."),
});

const customerLoginSchema = z.object({
  identifier: z.string().min(4),
  password: z.string().min(4),
});

const adminLoginSchema = z.object({
  identifier: z.string().min(4),
  password: z.string().min(4),
});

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
    if (existingUser.role === "admin") {
      res.status(403).json({
        error: "Administrator accounts must sign in with admin credentials.",
      });
      return;
    }

    // In development/sandbox mode we allow fixed OTP 123456 while also storing a generated OTP hash
    const otpCode = process.env.NODE_ENV === "production"
      ? String(crypto.randomInt(100000, 999999))
      : "123456";
    const otpHash = await bcrypt.hash(otpCode, 8);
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
      devOtpHint: process.env.NODE_ENV === "production" ? undefined : "123456",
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

    const latestOtp = await prisma.otpSession.findFirst({
      where: { identifier: value },
      orderBy: { createdAt: "desc" },
    });

    const isDevBypass =
      process.env.NODE_ENV !== "production" && otp === "123456";

    if (!isDevBypass) {
      if (!latestOtp || latestOtp.expiresAt < new Date()) {
        res.status(401).json({ error: "OTP expired. Please request a new code." });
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
    }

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

    if (user.role === "admin") {
      res.status(403).json({
        error: "Administrator accounts must sign in using admin credentials.",
      });
      return;
    }

    const payload = {
      sub: user.id,
      role: user.role as "customer" | "admin",
      phone: user.phone,
      name: user.name,
    };

    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    res.cookie("devi_refresh", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    res.json({
      accessToken,
      refreshToken,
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
      },
    });
  }
);

authRouter.post(
  "/auth/register",
  rateLimit("register", 20, 60),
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

    const passwordHash = await bcrypt.hash(parsed.data.password, 8);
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
      },
    });

    const payload = {
      sub: user.id,
      role: "customer" as const,
      phone: user.phone,
      name: user.name,
    };

    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    res.cookie("devi_refresh", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      accessToken,
      refreshToken,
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
        panVerified: false,
        panLast4: null,
      },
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

    const passwordValid = await bcrypt.compare(
      parsed.data.password,
      user.passwordHash
    );
    if (!passwordValid) {
      res.status(401).json({ error: "Incorrect password." });
      return;
    }

    const payload = {
      sub: user.id,
      role: user.role as "customer" | "admin",
      phone: user.phone,
      name: user.name,
    };

    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    res.cookie("devi_refresh", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    res.json({
      accessToken,
      refreshToken,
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
      },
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

    const payload = {
      sub: user.id,
      role: "admin" as const,
      phone: user.phone,
      name: user.name,
    };

    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    res.cookie("devi_refresh", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    res.json({
      accessToken,
      refreshToken,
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
      },
    });
  }
);

authRouter.post(
  "/auth/register",
  rateLimit("register", 20, 60),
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

    const passwordHash = await bcrypt.hash(parsed.data.password, 8);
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
      },
    });

    const payload = {
      sub: user.id,
      role: "customer" as const,
      phone: user.phone,
      name: user.name,
    };

    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    res.cookie("devi_refresh", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      accessToken,
      refreshToken,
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
        panVerified: false,
        panLast4: null,
      },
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

    const passwordValid = await bcrypt.compare(
      parsed.data.password,
      user.passwordHash
    );
    if (!passwordValid) {
      res.status(401).json({ error: "Incorrect password." });
      return;
    }

    const payload = {
      sub: user.id,
      role: user.role as "customer" | "admin",
      phone: user.phone,
      name: user.name,
    };

    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    res.cookie("devi_refresh", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    res.json({
      accessToken,
      refreshToken,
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
      },
    });
  }
);

authRouter.post("/auth/refresh", async (req: Request, res: Response) => {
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

    const payload = {
      sub: user.id,
      role: user.role as "customer" | "admin",
      phone: user.phone,
      name: user.name,
    };
    const accessToken = signAccessToken(payload);
    const newRefreshToken = signRefreshToken(payload);

    res.cookie("devi_refresh", newRefreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    res.json({ accessToken, refreshToken: newRefreshToken });
  } catch {
    res.status(401).json({ error: "Invalid refresh token" });
  }
});

authRouter.post("/auth/logout", (_req: Request, res: Response) => {
  res.clearCookie("devi_refresh");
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
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid profile payload" });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.sub },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.email ? { email: parsed.data.email.toLowerCase() } : {}),
      },
    });

    res.json({
      id: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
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
      fullName: z.string().min(2),
      phone: z.string().min(10),
      line1: z.string().min(4),
      line2: z.string().optional().nullable(),
      city: z.string().min(2),
      state: z.string().min(2),
      pincode: z.string().regex(/^[1-9][0-9]{5}$/, "Valid 6-digit PIN required"),
      isDefault: z.boolean().optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid address" });
      return;
    }

    const userId = req.user!.sub;
    const data = parsed.data;

    if (data.isDefault) {
      await prisma.address.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    }

    let address;
    if (data.id) {
      address = await prisma.address.update({
        where: { id: data.id },
        data: {
          fullName: data.fullName,
          phone: data.phone,
          line1: data.line1,
          line2: data.line2 ?? null,
          city: data.city,
          state: data.state,
          pincode: data.pincode,
          isDefault: Boolean(data.isDefault),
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
          line2: data.line2 ?? null,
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
