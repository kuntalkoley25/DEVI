import { config } from "../../config";
import type { ShippingMode } from "./types";

function parseNonNegativeNumber(val: string | undefined, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export const shippingConfig = {
  get mode(): ShippingMode {
    const raw = (process.env.SHIPPING_MODE || "mock").trim().toLowerCase();
    return raw === "live" ? "live" : "mock";
  },
  get warehousePincode(): string {
    const pin = (process.env.WAREHOUSE_PINCODE || "700001").trim();
    return /^[1-9][0-9]{5}$/.test(pin) ? pin : "700001";
  },
  get courierProvider(): string {
    return (process.env.COURIER_PROVIDER || "shiprocket").trim().toLowerCase();
  },
  get courierApiKey(): string {
    return (process.env.COURIER_API_KEY || config.shiprocketEmail || "").trim();
  },
  get courierApiSecret(): string {
    return (process.env.COURIER_API_SECRET || config.shiprocketPassword || "").trim();
  },
  get courierApiBaseUrl(): string {
    return (
      process.env.COURIER_API_BASE_URL || "https://apiv2.shiprocket.in/v1/external"
    ).trim();
  },
  get freeShippingThreshold(): number {
    return parseNonNegativeNumber(process.env.FREE_SHIPPING_THRESHOLD, 999);
  },
  get codHandlingFee(): number {
    return parseNonNegativeNumber(process.env.COD_HANDLING_FEE, 49);
  },
  get returnWindowDays(): number {
    return Math.max(1, parseNonNegativeNumber(process.env.RETURN_WINDOW_DAYS, 7));
  },
  get cronSecret(): string {
    const val = (process.env.CRON_SECRET || "").trim();
    if (config.isProduction) {
      if (
        !val ||
        val.length < 32 ||
        val === "devi-cron-secret-change-in-production-2026" ||
        val === "devi-cron-secret-local-dev-2026"
      ) {
        throw new Error(
          "Missing or weak CRON_SECRET in production environment (must be >= 32 chars)."
        );
      }
      return val;
    }
    return val || "devi-cron-secret-local-dev-2026";
  },
};
