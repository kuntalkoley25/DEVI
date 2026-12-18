import { Request, Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth";
import { rateLimit } from "../middleware/rateLimit";
import {
  evaluateAgeCompliance,
  signParentalConsentToken,
  verifyParentalConsentToken,
} from "../services/compliance";
import {
  getMailingPhysicalAddress,
  sendEmail,
  verifyUnsubscribeToken,
} from "../services/email/mailer";
import { config } from "../config";

export const complianceRouter = Router();

function wantsJson(req: Request): boolean {
  return (
    req.headers["x-client-platform"] === "web" ||
    String(req.headers.accept || "").includes("application/json")
  );
}

// CAN-SPAM One-Click Unsubscribe (GET without authentication)
complianceRouter.get(
  "/unsubscribe",
  rateLimit("unsubscribe", 40, 60),
  async (req: Request, res: Response) => {
    const token = String(req.query.token || "").trim();
    if (!token) {
      res.status(400).json({ error: "Missing unsubscribe token." });
      return;
    }

    try {
      const { userId, email } = verifyUnsubscribeToken(token);
      const now = new Date();
      await prisma.user.updateMany({
        where: { id: userId },
        data: {
          marketingOptIn: false,
          unsubscribedAt: now,
        },
      });

      if (wantsJson(req)) {
        res.json({
          unsubscribed: true,
          email,
          unsubscribedAt: now.toISOString(),
          physicalAddress: getMailingPhysicalAddress(),
        });
        return;
      }

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(`<!doctype html>
<html>
<head><meta charset="utf-8" /><title>Unsubscribed — DEVI</title></head>
<body style="font-family:Arial,sans-serif;background:#FAF7F0;color:#1F1A14;padding:48px 16px;text-align:center;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #E6DEC8;border-radius:16px;padding:32px;">
    <h1 style="font-family:Georgia,serif;margin:0 0 12px 0;">You have been unsubscribed</h1>
    <p style="font-size:14px;color:#5B5044;line-height:1.6;">
      Promotional emails for <strong>${email.replace(/[<>&"]/g, "")}</strong> have been turned off.
      You will still receive essential transactional order and OTP notices.
    </p>
    <p style="font-size:11px;color:#6E6356;margin-top:24px;">${getMailingPhysicalAddress()}</p>
  </div>
</body>
</html>`);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Invalid or expired unsubscribe link.",
      });
    }
  }
);

const manualUnsubscribeSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

// RFC 8058 One-Click POST Unsubscribe + Web Unsubscribe Page Action
complianceRouter.post(
  "/unsubscribe",
  rateLimit("unsubscribe", 40, 60),
  async (req: Request, res: Response) => {
    const token = String(
      req.query.token || (req.body as { token?: string })?.token || ""
    ).trim();

    if (!token) {
      const parsed = manualUnsubscribeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ||
            "Please provide an unsubscribe token or valid email address.",
        });
        return;
      }

      const normalizedEmail = parsed.data.email.toLowerCase();
      const now = new Date();
      await prisma.user.updateMany({
        where: {
          email: {
            equals: normalizedEmail,
          },
        },
        data: {
          marketingOptIn: false,
          unsubscribedAt: now,
        },
      });

      res.json({
        unsubscribed: true,
        email: normalizedEmail,
        unsubscribedAt: now.toISOString(),
        physicalAddress: getMailingPhysicalAddress(),
      });
      return;
    }

    try {
      const { userId, email } = verifyUnsubscribeToken(token);
      const now = new Date();
      await prisma.user.updateMany({
        where: { id: userId },
        data: {
          marketingOptIn: false,
          unsubscribedAt: now,
        },
      });
      res.json({
        unsubscribed: true,
        email,
        unsubscribedAt: now.toISOString(),
        physicalAddress: getMailingPhysicalAddress(),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Invalid or expired unsubscribe link.",
      });
    }
  }
);

