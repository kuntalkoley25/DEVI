import { shippingConfig } from "./shippingConfig";
import { cache } from "../cache";
import {
  CreateShipmentResult,
  GenerateLabelResult,
  ParcelDimensions,
  RateCalculationResult,
  ReturnRequestInput,
  ReversePickupResult,
  SchedulePickupResult,
  ServiceabilityResult,
  ShipmentOrderInput,
  ShippingProvider,
  ShippingStatus,
  TrackingEventInput,
  TrackingResult,
} from "./types";

const TOKEN_CACHE_KEY = "shipping:shiprocket:auth_token";
const TOKEN_TTL_SECONDS = 8 * 24 * 3600; // Shiprocket bearer tokens last ~10 days

function mapCourierStatusToShippingStatus(rawStatus: string): ShippingStatus {
  const s = (rawStatus || "").toUpperCase();
  if (s.includes("RTO DELIVERED") || s.includes("RTO_DELIVERED")) return "RTO_DELIVERED";
  if (s.includes("RTO")) return "RTO_INITIATED";
  if (s.includes("DELIVERED")) return "DELIVERED";
  if (s.includes("OUT FOR DELIVERY") || s.includes("OFD")) return "OUT_FOR_DELIVERY";
  if (s.includes("IN TRANSIT") || s.includes("TRANSIT") || s.includes("DISPATCH")) {
    return "IN_TRANSIT";
  }
  if (s.includes("PICKED UP") || s.includes("SHIPPED")) return "PICKED_UP";
  if (s.includes("PICKUP SCHEDULED")) return "PICKUP_SCHEDULED";
  if (s.includes("AWB")) return "AWB_GENERATED";
  if (s.includes("CANCEL")) return "CANCELLED";
  return "IN_TRANSIT";
}

export class LiveCourierProvider implements ShippingProvider {
  readonly mode = "live" as const;
  readonly providerName = "Shiprocket / Blue Dart Live REST Adapter";

  private get baseUrl(): string {
    return (
      shippingConfig.courierApiBaseUrl || "https://apiv2.shiprocket.in/v1/external"
    ).replace(/\/+$/, "");
  }

  private async getAuthToken(forceRefresh = false): Promise<string> {
    if (!forceRefresh) {
      const cached = await cache.get<string>(TOKEN_CACHE_KEY);
      if (cached) return cached;
    }

    const email = shippingConfig.courierApiKey;
    const password = shippingConfig.courierApiSecret;

    if (!email || !password) {
      throw new Error(
        "Live courier credentials missing. Configure COURIER_API_KEY and COURIER_API_SECRET (or SHIPROCKET_EMAIL / SHIPROCKET_PASSWORD) in .env, or set SHIPPING_MODE=mock."
      );
    }

    const res = await fetch(`${this.baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Courier auth failed (${res.status}): ${text}`);
    }

    const data = (await res.json()) as { token?: string };
    if (!data.token) {
      throw new Error("Courier auth response did not include a token.");
    }

