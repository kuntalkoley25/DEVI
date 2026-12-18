import { prisma } from "../../db";
import { cache } from "../cache";
import { LiveCourierProvider } from "./LiveCourierProvider";
import { MockCourierProvider } from "./MockCourierProvider";
import { shippingConfig } from "./shippingConfig";
import {
  DEFAULT_JEWELRY_DIMENSIONS,
  DEFAULT_JEWELRY_WEIGHT_GRAMS,
  ParcelDimensions,
  PaymentMethodType,
  RateCalculationResult,
  ServiceabilityResult,
  ShippingProvider,
  ShippingStatus,
  TrackingResult,
} from "./types";

export * from "./types";
export { shippingConfig } from "./shippingConfig";
export { MockCourierProvider } from "./MockCourierProvider";
export { LiveCourierProvider } from "./LiveCourierProvider";

const mockProvider = new MockCourierProvider();
const liveProvider = new LiveCourierProvider();

const SERVICEABILITY_CACHE_TTL_SECONDS = 12 * 3600; // 12 hours
const TRACKING_STALE_MS = 30 * 60 * 1000; // 30 minutes

export function parseShippingAddressSafe(raw: string): {
  fullName?: string;
  phone?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
} {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getShippingProvider(): ShippingProvider {
  return shippingConfig.mode === "live" ? liveProvider : mockProvider;
}

export async function checkServiceabilityCached(
  deliveryPincode: string,
  weightGrams = DEFAULT_JEWELRY_WEIGHT_GRAMS,
  cod = true
): Promise<ServiceabilityResult> {
  const cleanPin = deliveryPincode.trim();
  const safeWeight = Math.max(50, Math.round(weightGrams || DEFAULT_JEWELRY_WEIGHT_GRAMS));
  const pickupPin = shippingConfig.warehousePincode;
  const mode = shippingConfig.mode;

  const cacheKey = `shipping:serv:v2:${mode}:${pickupPin}:${cleanPin}:${safeWeight}:${cod ? 1 : 0}`;
  const cached = await cache.get<ServiceabilityResult>(cacheKey);
  if (cached) return cached;

  const result = await getShippingProvider().checkServiceability(
    pickupPin,
    cleanPin,
    safeWeight,
    cod
  );

  await cache.set(cacheKey, result, SERVICEABILITY_CACHE_TTL_SECONDS);
  return result;
}

export async function calculateCheckoutShipping(params: {
  deliveryPincode: string;
  weightGrams: number;
  subtotal: number;
  paymentMethod: PaymentMethodType;
  dimensions?: ParcelDimensions;
}): Promise<RateCalculationResult & { appliedShippingFee: number; appliedCodFee: number }> {
  const pickupPin = shippingConfig.warehousePincode;
  const cod = params.paymentMethod === "COD";
  const weightGrams = Math.max(150, Math.round(params.weightGrams || DEFAULT_JEWELRY_WEIGHT_GRAMS));
  const dimensions = params.dimensions || DEFAULT_JEWELRY_DIMENSIONS;

  const rawRates = await getShippingProvider().calculateRates(
    pickupPin,
    params.deliveryPincode.trim(),
    weightGrams,
    dimensions,
    cod
  );

  const freeThreshold = shippingConfig.freeShippingThreshold;
  const qualifiesForFreeShipping =
    rawRates.serviceable && params.subtotal >= freeThreshold;

  const appliedShippingFee = !rawRates.serviceable
    ? 0
    : qualifiesForFreeShipping
      ? 0
      : rawRates.freightCharge;

  const appliedCodFee =
    rawRates.serviceable && cod && rawRates.codAvailable
      ? rawRates.codFee || shippingConfig.codHandlingFee
      : 0;

  return {
    ...rawRates,
    shippingCharge: appliedShippingFee,
    codFee: appliedCodFee,
    freeShippingApplied: qualifiesForFreeShipping,
    freeShippingThreshold: freeThreshold,
    appliedShippingFee,
    appliedCodFee,
  };
}

export function mapShippingStatusToOrderStatus(
  shippingStatus: ShippingStatus | string
): string | null {
  switch (shippingStatus) {
    case "DELIVERED":
      return "delivered";
    case "CANCELLED":
      return "cancelled";
    case "PICKUP_SCHEDULED":
    case "PICKED_UP":
    case "IN_TRANSIT":
    case "OUT_FOR_DELIVERY":
    case "AWB_GENERATED":
      return "shipped";
    default:
      return null;
  }
}

export function buildLegacyCheckpoints(shippingStatus: string, city?: string) {
  const stages = [
    { key: "ORDERED", step: "Order Placed" },
    { key: "PACKED", step: "Packed at Atelier" },
    { key: "SHIPPED", step: "Shipped" },
    { key: "OUT_FOR_DELIVERY", step: "Out for Delivery" },
    { key: "DELIVERED", step: "Delivered" },
  ];

  let activeIdx = 0;
  switch (shippingStatus) {
    case "PACKED":
    case "AWB_GENERATED":
    case "PICKUP_SCHEDULED":
      activeIdx = 1;
      break;
    case "PICKED_UP":
    case "IN_TRANSIT":
      activeIdx = 2;
      break;
    case "OUT_FOR_DELIVERY":
      activeIdx = 3;
      break;
    case "DELIVERED":
      activeIdx = 4;
      break;
    default:
      activeIdx = 0;
  }

  return stages.map((st, idx) => ({
    step: st.step,
    sub: idx === activeIdx && city ? `(${city})` : "",
    completed: idx < activeIdx || shippingStatus === "DELIVERED",
    active: idx === activeIdx && shippingStatus !== "DELIVERED",
  }));
}

export async function syncOrderTracking(
  orderId: string,
  options: { force?: boolean } = {}
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      trackingEvents: { orderBy: { eventTime: "asc" } },
      shipments: true,
      items: { include: { variant: { include: { product: true } } } },
    },
  });

  if (!order) return null;
  if (!order.awbNumber) {
    return { order, synced: false, rtoFlagged: false, events: order.trackingEvents };
  }

  const lastSyncMs = order.lastSyncedAt ? new Date(order.lastSyncedAt).getTime() : 0;
  const isStale = Date.now() - lastSyncMs >= TRACKING_STALE_MS;

  if (!options.force && !isStale && order.trackingEvents.length > 0) {
    return {
      order,
      synced: false,
      rtoFlagged:
        order.shippingStatus === "RTO_INITIATED" ||
        order.shippingStatus === "RTO_DELIVERED",
      events: order.trackingEvents,
    };
  }

  const tracking: TrackingResult = await getShippingProvider().trackShipment(
    order.awbNumber
  );

  const now = new Date();
  const nextOrderStatus = mapShippingStatusToOrderStatus(tracking.currentStatus);
  const deliveredDate =
    tracking.currentStatus === "DELIVERED"
      ? tracking.deliveredAt
        ? new Date(tracking.deliveredAt)
        : order.deliveredAt || now
      : order.deliveredAt;

  const isCodDelivered =
    tracking.currentStatus === "DELIVERED" && order.paymentMethod === "COD";

  const updatedOrder = await prisma.$transaction(async (tx) => {
    await tx.shipmentTrackingEvent.deleteMany({
      where: { orderId: order.id, awbNumber: order.awbNumber! },
    });

    if (tracking.events.length > 0) {
      await tx.shipmentTrackingEvent.createMany({
        data: tracking.events.map((ev) => ({
          orderId: order.id,
          awbNumber: order.awbNumber!,
          status: ev.status,
          location: ev.location,
          remarks: ev.remarks,
          eventTime: new Date(ev.eventTime),
          rawPayload: ev.rawPayload ? JSON.stringify(ev.rawPayload) : null,
        })),
      });
    }

    const savedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        shippingStatus: tracking.currentStatus,
        courierName: tracking.courierName || order.courierName,
        lastSyncedAt: now,
        deliveredAt: deliveredDate,
        ...(isCodDelivered ? { paymentStatus: "PAID" } : {}),
        ...(nextOrderStatus ? { status: nextOrderStatus } : {}),
      },
      include: {
        trackingEvents: { orderBy: { eventTime: "asc" } },
        shipments: true,
        items: { include: { variant: { include: { product: true } } } },
      },
    });

    await tx.shipment.updateMany({
      where: { orderId: order.id },
      data: {
        courierName: tracking.courierName || order.courierName || undefined,
        status: tracking.currentStatus,
        statusDetail:
          tracking.events[tracking.events.length - 1]?.remarks ||
          `Shipment status: ${tracking.currentStatus}`,
        checkpointsJson: JSON.stringify(
          buildLegacyCheckpoints(tracking.currentStatus, tracking.currentLocation)
        ),
      },
    });

    return savedOrder;
  });

  return {
    order: updatedOrder,
    synced: true,
    rtoFlagged: tracking.rtoFlagged,
    events: updatedOrder.trackingEvents,
  };
}
