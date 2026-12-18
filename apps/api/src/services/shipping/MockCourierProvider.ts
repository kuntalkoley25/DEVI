import crypto from "crypto";
import { shippingConfig } from "./shippingConfig";
import { checkPincodeServiceability } from "../integrations";
import {
  CourierRateOption,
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

const REMOTE_NON_SERVICEABLE_PREFIXES = new Set(["99", "00"]);
const PREPAID_ONLY_PREFIXES = new Set(["19", "79", "90", "91", "92", "93", "94"]);

function normalizePin(pin: string): string {
  return String(pin || "").trim();
}

function formatDateDisplay(date: Date): string {
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function computeZoneSurcharge(pickupPin: string, deliveryPin: string): number {
  if (pickupPin.slice(0, 2) === deliveryPin.slice(0, 2)) return 0; // Intra-city / state
  if (pickupPin[0] === deliveryPin[0]) return 20; // Same regional zone
  return 40; // National air lane
}

function deterministicInt(seed: string, min: number, max: number): number {
  const digest = crypto.createHash("sha256").update(seed).digest();
  const num = digest.readUInt32BE(0);
  return min + (num % (max - min + 1));
}

export class MockCourierProvider implements ShippingProvider {
  readonly mode = "mock" as const;
  readonly providerName = "MockCourierAdapter (BlueDart / Delhivery)";

  async checkServiceability(
    pickupPincode: string,
    deliveryPincode: string,
    weightGrams: number,
    cod: boolean
  ): Promise<ServiceabilityResult> {
    const cleanDelivery = normalizePin(deliveryPincode);
    const cleanPickup = normalizePin(pickupPincode) || "700001";

    if (!/^[1-9][0-9]{5}$/.test(cleanDelivery)) {
      return {
        pincode: cleanDelivery,
        pickupPincode: cleanPickup,
        serviceable: false,
        codAvailable: false,
        estimatedDays: 0,
        estimatedDeliveryDate: "Unavailable",
        estimatedDeliveryIso: new Date().toISOString(),
        courierName: "Unavailable",
        city: "Unknown",
        state: "Unknown",
        reason: "Enter a valid 6-digit Indian pincode.",
      };
    }

    const prefix2 = cleanDelivery.slice(0, 2);
    if (REMOTE_NON_SERVICEABLE_PREFIXES.has(prefix2)) {
      return {
        pincode: cleanDelivery,
        pickupPincode: cleanPickup,
        serviceable: false,
        codAvailable: false,
        estimatedDays: 0,
        estimatedDeliveryDate: "Unavailable",
        estimatedDeliveryIso: new Date().toISOString(),
        courierName: "Unavailable",
        city: "Restricted Zone",
        state: "India",
        reason: "Delivery is currently not serviceable for this remote PIN code.",
      };
    }

    const region = await checkPincodeServiceability(cleanDelivery);
    if (!region.serviceable) {
      return {
        pincode: cleanDelivery,
        pickupPincode: cleanPickup,
        serviceable: false,
        codAvailable: false,
        estimatedDays: 0,
        estimatedDeliveryDate: "Unavailable",
        estimatedDeliveryIso: new Date().toISOString(),
        courierName: "Unavailable",
        city: region.city,
        state: region.state,
        reason: "Pincode is currently unserviceable.",
      };
    }

    const isMetro =
      prefix2 === cleanPickup.slice(0, 2) ||
      ["11", "40", "56", "60", "50", "70", "38", "41"].includes(prefix2);
    const extraWeightDays = weightGrams > 1000 ? 1 : 0;
    const baseDays = Math.max(2, Math.min(7, (region.estimatedDays || 4) + extraWeightDays));
    const codAvailable = !PREPAID_ONLY_PREFIXES.has(prefix2);
    const courierName = isMetro ? "Blue Dart Air Express" : "Delhivery Surface & Air";

    if (cod && !codAvailable) {
      // Return real COD availability alongside ETA so storefront/checkout can warn Prepaid Only
    }

    const etaDate = new Date(Date.now() + baseDays * 86_400_000);
    return {
      pincode: cleanDelivery,
      pickupPincode: cleanPickup,
      serviceable: true,
      codAvailable,
      estimatedDays: baseDays,
      estimatedDeliveryDate: formatDateDisplay(etaDate),
      estimatedDeliveryIso: etaDate.toISOString(),
      courierName,
      city: region.city,
      state: region.state,
    };
  }

  async calculateRates(
    pickupPincode: string,
    deliveryPincode: string,
    weightGrams: number,
    dimensions: ParcelDimensions,
    cod: boolean
  ): Promise<RateCalculationResult> {
    const serv = await this.checkServiceability(
      pickupPincode,
      deliveryPincode,
      weightGrams,
      cod
    );
    const codFeeConfig = Math.max(0, Number(shippingConfig.codHandlingFee || 49));
    const freeThreshold = Math.max(0, Number(shippingConfig.freeShippingThreshold || 999));

    if (!serv.serviceable) {
      return {
        pickupPincode: serv.pickupPincode,
        deliveryPincode: serv.pincode,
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

    // Volumetric weight in grams: (L * B * H in cm) / 5000 * 1000
    const volumetricGrams =
      ((dimensions.lengthCm * dimensions.breadthCm * dimensions.heightCm) / 5000) *
      1000;
    const chargeableGrams = Math.max(150, weightGrams, volumetricGrams);
    const slab500g = Math.max(1, Math.ceil(chargeableGrams / 500));
    const zoneExtra = computeZoneSurcharge(serv.pickupPincode, serv.pincode);

    const blueDartFreight = Math.round(59 + (slab500g - 1) * 28 + zoneExtra);
    const delhiveryFreight = Math.round(45 + (slab500g - 1) * 22 + Math.round(zoneExtra * 0.75));
    const xpressBeesFreight = Math.round(49 + (slab500g - 1) * 24 + Math.round(zoneExtra * 0.8));

    const appliedCodFee = cod && serv.codAvailable ? codFeeConfig : 0;

    const options: CourierRateOption[] = [
      {
        courierName: "Blue Dart Air Express",
        serviceType: "Priority Air Insured",
        estimatedDays: Math.max(2, serv.estimatedDays - 1),
        freightCharge: blueDartFreight,
        codCharge: appliedCodFee,
        totalRate: blueDartFreight + appliedCodFee,
        isRecommended: serv.courierName.includes("Blue Dart"),
      },
      {
        courierName: "Delhivery Surface & Air",
        serviceType: "Standard Insured Parcel",
        estimatedDays: serv.estimatedDays,
        freightCharge: delhiveryFreight,
        codCharge: appliedCodFee,
        totalRate: delhiveryFreight + appliedCodFee,
        isRecommended: serv.courierName.includes("Delhivery"),
      },
      {
        courierName: "XpressBees Direct",
        serviceType: "Express Surface",
        estimatedDays: serv.estimatedDays + 1,
        freightCharge: xpressBeesFreight,
        codCharge: appliedCodFee,
        totalRate: xpressBeesFreight + appliedCodFee,
        isRecommended: false,
      },
    ];

    const selected = options.find((o) => o.isRecommended) || options[0];

    return {
      pickupPincode: serv.pickupPincode,
      deliveryPincode: serv.pincode,
      weightGrams: Math.round(chargeableGrams),
      serviceable: true,
      codAvailable: serv.codAvailable,
      courierName: selected.courierName,
      estimatedDays: selected.estimatedDays,
      estimatedDeliveryDate: serv.estimatedDeliveryDate,
      freightCharge: selected.freightCharge,
      codFee: appliedCodFee,
      shippingCharge: selected.freightCharge,
      freeShippingApplied: false,
      freeShippingThreshold: freeThreshold,
      options,
    };
  }

  async createShipmentAndAWB(
    order: ShipmentOrderInput
  ): Promise<CreateShipmentResult> {
    const serv = await this.checkServiceability(
      order.pickupPincode,
      order.deliveryAddress.pincode,
      order.weightGrams,
      order.paymentMethod === "COD"
    );

    const courierName = serv.serviceable
      ? serv.courierName
      : "Blue Dart Air Express";
    const isDelhivery = courierName.toLowerCase().includes("delhivery");
    const awbDigits = deterministicInt(
      `${order.orderId}:${order.orderNumber}:${Date.now()}`,
      100000000,
      999999999
    );
    const awbNumber = isDelhivery ? `DLV${awbDigits}IN` : `BD${awbDigits}IN`;
    const cleanOrderNo = order.orderNumber.replace(/[^A-Z0-9]/gi, "");
    const shipmentId = `MOCK-SHP-${cleanOrderNo}-${deterministicInt(order.orderId, 100, 999)}`;

    const etaDays = serv.estimatedDays > 0 ? serv.estimatedDays : 4;
    const estimatedDeliveryDate = new Date(Date.now() + etaDays * 86_400_000);

    return {
      awbNumber,
      shipmentId,
      courierName,
      estimatedDeliveryDate,
      trackingUrl: `/track-order?query=${encodeURIComponent(awbNumber)}`,
      rawResponse: {
        provider: "mock",
        orderNumber: order.orderNumber,
        awbNumber,
        shipmentId,
        courierName,
        dimensions: order.dimensions,
        weightGrams: order.weightGrams,
      },
    };
  }

  async generateShippingLabel(shipmentId: string): Promise<GenerateLabelResult> {
    const encoded = encodeURIComponent(shipmentId);
    return {
      shipmentId,
      labelUrl: `/api/v1/shipping/label/${encoded}`,
      format: "pdf",
    };
  }

  async schedulePickup(
    shipmentIds: string[],
    pickupDate: Date
  ): Promise<SchedulePickupResult> {
    const token = `PKP-${crypto.randomInt(100000, 999999)}`;
    return {
      pickupToken: token,
      scheduledDate: pickupDate.toISOString(),
      shipmentIds,
      status: "PICKUP_SCHEDULED",
      rawResponse: {
        provider: "mock",
        pickupToken: token,
        count: shipmentIds.length,
        scheduledFor: pickupDate.toISOString(),
      },
    };
  }

  async trackShipment(awbNumber: string): Promise<TrackingResult> {
    const cleanAwb = awbNumber.trim().toUpperCase();
    const courierName = cleanAwb.startsWith("DLV")
      ? "Delhivery Surface & Air"
      : "Blue Dart Air Express";

    // Special deterministic suffixes allow QA testers to trigger every terminal status cleanly in mock mode:
    // - Ending in RTO / 99RTO triggers RTO_INITIATED
    // - Ending in RTODEL triggers RTO_DELIVERED
    // - Ending in DEL triggers DELIVERED
    // - Ending in OFD triggers OUT_FOR_DELIVERY
    // Otherwise build realistic multi-step progression based on AWB hash
    const now = Date.now();
    const h = (offsetHours: number) =>
      new Date(now - offsetHours * 3600_000).toISOString();

    const baseEvents: TrackingEventInput[] = [
      {
        status: "AWB_GENERATED",
        location: "Kolkata Heritage Dispatch Hub, WB",
        remarks: `Electronic manifest & AWB ${cleanAwb} registered.`,
        eventTime: h(42),
      },
      {
        status: "PICKUP_SCHEDULED",
        location: "KK Jewellery Enterprise Vault, Kolkata",
        remarks: "Courier pickup slot confirmed by dispatch team.",
        eventTime: h(36),
      },
      {
        status: "PICKED_UP",
        location: "Kolkata Airport Sort Center, WB",
        remarks: "Tamper-evident jewelry parcel handed over to courier executive.",
        eventTime: h(28),
      },
      {
        status: "IN_TRANSIT",
        location: "National Air Cargo Hub, Nagpur / Mumbai",
        remarks: "Shipment cleared air transit scan and routed toward destination hub.",
        eventTime: h(14),
      },
    ];

    let currentStatus: ShippingStatus = "IN_TRANSIT";
    let events = [...baseEvents];
    let rtoFlagged = false;
    let deliveredAt: string | undefined;

    if (cleanAwb.includes("RTODEL")) {
      currentStatus = "RTO_DELIVERED";
      rtoFlagged = true;
      events.push(
        {
          status: "OUT_FOR_DELIVERY",
          location: "Destination Delivery Center",
          remarks: "First delivery attempt unsuccessful (consignee unreachable).",
          eventTime: h(8),
        },
        {
          status: "RTO_INITIATED",
          location: "Destination Return Hub",
          remarks: "Maximum attempts exhausted. Return-to-Origin (RTO) initiated.",
          eventTime: h(4),
        },
        {
          status: "RTO_DELIVERED",
          location: "KK Jewellery Enterprise Vault, Kolkata",
          remarks: "RTO parcel safely returned and verified at origin warehouse.",
          eventTime: h(1),
        }
      );
    } else if (cleanAwb.includes("RTO")) {
      currentStatus = "RTO_INITIATED";
      rtoFlagged = true;
      events.push(
        {
          status: "OUT_FOR_DELIVERY",
          location: "Destination Delivery Center",
          remarks: "Delivery attempt failed — address incomplete / customer unavailable.",
          eventTime: h(6),
        },
        {
          status: "RTO_INITIATED",
          location: "Destination Return Hub",
          remarks: "Shipment flagged for Return-to-Origin (RTO) back to origin.",
          eventTime: h(2),
        }
      );
    } else if (cleanAwb.includes("DEL")) {
      currentStatus = "DELIVERED";
      deliveredAt = h(1);
      events.push(
        {
          status: "OUT_FOR_DELIVERY",
          location: "Local City Delivery Hub",
          remarks: "Out for delivery with courier partner (OTP/ID verification enabled).",
          eventTime: h(5),
        },
        {
          status: "DELIVERED",
          location: "Consignee Address",
          remarks: "Delivered safely & signed by recipient.",
          eventTime: deliveredAt,
        }
      );
    } else if (cleanAwb.includes("OFD")) {
      currentStatus = "OUT_FOR_DELIVERY";
      events.push({
        status: "OUT_FOR_DELIVERY",
        location: "Destination City Last-Mile Center",
        remarks: "Courier executive is out for delivery today.",
        eventTime: h(2),
      });
    } else {
      const stageBucket = deterministicInt(cleanAwb, 0, 2);
      if (stageBucket === 2) {
        currentStatus = "OUT_FOR_DELIVERY";
        events.push({
          status: "OUT_FOR_DELIVERY",
          location: "Destination City Last-Mile Hub",
          remarks: "Assigned to delivery executive; expected delivery today.",
          eventTime: h(2),
        });
      }
    }

    const latest = events[events.length - 1];
    return {
      awbNumber: cleanAwb,
      courierName,
      currentStatus,
      currentLocation: latest.location,
      estimatedDeliveryDate: formatDateDisplay(new Date(now + 2 * 86_400_000)),
      deliveredAt,
      rtoFlagged,
      events,
      rawResponse: {
        provider: "mock",
        awbNumber: cleanAwb,
        currentStatus,
        eventCount: events.length,
      },
    };
  }

  async createReversePickup(
    returnRequest: ReturnRequestInput
  ): Promise<ReversePickupResult> {
    const revDigits = deterministicInt(
      `${returnRequest.returnRequestId}:${returnRequest.orderNumber}`,
      100000000,
      999999999
    );
    const reverseAwbNumber = `REVBD${revDigits}IN`;
    const reverseShipmentId = `MOCK-REV-${returnRequest.returnRequestId.slice(0, 8).toUpperCase()}`;
    const pickupDate = new Date(Date.now() + 86_400_000).toISOString();

    return {
      reverseAwbNumber,
      reverseShipmentId,
      reverseLabelUrl: `/api/v1/shipping/label/${encodeURIComponent(reverseShipmentId)}`,
      courierName: "Blue Dart Reverse Concierge",
      pickupDate,
      rawResponse: {
        provider: "mock",
        reverseAwbNumber,
        reverseShipmentId,
        pickupDate,
      },
    };
  }
}