    await cache.set(TOKEN_CACHE_KEY, data.token, TOKEN_TTL_SECONDS);
    return data.token;
  }

  private async requestWithRetry<T>(
    path: string,
    init: RequestInit = {},
    maxRetries = 2
  ): Promise<T> {
    let lastErr: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const token = await this.getAuthToken(attempt > 0);
      try {
        const res = await fetch(`${this.baseUrl}${path}`, {
          ...init,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...(init.headers || {}),
          },
        });

        if (res.status === 401 && attempt < maxRetries) {
          await cache.set(TOKEN_CACHE_KEY, "", 1);
          continue;
        }

        if ((res.status >= 500 || res.status === 429) && attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 350 * Math.pow(2, attempt)));
          continue;
        }

        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Courier API ${path} failed (${res.status}): ${text}`);
        }

        return (await res.json()) as T;
      } catch (err) {
        lastErr = err;
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 350 * Math.pow(2, attempt)));
          continue;
        }
      }
    }

    throw lastErr instanceof Error
      ? lastErr
      : new Error("Courier API request failed after retries.");
  }

  async checkServiceability(
    pickupPincode: string,
    deliveryPincode: string,
    weightGrams: number,
    cod: boolean
  ): Promise<ServiceabilityResult> {
    const weightKg = Math.max(0.15, weightGrams / 1000).toFixed(2);
    const qs = new URLSearchParams({
      pickup_postcode: pickupPincode,
      delivery_postcode: deliveryPincode,
      weight: weightKg,
      cod: cod ? "1" : "0",
    });

    const data = await this.requestWithRetry<{
      data?: {
        available_courier_companies?: Array<{
          courier_name: string;
          estimated_delivery_days?: string | number;
          etd?: string;
          cod?: number;
          city?: string;
          state?: string;
        }>;
      };
    }>(`/courier/serviceability/?${qs.toString()}`, { method: "GET" });

    const couriers = data.data?.available_courier_companies || [];
    if (couriers.length === 0) {
      return {
        pincode: deliveryPincode,
        pickupPincode,
        serviceable: false,
        codAvailable: false,
        estimatedDays: 0,
        estimatedDeliveryDate: "Unavailable",
        estimatedDeliveryIso: new Date().toISOString(),
        courierName: "Unavailable",
        city: "Unknown",
        state: "Unknown",
        reason: "No live courier partners available for this pincode.",
      };
    }

    const best = couriers[0];
    const days = Math.max(1, Number(best.estimated_delivery_days || 4));
    const eta = new Date(Date.now() + days * 86_400_000);
    const codSupported = couriers.some((c) => Number(c.cod) === 1);

    return {
      pincode: deliveryPincode,
      pickupPincode,
      serviceable: true,
      codAvailable: codSupported,
      estimatedDays: days,
      estimatedDeliveryDate:
        best.etd ||
        eta.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
        }),
      estimatedDeliveryIso: eta.toISOString(),
      courierName: best.courier_name,
      city: best.city || "India",
      state: best.state || "",
    };
  }

  async calculateRates(
    pickupPincode: string,
    deliveryPincode: string,
    weightGrams: number,
    dimensions: ParcelDimensions,
    cod: boolean
  ): Promise<RateCalculationResult> {
    const weightKg = Math.max(0.15, weightGrams / 1000).toFixed(2);
    const qs = new URLSearchParams({
      pickup_postcode: pickupPincode,
      delivery_postcode: deliveryPincode,
      weight: weightKg,
      cod: cod ? "1" : "0",
      length: String(dimensions.lengthCm),
      breadth: String(dimensions.breadthCm),
      height: String(dimensions.heightCm),
    });

    const data = await this.requestWithRetry<{
      data?: {
        available_courier_companies?: Array<{
          courier_name: string;
          freight_charge: number;
          cod_charges: number;
          rate: number;
          estimated_delivery_days?: string | number;
          etd?: string;
          cod?: number;
        }>;
      };
    }>(`/courier/serviceability/?${qs.toString()}`, { method: "GET" });

    const couriers = data.data?.available_courier_companies || [];
    const freeThreshold = Math.max(0, Number(shippingConfig.freeShippingThreshold || 999));

    if (couriers.length === 0) {
      return {
        pickupPincode,
        deliveryPincode,
        weightGrams,
        serviceable: false,
        codAvailable: false,
        courierName: "Unavailable",
        estimatedDays: 0,
        estimatedDeliveryDate: "Unavailable",
        freightCharge: 0,
        codFee: 0,
        shippingCharge: 0,
        freeShippingApplied: false,
        freeShippingThreshold: freeThreshold,
        options: [],
      };
    }

    const sorted = [...couriers].sort((a, b) => Number(a.rate) - Number(b.rate));
    const options = sorted.slice(0, 4).map((c, idx) => ({
      courierName: c.courier_name,
      serviceType: "Live Courier Partner",
      estimatedDays: Math.max(1, Number(c.estimated_delivery_days || 4)),
      freightCharge: Math.round(Number(c.freight_charge || c.rate || 0)),
      codCharge: cod ? Math.round(Number(c.cod_charges || shippingConfig.codHandlingFee || 49)) : 0,
      totalRate: Math.round(Number(c.rate || 0)),
      isRecommended: idx === 0,
    }));

    const best = options[0];
    const codAvailable = couriers.some((c) => Number(c.cod) === 1);
    const eta = new Date(Date.now() + best.estimatedDays * 86_400_000);

    return {
      pickupPincode,
      deliveryPincode,
      weightGrams,
      serviceable: true,
      codAvailable,
      courierName: best.courierName,
      estimatedDays: best.estimatedDays,
      estimatedDeliveryDate: eta.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }),
      freightCharge: best.freightCharge,
      codFee: cod && codAvailable ? best.codCharge : 0,
      shippingCharge: best.freightCharge,
      freeShippingApplied: false,
      freeShippingThreshold: freeThreshold,
      options,
    };
  }

  async createShipmentAndAWB(
    order: ShipmentOrderInput
  ): Promise<CreateShipmentResult> {
    const orderPayload = {
      order_id: order.orderNumber,
      order_date: new Date(order.createdAt).toISOString().slice(0, 16).replace("T", " "),
      pickup_location: "Primary",
      billing_customer_name: order.customerName,
      billing_last_name: "",
      billing_address: order.deliveryAddress.line1,
      billing_address_2: order.deliveryAddress.line2 || "",
      billing_city: order.deliveryAddress.city,
      billing_pincode: order.deliveryAddress.pincode,
      billing_state: order.deliveryAddress.state,
      billing_country: "India",
      billing_email: order.customerEmail || "concierge@devi.jewels",
      billing_phone: order.customerPhone.replace(/[^0-9]/g, "").slice(-10),
      shipping_is_billing: true,
      order_items: order.items.map((it) => ({
        name: it.name,
        sku: it.sku,
        units: it.quantity,
        selling_price: Math.round(it.unitPrice),
      })),
      payment_method: order.paymentMethod === "COD" ? "COD" : "Prepaid",
      sub_total: Math.round(order.totalAmount),
      length: order.dimensions.lengthCm,
      breadth: order.dimensions.breadthCm,
      height: order.dimensions.heightCm,
      weight: Math.max(0.15, Number((order.weightGrams / 1000).toFixed(2))),
    };

    const created = await this.requestWithRetry<{
      order_id?: number;
      shipment_id?: number;
    }>("/orders/create/adhoc", {
      method: "POST",
      body: JSON.stringify(orderPayload),
    });

    if (!created.shipment_id) {
      throw new Error("Courier did not return shipment_id when creating order.");
    }

    const awbRes = await this.requestWithRetry<{
      response?: {
        data?: {
          awb_code?: string;
          courier_name?: string;
          estimated_delivery_date?: string;
        };
      };
    }>("/courier/assign/awb", {
      method: "POST",
      body: JSON.stringify({ shipment_id: created.shipment_id }),
    });

    const awbData = awbRes.response?.data;
    if (!awbData?.awb_code) {
      throw new Error("Courier failed to assign AWB number.");
    }

    const etaDate = awbData.estimated_delivery_date
      ? new Date(awbData.estimated_delivery_date)
      : new Date(Date.now() + 4 * 86_400_000);

    return {
      awbNumber: awbData.awb_code,
      shipmentId: String(created.shipment_id),
      courierName: awbData.courier_name || "Courier Partner",
      estimatedDeliveryDate: Number.isNaN(etaDate.getTime())
        ? new Date(Date.now() + 4 * 86_400_000)
        : etaDate,
      trackingUrl: `/track-order?query=${encodeURIComponent(awbData.awb_code)}`,
      rawResponse: { created, awbRes },
    };
  }

  async generateShippingLabel(shipmentId: string): Promise<GenerateLabelResult> {
    const numericId = Number(shipmentId);
    const data = await this.requestWithRetry<{
      label_url?: string;
    }>("/courier/generate/label", {
      method: "POST",
      body: JSON.stringify({
        shipment_id: [Number.isNaN(numericId) ? shipmentId : numericId],
      }),
    });

    return {
      shipmentId,
      labelUrl:
        data.label_url ||
        `/api/v1/shipping/label/${encodeURIComponent(shipmentId)}`,
      format: "pdf",
    };
  }

  async schedulePickup(
    shipmentIds: string[],
    pickupDate: Date
  ): Promise<SchedulePickupResult> {
    const formattedDate = pickupDate.toISOString().slice(0, 10);
    const data = await this.requestWithRetry<{
      pickup_status?: number;
      response?: { pickup_scheduled_date?: string; pickup_token_number?: string };
    }>("/courier/generate/pickup", {
      method: "POST",
      body: JSON.stringify({
        shipment_id: shipmentIds.map((id) => {
          const n = Number(id);
          return Number.isNaN(n) ? id : n;
        }),
        pickup_date: [formattedDate],
      }),
    });

    return {
      pickupToken: data.response?.pickup_token_number || `LIVE-PKP-${formattedDate}`,
      scheduledDate: pickupDate.toISOString(),
      shipmentIds,
      status: "PICKUP_SCHEDULED",
      rawResponse: data,
    };
  }

  async trackShipment(awbNumber: string): Promise<TrackingResult> {
    const data = await this.requestWithRetry<{
      tracking_data?: {
        track_status?: number;
        shipment_track?: Array<{
          courier_name?: string;
          current_status?: string;
          destination?: string;
          edd?: string;
          delivered_date?: string;
        }>;
        shipment_track_activities?: Array<{
          date?: string;
          status?: string;
          activity?: string;
          location?: string;
        }>;
      };
    }>(`/courier/track/awb/${encodeURIComponent(awbNumber)}`, {
      method: "GET",
    });

    const summary = data.tracking_data?.shipment_track?.[0];
    const activities = data.tracking_data?.shipment_track_activities || [];
    const currentStatus = mapCourierStatusToShippingStatus(
      summary?.current_status || activities[0]?.status || "IN_TRANSIT"
    );

    const events: TrackingEventInput[] = activities
      .map((act) => ({
        status: mapCourierStatusToShippingStatus(act.status || ""),
        location: act.location || summary?.destination || "Transit Hub",
        remarks: act.activity || act.status || "Shipment update",
        eventTime: act.date
          ? new Date(act.date).toISOString()
          : new Date().toISOString(),
        rawPayload: act as Record<string, unknown>,
      }))
      .sort(
        (a, b) =>
          new Date(a.eventTime).getTime() - new Date(b.eventTime).getTime()
      );

    return {
      awbNumber,
      courierName: summary?.courier_name || "Courier Partner",
      currentStatus,
      currentLocation:
        events[events.length - 1]?.location || summary?.destination || "In Transit",
      estimatedDeliveryDate: summary?.edd,
      deliveredAt: summary?.delivered_date,
      rtoFlagged:
        currentStatus === "RTO_INITIATED" || currentStatus === "RTO_DELIVERED",
      events,
      rawResponse: data,
    };
  }

  async createReversePickup(
    returnRequest: ReturnRequestInput
  ): Promise<ReversePickupResult> {
    const payload = {
      order_id: `REV-${returnRequest.orderNumber}-${returnRequest.returnRequestId.slice(0, 6)}`,
      order_date: new Date().toISOString().slice(0, 16).replace("T", " "),
      pickup_customer_name: returnRequest.customerName,
      pickup_address: returnRequest.pickupAddress.line1,
      pickup_address_2: returnRequest.pickupAddress.line2 || "",
      pickup_city: returnRequest.pickupAddress.city,
      pickup_state: returnRequest.pickupAddress.state,
      pickup_country: "India",
      pickup_pincode: returnRequest.pickupAddress.pincode,
      pickup_phone: returnRequest.customerPhone.replace(/[^0-9]/g, "").slice(-10),
      shipping_customer_name: "KK Jewellery Enterprise (DEVI Returns)",
      shipping_city: "Kolkata",
      shipping_state: "West Bengal",
      shipping_country: "India",
      shipping_pincode: shippingConfig.warehousePincode || "700001",
      order_items: returnRequest.items.map((it) => ({
        name: it.name,
        sku: it.sku,
        units: it.quantity,
        selling_price: Math.round(it.unitPrice),
      })),
      payment_method: "Prepaid",
      sub_total: returnRequest.items.reduce(
        (sum, it) => sum + Math.round(it.unitPrice * it.quantity),
        0
      ),
      length: returnRequest.dimensions.lengthCm,
      breadth: returnRequest.dimensions.breadthCm,
      height: returnRequest.dimensions.heightCm,
      weight: Math.max(0.15, Number((returnRequest.weightGrams / 1000).toFixed(2))),
    };

    const revOrder = await this.requestWithRetry<{
      shipment_id?: number;
      awb_code?: string;
    }>("/orders/create/return", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    const shipmentId = String(revOrder.shipment_id || "");
    if (!shipmentId) {
      throw new Error("Live reverse pickup did not return a shipment_id.");
    }

    let reverseAwbNumber = revOrder.awb_code || "";
    if (!reverseAwbNumber) {
      const awbRes = await this.requestWithRetry<{
        response?: { data?: { awb_code?: string } };
      }>("/courier/assign/awb", {
        method: "POST",
        body: JSON.stringify({ shipment_id: Number(shipmentId) || shipmentId }),
      });
      reverseAwbNumber = awbRes.response?.data?.awb_code || `REV-${shipmentId}`;
    }

    const labelRes = await this.generateShippingLabel(shipmentId);
    const pickupDate = new Date(Date.now() + 86_400_000).toISOString();

    return {
      reverseAwbNumber,
      reverseShipmentId: shipmentId,
      reverseLabelUrl: labelRes.labelUrl,
      courierName: "Shiprocket Reverse Express",
      pickupDate,
      rawResponse: revOrder,
    };
  }
}
