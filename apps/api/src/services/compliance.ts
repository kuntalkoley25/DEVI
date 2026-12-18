import jwt from "jsonwebtoken";
import { config } from "../config";

export interface ParsedDobResult {
  valid: boolean;
  date?: Date;
  ageYears?: number;
  error?: string;
}

export function isMinorSignupsAllowed(): boolean {
  return (process.env.ALLOW_MINOR_SIGNUPS || "false").trim().toLowerCase() === "true";
}

export function calculateAgeYears(dob: Date, now = new Date()): number {
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age--;
  }
  return age;
}

export function parseAndValidateDob(dobRaw: string): ParsedDobResult {
  const clean = (dobRaw || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return { valid: false, error: "Date of birth must be in YYYY-MM-DD format." };
  }
  const [y, m, d] = clean.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return { valid: false, error: "Please enter a valid calendar date of birth." };
  }

  const now = new Date();
  if (dt.getTime() > now.getTime()) {
    return { valid: false, error: "Date of birth cannot be in the future." };
  }

  const ageYears = calculateAgeYears(dt, now);
  if (ageYears < 5 || ageYears > 120) {
    return { valid: false, error: "Please enter a valid date of birth." };
  }

  return { valid: true, date: dt, ageYears };
}

export type AgeEvaluationResult =
  | {
      allowed: true;
      isMinor: false;
      dateOfBirth: Date;
      isAgeVerified: true;
      parentalConsentStatus: "NOT_REQUIRED";
      guardianEmail: null;
    }
  | {
      allowed: true;
      isMinor: true;
      dateOfBirth: Date;
      isAgeVerified: false;
      parentalConsentStatus: "PENDING";
      guardianEmail: string;
    }
  | {
      allowed: false;
      code: "INVALID_DOB" | "MINOR_BLOCKED" | "GUARDIAN_EMAIL_REQUIRED";
      error: string;
    };

export function evaluateAgeCompliance(params: {
  dateOfBirthRaw: string;
  guardianEmail?: string | null;
  subscriberEmail?: string | null;
}): AgeEvaluationResult {
  const parsed = parseAndValidateDob(params.dateOfBirthRaw);
  if (!parsed.valid || !parsed.date || parsed.ageYears === undefined) {
    return {
      allowed: false,
      code: "INVALID_DOB",
      error: parsed.error || "Invalid date of birth.",
    };
  }

  if (parsed.ageYears >= 18) {
    return {
      allowed: true,
      isMinor: false,
      dateOfBirth: parsed.date,
      isAgeVerified: true,
      parentalConsentStatus: "NOT_REQUIRED",
      guardianEmail: null,
    };
  }

  if (!isMinorSignupsAllowed()) {
    return {
      allowed: false,
      code: "MINOR_BLOCKED",
      error:
        "You must be at least 18 years old to register an account on DEVI (India DPDP Act 2023 Section 9).",
    };
  }

  const guardian = (params.guardianEmail || "").trim().toLowerCase();
  const subEmail = (params.subscriberEmail || "").trim().toLowerCase();
  if (!guardian || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardian)) {
    return {
      allowed: false,
      code: "GUARDIAN_EMAIL_REQUIRED",
      error:
        "Users under 18 require a valid parent or legal guardian email address for verifiable parental consent.",
    };
  }
  if (subEmail && guardian === subEmail) {
    return {
      allowed: false,
      code: "GUARDIAN_EMAIL_REQUIRED",
      error: "Parent/guardian email must differ from your own email address.",
    };
  }

  return {
    allowed: true,
    isMinor: true,
    dateOfBirth: parsed.date,
    isAgeVerified: false,
    parentalConsentStatus: "PENDING",
    guardianEmail: guardian,
  };
}

export function signParentalConsentToken(userId: string, guardianEmail: string): string {
  return jwt.sign(
    {
      sub: userId,
      guardianEmail: guardianEmail.trim().toLowerCase(),
      purpose: "dpdp_parental_consent",
    },
    config.jwtRefreshSecret,
    { expiresIn: "7d" }
  );
}

export function verifyParentalConsentToken(token: string): {
  userId: string;
  guardianEmail: string;
} {
  const decoded = jwt.verify(token, config.jwtRefreshSecret) as {
    sub?: string;
    guardianEmail?: string;
    purpose?: string;
  };
  if (
    decoded.purpose !== "dpdp_parental_consent" ||
    !decoded.sub ||
    !decoded.guardianEmail
  ) {
    throw new Error("Invalid or expired parental consent token.");
  }
  return { userId: decoded.sub, guardianEmail: decoded.guardianEmail };
}
