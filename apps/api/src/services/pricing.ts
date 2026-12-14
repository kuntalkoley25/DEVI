import { prisma } from "../db";
import { cache } from "./cache";

export interface MetalRateMap {
  [key: string]: number; // `${metalType}:${purity}` -> ratePerGram
}

export interface PriceBreakdown {
  ratePerGram: number;
  netWeightG: number;
  grossWeightG: number;
  metalValue: number;
  makingCharges: number;
  makingChargeType: string;
  makingChargeValue: number;
  stoneCharge: number;
  subtotal: number; // Metal Value + Making Charges + Stone Charge
  gstRate: number; // 0.03
  gstAmount: number;
  totalWithGst: number;
}

const RATE_CACHE_KEY = "metal_rates:current";

export async function getActiveMetalRateMap(): Promise<{
  rateMap: MetalRateMap;
  rates: Array<{
    id: number;
    metalType: string;
    purity: string;
    ratePerGram: number;
    effectiveFrom: string;
  }>;
}> {
  const cached = await cache.get<{
    rateMap: MetalRateMap;
    rates: Array<{
      id: number;
      metalType: string;
      purity: string;
      ratePerGram: number;
      effectiveFrom: string;
    }>;
  }>(RATE_CACHE_KEY);
  if (cached) return cached;

  const allRates = await prisma.metalRate.findMany({
    orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
  });

  const seen = new Set<string>();
  const latestRates: Array<{
    id: number;
    metalType: string;
    purity: string;
    ratePerGram: number;
    effectiveFrom: string;
  }> = [];
  const rateMap: MetalRateMap = {};

  for (const r of allRates) {
    const key = `${r.metalType}:${r.purity}`;
    if (!seen.has(key)) {
      seen.add(key);
      rateMap[key] = r.ratePerGram;
      latestRates.push({
        id: r.id,
        metalType: r.metalType,
        purity: r.purity,
        ratePerGram: r.ratePerGram,
        effectiveFrom: r.effectiveFrom.toISOString(),
      });
    }
  }

  const payload = { rateMap, rates: latestRates };
  await cache.set(RATE_CACHE_KEY, payload, 300);
  return payload;
}

export async function invalidateMetalRateCache(): Promise<void> {
  await cache.delByPrefix("metal_rates:");
  await cache.delByPrefix("catalog:");
}

export function calculateVariantPricing(
  params: {
    metalType: string;
    purity: string;
    grossWeightG: number;
    netWeightG: number;
    makingChargeType: string;
    makingChargeValue: number;
    stoneCharge: number;
  },
  rateMap: MetalRateMap
): PriceBreakdown {
  const key = `${params.metalType}:${params.purity}`;
  const fallbackRate =
    params.metalType === "oxidised"
      ? 18
      : params.metalType === "brass"
        ? 20
        : params.metalType === "rhodium"
          ? 24
          : params.purity === "1g Gold-Plated"
            ? 35
            : params.purity === "18K Rose-Plated"
              ? 22
              : 25;
  const ratePerGram = rateMap[key] ?? fallbackRate;

  const metalValue = Math.round(params.netWeightG * ratePerGram);
  const makingCharges =
    params.makingChargeType === "percent"
      ? Math.round((metalValue * params.makingChargeValue) / 100)
      : Math.round(params.makingChargeValue);
  const stoneCharge = Math.round(params.stoneCharge);
  const subtotal = metalValue + makingCharges + stoneCharge;
  const gstRate = 0.03;
  const gstAmount = Math.round(subtotal * gstRate);
  const totalWithGst = subtotal + gstAmount;

  return {
    ratePerGram,
    netWeightG: params.netWeightG,
    grossWeightG: params.grossWeightG,
    metalValue,
    makingCharges,
    makingChargeType: params.makingChargeType,
    makingChargeValue: params.makingChargeValue,
    stoneCharge,
    subtotal,
    gstRate,
    gstAmount,
    totalWithGst,
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}