// DPDP Act Section 9: Verifiable Parental Consent Callback
complianceRouter.get(
  "/auth/parental-consent/verify",
  rateLimit("parental-consent", 30, 60),
  async (req: Request, res: Response) => {
    const token = String(req.query.token || "").trim();
    if (!token) {
      res.status(400).json({ error: "Missing parental consent token." });
      return;
    }

    try {
      const { userId, guardianEmail } = verifyParentalConsentToken(token);
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || user.guardianEmail?.toLowerCase() !== guardianEmail.toLowerCase()) {
        res.status(404).json({ error: "Matching minor account not found." });
        return;
      }

      await prisma.user.update({
        where: { id: user.id },
        data: {
          parentalConsentStatus: "APPROVED",
          isAgeVerified: true,
        },
      });

      if (wantsJson(req)) {
        res.json({
          verified: true,
          parentalConsentStatus: "APPROVED",
          userId: user.id,
        });
        return;
      }

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(`<!doctype html>
<html>
<head><meta charset="utf-8" /><title>Parental Consent Verified — DEVI</title></head>
<body style="font-family:Arial,sans-serif;background:#FAF7F0;color:#1F1A14;padding:48px 16px;text-align:center;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #E6DEC8;border-radius:16px;padding:32px;">
    <h1 style="font-family:Georgia,serif;margin:0 0 12px 0;">Parental Consent Recorded</h1>
    <p style="font-size:14px;color:#5B5044;line-height:1.6;">
      Guardian verification from <strong>${guardianEmail.replace(/[<>&"]/g, "")}</strong> is approved under DPDP Act 2023.
    </p>
  </div>
</body>
</html>`);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Invalid parental consent token.",
      });
    }
  }
);

// DPDP Act Section 9: Post-OAuth / Account Onboarding Age Verification
complianceRouter.post(
  "/users/me/age-verification",
  requireAuth,
  rateLimit("age-verify", 20, 60),
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      dateOfBirth: z.string().min(8, "Date of birth is required"),
      guardianEmail: z.string().trim().email().optional().or(z.literal("")),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Provide a valid date of birth.",
      });
      return;
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: req.user!.sub },
    });
    if (!currentUser) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const evalRes = evaluateAgeCompliance({
      dateOfBirthRaw: parsed.data.dateOfBirth,
      guardianEmail: parsed.data.guardianEmail,
      subscriberEmail: currentUser.email,
    });

    if (!evalRes.allowed) {
      res.status(evalRes.code === "MINOR_BLOCKED" ? 403 : 400).json({
        error: evalRes.error,
        code: evalRes.code,
      });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: currentUser.id },
      data: {
        dateOfBirth: evalRes.dateOfBirth,
        isAgeVerified: evalRes.isAgeVerified,
        parentalConsentStatus: evalRes.parentalConsentStatus,
        guardianEmail: evalRes.guardianEmail,
      },
    });

    let parentalVerificationSent = false;
    if (evalRes.isMinor && evalRes.guardianEmail) {
      const token = signParentalConsentToken(updated.id, evalRes.guardianEmail);
      const apiBase = (config.apiPublicUrl || "http://localhost:4000").replace(/\/+$/, "");
      const verifyUrl = `${apiBase}/api/auth/parental-consent/verify?token=${encodeURIComponent(token)}`;
      await sendEmail({
        category: "transactional",
        userId: updated.id,
        to: evalRes.guardianEmail,
        subject: "DEVI — Verifiable Parental Consent Request (DPDP Act 2023)",
        htmlBody: `<p>Your ward (${updated.name}) requested an account on DEVI. Approve parental consent here: <a href="${verifyUrl}">Verify Parental Consent</a></p>`,
        textBody: `Verify parental consent for ${updated.name}: ${verifyUrl}`,
      });
      parentalVerificationSent = true;
    }

    res.json({
      dateOfBirth: updated.dateOfBirth,
      isAgeVerified: updated.isAgeVerified,
      parentalConsentStatus: updated.parentalConsentStatus,
      guardianEmail: updated.guardianEmail,
      parentalVerificationSent,
    });
  }
);
