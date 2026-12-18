export type ShippingMode = "mock" | "live";

export type PaymentMethodType = "PREPAID" | "COD";

export type PaymentStatusType = "PENDING" | "PAID" | "FAILED";

export const SHIPPING_STATUSES = [
  "PENDING",
  "PACKED",
  "AWB_GENERATED",
  "PICKUP_SCHEDULED",
  "PICKED_UP",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "RTO_INITIATED",
  "RTO_DELIVERED",
  "CANCELLED",
] as const;

export type ShippingStatus = (typeof SHIPPING_STATUSES)[number];

export const RETURN_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "REJECTED",
  "REVERSE_PICKUP_SCHEDULED",
  "RETURNED",
] as const;

export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export interface ParcelDimensions {
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
}

export const DEFAULT_JEWELRY_WEIGHT_GRAMS = 150;

export const DEFAULT_JEWELRY_DIMENSIONS: ParcelDimensions = {
  lengthCm: 10,
  breadthCm: 10,
  heightCm: 5,
};

export interface ServiceabilityResult {
  pincode: string;
  pickupPincode: string;
  serviceable: boolean;
  codAvailable: boolean;
  estimatedDays: number;
  estimatedDeliveryDate: string;
  estimatedDeliveryIso: string;
  courierName: string;
  city: string;
  state: string;
  reason?: string;
}

export interface CourierRateOption {
  courierName: string;
  serviceType: string;
  estimatedDays: number;
  freightCharge: number;
  codCharge: number;
  totalRate: number;
  isRecommended?: boolean;
}

export interface RateCalculationResult {
  pickupPincode: string;
  deliveryPincode: string;
  weightGrams: number;
  serviceable: boolean;
  codAvailable: boolean;
  courierName: string;
  estimatedDays: number;
  estimatedDeliveryDate: string;
  freightCharge: number;
  codFee: number;
  shippingCharge: number;
  freeShippingApplied: boolean;
  freeShippingThreshold: number;
  options: CourierRateOption[];
}

export interface ShipmentOrderInput {
  orderId: string;
  orderNumber: string;
  createdAt: Date | string;
  paymentMethod: PaymentMethodType;
  subtotal: number;
  totalAmount: number;
  pickupPincode: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  deliveryAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  weightGrams: number;
  dimensions: ParcelDimensions;
  items: Array<{
    name: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    weightGrams?: number;
  }>;
}

export interface CreateShipmentResult {
  awbNumber: string;
  shipmentId: string;
  courierName: string;
  estimatedDeliveryDate: Date;
  trackingUrl?: string;
  rawResponse?: unknown;
}

export interface GenerateLabelResult {
  shipmentId: string;
  labelUrl: string;
  format: "html" | "pdf";
}

export interface SchedulePickupResult {
  pickupToken: string;
  scheduledDate: string;
  shipmentIds: string[];
  status: "PICKUP_SCHEDULED";
  rawResponse?: unknown;
}

export interface TrackingEventInput {
  status: ShippingStatus;
  location: string;
  remarks: string;
  eventTime: string;
  rawPayload?: Record<string, unknown>;
}

export interface TrackingResult {
  awbNumber: string;
  courierName: string;
  currentStatus: ShippingStatus;
  currentLocation: string;
  estimatedDeliveryDate?: string;
  deliveredAt?: string;
  rtoFlagged: boolean;
  events: TrackingEventInput[];
  rawResponse?: unknown;
}

export interface ReturnRequestInput {
  returnRequestId: string;
  orderId: string;
  orderNumber: string;
  forwardAwbNumber?: string | null;
  reason: string;
  customerName: string;
  customerPhone: string;
  pickupAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  weightGrams: number;
  dimensions: ParcelDimensions;
  items: Array<{
    name: string;
    sku: string;
    quantity: number;
    unitPrice: number;
  }>;
}

export interface ReversePickupResult {
  reverseAwbNumber: string;
  reverseShipmentId: string;
  reverseLabelUrl: string;
  courierName: string;
  pickupDate: string;
  rawResponse?: unknown;
}

export interface ShippingProvider {
  readonly mode: ShippingMode;
  readonly providerName: string;

  checkServiceability(
    pickupPincode: string,
    deliveryPincode: string,
    weightGrams: number,
    cod: boolean
  ): Promise<ServiceabilityResult>;

  calculateRates(
    pickupPincode: string,
    deliveryPincode: string,
    weightGrams: number,
    dimensions: ParcelDimensions,
    cod: boolean
  ): Promise<RateCalculationResult>;

  createShipmentAndAWB(order: ShipmentOrderInput): Promise<CreateShipmentResult>;

  generateShippingLabel(shipmentId: string): Promise<GenerateLabelResult>;

  schedulePickup(
    shipmentIds: string[],
    pickupDate: Date
  ): Promise<SchedulePickupResult>;

  trackShipment(awbNumber: string): Promise<TrackingResult>;

  createReversePickup(
    returnRequest: ReturnRequestInput
  ): Promise<ReversePickupResult>;
}
