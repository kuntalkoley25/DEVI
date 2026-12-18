import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config();

const EPHEMERAL_DEV_SECRETS = {
  jwtAccessSecret: crypto.randomBytes(32).toString("hex"),
  jwtRefreshSecret: crypto.randomBytes(32).toString("hex"),
  panEncryptionKey: crypto.randomBytes(32).toString("hex"),
  razorpayWebhookSecret: crypto.randomBytes(32).toString("hex"),
};

const KNOWN_INSECURE_DEFAULTS = new Set([
  "devi-jewels-access-secret-2026",
  "devi-jewels-refresh-secret-2026",
  "devi-jewels-access-secret-change-in-production-2026",
  "devi-jewels-refresh-secret-change-in-production-2026",
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  "devi_webhook_secret_2026",
]);

function isProductionEnv(): boolean {
  return (process.env.NODE_ENV || "development") === "production";
}

function resolveSecret(
  envKey: string,
  fallbackValue: string
): string {
  const val = (process.env[envKey] || "").trim();
  if (isProductionEnv()) {
    if (!val || val.length < 32 || KNOWN_INSECURE_DEFAULTS.has(val)) {
      throw new Error(
        `Missing or insecure ${envKey} in production environment (must be >= 32 chars).`
      );
    }
    return val;
  }
  return val || fallbackValue;
}

export const config = {
  get port(): number {
    return Number(process.env.PORT || 4000);
  },
  get nodeEnv(): string {
    return process.env.NODE_ENV || "development";
  },
  get isProduction(): boolean {
    return isProductionEnv();
  },
  get jwtAccessSecret(): string {
    return resolveSecret(
      "JWT_ACCESS_SECRET",
      EPHEMERAL_DEV_SECRETS.jwtAccessSecret
    );
  },
  get jwtRefreshSecret(): string {
    return resolveSecret(
      "JWT_REFRESH_SECRET",
      EPHEMERAL_DEV_SECRETS.jwtRefreshSecret
    );
  },
  get panEncryptionKey(): string {
    return resolveSecret(
      "PAN_ENCRYPTION_KEY",
      EPHEMERAL_DEV_SECRETS.panEncryptionKey
    );
  },
  get razorpayKeyId(): string {
    return (process.env.RAZORPAY_KEY_ID || "").trim();
  },
  get razorpayKeySecret(): string {
    return (process.env.RAZORPAY_KEY_SECRET || "").trim();
  },
  get razorpayWebhookSecret(): string {
    return resolveSecret(
      "RAZORPAY_WEBHOOK_SECRET",
      EPHEMERAL_DEV_SECRETS.razorpayWebhookSecret
    );
  },
  get shiprocketEmail(): string {
    return (process.env.SHIPROCKET_EMAIL || "").trim();
  },
  get shiprocketPassword(): string {
    return (process.env.SHIPROCKET_PASSWORD || "").trim();
  },
  get redisUrl(): string {
    return (process.env.REDIS_URL || "").trim();
  },
  get apiPublicUrl(): string {
    return (process.env.API_PUBLIC_URL || "http://localhost:4000").trim();
  },
  get webOrigin(): string {
    return (process.env.WEB_ORIGIN || "http://localhost:3000").trim();
  },
  get firebaseProjectId(): string {
    return (process.env.FIREBASE_PROJECT_ID || "devi-jewellery-auth").trim();
  },
};
