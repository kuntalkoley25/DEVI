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
  panIndia: boolean;
  deliveryFee: number;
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
  "12": { city: "Gurugram / Faridabad", state: "Haryana", days: 3 },
  "13": { city: "Ambala / Karnal", state: "Haryana", days: 3 },
  "14": { city: "Ludhiana / Amritsar", state: "Punjab", days: 3 },
  "15": { city: "Bathinda / Firozpur", state: "Punjab", days: 4 },
  "16": { city: "Chandigarh", state: "Chandigarh", days: 3 },
  "17": { city: "Shimla / Solan", state: "Himachal Pradesh", days: 4 },
  "18": { city: "Jammu", state: "Jammu & Kashmir", days: 5 },
  "19": { city: "Srinagar", state: "Jammu & Kashmir", days: 5 },
  "20": { city: "Noida / Ghaziabad", state: "Uttar Pradesh", days: 3 },
  "22": { city: "Lucknow", state: "Uttar Pradesh", days: 3 },
  "24": { city: "Bareilly / Dehradun", state: "Uttarakhand / UP", days: 4 },
  "28": { city: "Agra / Mathura", state: "Uttar Pradesh", days: 3 },
  "30": { city: "Jaipur", state: "Rajasthan", days: 2 },
  "31": { city: "Udaipur / Ajmer", state: "Rajasthan", days: 3 },
  "34": { city: "Jodhpur / Bikaner", state: "Rajasthan", days: 3 },
  "36": { city: "Rajkot", state: "Gujarat", days: 3 },
  "38": { city: "Ahmedabad / Gandhinagar", state: "Gujarat", days: 3 },
  "39": { city: "Surat / Vadodara", state: "Gujarat", days: 3 },
  "40": { city: "Mumbai / Thane", state: "Maharashtra", days: 2 },
  "41": { city: "Pune", state: "Maharashtra", days: 2 },
  "44": { city: "Nagpur", state: "Maharashtra", days: 3 },
  "45": { city: "Indore", state: "Madhya Pradesh", days: 3 },
  "46": { city: "Bhopal", state: "Madhya Pradesh", days: 3 },
  "49": { city: "Raipur", state: "Chhattisgarh", days: 4 },
  "50": { city: "Hyderabad", state: "Telangana", days: 3 },
  "51": { city: "Tirupati / Kurnool", state: "Andhra Pradesh", days: 4 },
  "52": { city: "Vijayawada", state: "Andhra Pradesh", days: 4 },
  "53": { city: "Visakhapatnam", state: "Andhra Pradesh", days: 4 },
  "56": { city: "Bengaluru", state: "Karnataka", days: 3 },
  "57": { city: "Mysuru / Mangaluru", state: "Karnataka", days: 4 },
  "60": { city: "Chennai", state: "Tamil Nadu", days: 3 },
  "62": { city: "Madurai", state: "Tamil Nadu", days: 4 },
  "64": { city: "Coimbatore", state: "Tamil Nadu", days: 4 },
  "67": { city: "Kozhikode", state: "Kerala", days: 4 },
  "68": { city: "Kochi / Ernakulam", state: "Kerala", days: 4 },
  "69": { city: "Thiruvananthapuram", state: "Kerala", days: 4 },
  "70": { city: "Kolkata", state: "West Bengal", days: 3 },
  "71": { city: "Hooghly / Howrah", state: "West Bengal", days: 3 },
  "72": { city: "Paschim Medinipur", state: "West Bengal", days: 4 },
  "73": { city: "Siliguri / Darjeeling", state: "West Bengal", days: 4 },
  "74": { city: "North 24 Parganas", state: "West Bengal", days: 3 },
  "75": { city: "Bhubaneswar / Cuttack", state: "Odisha", days: 4 },
  "78": { city: "Guwahati", state: "Assam", days: 5 },
  "79": { city: "Shillong / Imphal", state: "North East India", days: 5 },
  "80": { city: "Patna", state: "Bihar", days: 4 },
  "82": { city: "Gaya / Dhanbad", state: "Bihar / Jharkhand", days: 4 },
  "83": { city: "Ranchi / Jamshedpur", state: "Jharkhand", days: 4 },
};

const PIN_ZONE_FALLBACK: Record<string, { city: string; state: string; days: number }> = {
  "1": { city: "North India Hub", state: "Delhi / Punjab / Haryana", days: 3 },
  "2": { city: "North Central Hub", state: "Uttar Pradesh / Uttarakhand", days: 4 },
  "3": { city: "West India Hub", state: "Rajasthan / Gujarat", days: 3 },
  "4": { city: "West Central Hub", state: "Maharashtra / MP / Goa", days: 3 },
  "5": { city: "South Central Hub", state: "Telangana / AP / Karnataka", days: 4 },
  "6": { city: "South India Hub", state: "Tamil Nadu / Kerala", days: 4 },
  "7": { city: "East India Hub", state: "West Bengal / Odisha / NE", days: 4 },
  "8": { city: "East Central Hub", state: "Bihar / Jharkhand", days: 4 },
  "9": { city: "APO / FPO Delivery", state: "Pan India", days: 5 },
};

export function checkPincodeServiceability(pincode: string): ServiceabilityResult {
  const clean = pincode.trim();
  const valid = /^[1-9][0-9]{5}$/.test(clean);
  if (!valid) {
    return {
      pincode: clean,
      serviceable: false,
      panIndia: true,
      deliveryFee: 0,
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
  const zone = clean[0];
  const region = PIN_PREFIX_MAP[prefix] ??
    PIN_ZONE_FALLBACK[zone] ?? {
      city: "Pan-India Hub",
      state: "India",
      days: 4,
    };

  const eta = new Date(Date.now() + region.days * 86400_000);
  const formattedEta = eta.toLocaleDateString("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return {
    pincode: clean,
    serviceable: true,
    panIndia: true,
    deliveryFee: 0,
    city: region.city,
    state: region.state,
    courierName: "BlueDart Air (Insured)",
    estimatedDays: region.days,
    estimatedDeliveryDate: formattedEta,
    insuredCourier: true,
    codAvailable: false,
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
