import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || "development",
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || "devi-jewels-access-secret-2026",
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || "devi-jewels-refresh-secret-2026",
  panEncryptionKey:
    process.env.PAN_ENCRYPTION_KEY ||
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
  razorpayWebhookSecret:
    process.env.RAZORPAY_WEBHOOK_SECRET || "devi_webhook_secret_2026",
  shiprocketEmail: process.env.SHIPROCKET_EMAIL || "",
  shiprocketPassword: process.env.SHIPROCKET_PASSWORD || "",
  redisUrl: process.env.REDIS_URL || "",
  apiPublicUrl: process.env.API_PUBLIC_URL || "http://localhost:4000",
  webOrigin: process.env.WEB_ORIGIN || "http://localhost:3000",
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || "devi-jewellery-auth",
};
