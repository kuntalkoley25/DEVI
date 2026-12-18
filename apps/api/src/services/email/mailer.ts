import jwt from "jsonwebtoken";
import { config } from "../../config";
import { prisma } from "../../db";

export type EmailCategory = "transactional" | "marketing";

export interface SendEmailInput {
  category: EmailCategory;
  userId?: string;
  to: string;
  subject: string;
  htmlBody: string;
  textBody?: string;
}

export interface SendEmailResult {
  sent: boolean;
  suppressed?: boolean;
  reason?: string;
  provider: "resend" | "sandbox";
  category: EmailCategory;
  headers: Record<string, string>;
  unsubscribeUrl?: string;
  html: string;
  text: string;
}

export function getMailingPhysicalAddress(): string {
  return (
    process.env.MAILING_PHYSICAL_ADDRESS ||
    "KK Jewellery Enterprise, 14 Rope Walk Lane, Kala Ghoda, Mumbai 400001, India"
  ).trim();
}

export function getEmailFromAddress(): string {
  return (
    process.env.EMAIL_FROM || "DEVI Concierge <concierge@devijewels.in>"
  ).trim();
}

export function signUnsubscribeToken(userId: string, email: string): string {
  return jwt.sign(
    {
      sub: userId,
      email: email.trim().toLowerCase(),
      purpose: "can_spam_unsubscribe",
    },
    config.jwtRefreshSecret,
    { expiresIn: "180d" }
  );
}

export function verifyUnsubscribeToken(token: string): {
  userId: string;
  email: string;
} {
  const decoded = jwt.verify(token, config.jwtRefreshSecret) as {
    sub?: string;
    email?: string;
    purpose?: string;
  };
  if (
    decoded.purpose !== "can_spam_unsubscribe" ||
    !decoded.sub ||
    !decoded.email
  ) {
    throw new Error("Invalid or expired unsubscribe token.");
  }
  return { userId: decoded.sub, email: decoded.email };
}

function escapeEmailHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const cleanEmail = input.to.trim().toLowerCase();
  const physicalAddress = getMailingPhysicalAddress();
  const headers: Record<string, string> = {};
  let finalHtml = input.htmlBody;
  let finalText = input.textBody || input.subject;
  let unsubscribeUrl: string | undefined;

  if (input.category === "marketing") {
    const recipient = await prisma.user.findFirst({
      where: input.userId
        ? { id: input.userId }
        : { email: cleanEmail },
      select: {
        id: true,
        email: true,
        marketingOptIn: true,
        unsubscribedAt: true,
      },
    });

    if (!recipient || !recipient.marketingOptIn || recipient.unsubscribedAt !== null) {
      return {
        sent: false,
        suppressed: true,
        reason: "Recipient opted out or has unsubscribed from marketing emails.",
        provider: "sandbox",
        category: input.category,
        headers: {},
        html: "",
        text: "",
      };
    }

    const token = signUnsubscribeToken(recipient.id, cleanEmail);
    const webBase = (
      config.webOrigin.split(",")[0]?.trim() || "http://localhost:3000"
    ).replace(/\/+$/, "");
    const apiBase = (
      config.apiPublicUrl || "http://localhost:4000"
    ).replace(/\/+$/, "");

    unsubscribeUrl = `${webBase}/unsubscribe?token=${encodeURIComponent(token)}`;
    const oneClickEndpoint = `${apiBase}/api/unsubscribe?token=${encodeURIComponent(token)}`;

    headers["List-Unsubscribe"] = `<${oneClickEndpoint}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";

    const footerHtml = `
      <hr style="border:none;border-top:1px solid #e6dec8;margin:24px 0 14px 0;" />
      <p style="font-size:11px;color:#6e6356;line-height:1.5;margin:0;">
        You are receiving this promotional update because you opted in to DEVI Jewellery drops.<br/>
        <strong>${escapeEmailHtml(physicalAddress)}</strong><br/>
        No longer wish to receive promotional emails?
        <a href="${escapeEmailHtml(unsubscribeUrl)}" style="color:#8b6d38;font-weight:600;">Unsubscribe in one click</a>.
      </p>
    `;
    finalHtml = `${input.htmlBody}\n${footerHtml}`;
    finalText = `${finalText}\n\n---\n${physicalAddress}\nUnsubscribe: ${unsubscribeUrl}`;
  } else {
    const transactionalFooter = `
      <hr style="border:none;border-top:1px solid #e6dec8;margin:24px 0 14px 0;" />
      <p style="font-size:11px;color:#6e6356;margin:0;">
        Transactional notice from DEVI — ${escapeEmailHtml(physicalAddress)}
      </p>
    `;
    finalHtml = `${input.htmlBody}\n${transactionalFooter}`;
  }

  const resendKey = (process.env.RESEND_API_KEY || "").trim();
  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: getEmailFromAddress(),
        to: [cleanEmail],
        subject: input.subject,
        html: finalHtml,
        text: finalText,
        headers,
      }),
    });

    if (!res.ok) {
      const msg = await res.text();
      throw new Error(`Email dispatch failed (${res.status}): ${msg}`);
    }

    return {
      sent: true,
      provider: "resend",
      category: input.category,
      headers,
      unsubscribeUrl,
      html: finalHtml,
      text: finalText,
    };
  }

  return {
    sent: true,
    provider: "sandbox",
    category: input.category,
    headers,
    unsubscribeUrl,
    html: finalHtml,
    text: finalText,
  };
}
