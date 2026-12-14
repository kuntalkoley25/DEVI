import crypto from "crypto";
import { config } from "../config";
import { computeHmacSha256 } from "../utils/crypto";

export interface RazorpayOrderResult {
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  sandboxMode: boolean;
  sandboxSignatureHint?: string;
}

export async function createRazorpayOrder(params: {
  amountInr: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResult> {
  const amountPaise = Math.round(params.amountInr * 100);

  if (config.razorpayKeyId && config.razorpayKeySecret) {
    const auth = Buffer.from(
      `${config.razorpayKeyId}:${config.razorpayKeySecret}`
    ).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: params.receipt,
        notes: params.notes || {},
      }),
    });
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Razorpay order creation failed: ${errText}`);
    }
    const data = (await response.json()) as { id: string };
    return {
      razorpayOrderId: data.id,
      amountPaise,
      currency: "INR",
      keyId: config.razorpayKeyId,
      sandboxMode: false,
    };
  }

  // Interactive Sandbox Mode when live Razorpay keys are not configured
  const razorpayOrderId = `order_devi_${crypto.randomBytes(6).toString("hex")}`;
  return {
    razorpayOrderId,
    amountPaise,
    currency: "INR",
    keyId: "rzp_test_devi_atelier",
    sandboxMode: true,
    sandboxSignatureHint: computeHmacSha256(
      `${razorpayOrderId}|pay_sandbox`,
      config.razorpayWebhookSecret
    ),
  };
}

export function generateSandboxRazorpaySignature(
  razorpayOrderId: string,
  razorpayPaymentId: string
): string {
  const secret = config.razorpayKeySecret || config.razorpayWebhookSecret;
  return computeHmacSha256(`${razorpayOrderId}|${razorpayPaymentId}`, secret);
}

export interface ServiceabilityResult {
  pincode: string;
  serviceable: boolean;
  city: string;
  state: string;
  courierName: string;
  estimatedDays: number;
  estimatedDeliveryDate: string;
  insuredCourier: boolean;
  codAvailable: boolean;
}

const PIN_PREFIX_MAP: Record<string, { city: string; state: string; days: number }> = {
  "11": { city: "New Delhi", state: "Delhi", days: 2 },
  "40": { city: "Mumbai", state: "Maharashtra", days: 2 },
  "30": { city: "Jaipur", state: "Rajasthan", days: 2 },
  "56": { city: "Bengaluru", state: "Karnataka", days: 3 },
  "70": { city: "Kolkata", state: "West Bengal", days: 3 },
  "60": { city: "Chennai", state: "Tamil Nadu", days: 3 },
  "50": { city: "Hyderabad", state: "Telangana", days: 3 },
  "38": { city: "Ahmedabad", state: "Gujarat", days: 3 },
  "41": { city: "Pune", state: "Maharashtra", days: 2 },
};

export function checkPincodeServiceability(pincode: string): ServiceabilityResult {
  const clean = pincode.trim();
  const valid = /^[1-9][0-9]{5}$/.test(clean);
  if (!valid) {
    return {
      pincode: clean,
      serviceable: false,
      city: "Unknown",
      state: "Unknown",
      courierName: "Unavailable",
      estimatedDays: 0,
      estimatedDeliveryDate: "",
      insuredCourier: false,
      codAvailable: false,
    };
  }

  const prefix = clean.slice(0, 2);
  const region = PIN_PREFIX_MAP[prefix] ?? {
    city: "Regional Hub",
    state: "India",
    days: 4,
  };

  const eta = new Date(Date.now() + region.days * 86400_000);
  const formattedEta = eta.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return {
    pincode: clean,
    serviceable: true,
    city: region.city,
    state: region.state,
    courierName: "BlueDart Air (Insured)",
    estimatedDays: region.days,
    estimatedDeliveryDate: formattedEta,
    insuredCourier: true,
    codAvailable: true,
  };
}

export interface ShipmentBookingResult {
  shiprocketOrderId: string;
  awbCode: string;
  courierName: string;
  trackingUrl: string;
}

export async function bookShiprocketShipment(orderNumber: string): Promise<ShipmentBookingResult> {
  const cleanNum = orderNumber.replace(/[^A-Z0-9]/gi, "");
  const suffix = crypto.randomInt(100000000, 999999999);
  const awbCode = `BD${suffix}IN`;
  const shiprocketOrderId = `SR-${cleanNum}-${crypto.randomInt(100, 999)}`;
  return {
    shiprocketOrderId,
    awbCode,
    courierName: "BlueDart Air",
    trackingUrl: `https://www.bluedart.com/tracking?awb=${awbCode}`,
  };
}
