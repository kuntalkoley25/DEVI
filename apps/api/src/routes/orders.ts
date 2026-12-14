import { Router, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../db";
import {
  AuthenticatedRequest,
  optionalAuth,
  requireAuth,
} from "../middleware/auth";
import { checkPincodeServiceability } from "../services/integrations";
import { generateGstInvoicePdf } from "../services/invoice";

export const ordersRouter = Router();

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function serializeOrder(o: {
  id: string;
  orderNumber: string;
  shippingAddress: string;
  subtotal: number;
  gstAmount: number;
  discountAmount: number;
  giftWrapAmount: number;
  promoCode: string | null;
  totalAmount: number;
  status: string;
  createdAt: Date;
  items: Array<{
    id: string;
    quantity: number;
    metalRateSnapshot: number;
    makingChargeSnapshot: number;
    stoneChargeSnapshot: number;
    gstSnapshot: number;
    lineTotal: number;
    variant: {
      id: string;
      sku: string;
      size: string;
      netWeightG: number;
      grossWeightG: number;
      mediaUrls: string;
      product: {
        id: string;
        name: string;
        slug: string;
        purity: string;
        hallmarkCertNo: string;
      };
    };
  }>;
  shipments: Array<{
    id: string;
    shiprocketOrderId: string | null;
    awbCode: string | null;
    courierName: string | null;
    trackingUrl: string | null;
    status: string;
    statusDetail: string | null;
    estimatedDelivery: string | null;
    checkpointsJson: string;
  }>;
}) {
  const shipment = o.shipments[0] || null;
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    shippingAddress: safeJsonParse(o.shippingAddress, {}),
    subtotal: o.subtotal,
    gstAmount: o.gstAmount,
    discountAmount: o.discountAmount,
    giftWrapAmount: o.giftWrapAmount,
    promoCode: o.promoCode,
    totalAmount: o.totalAmount,
    status: o.status,
    createdAt: o.createdAt,
    items: o.items.map((item) => {
      const media = safeJsonParse<string[]>(item.variant.mediaUrls, []);
      return {
        id: item.id,
        variantId: item.variant.id,
        productId: item.variant.product.id,
        slug: item.variant.product.slug,
        name: item.variant.product.name,
        sku: item.variant.sku,
        size: item.variant.size,
        purity: item.variant.product.purity,
        hallmarkCertNo: item.variant.product.hallmarkCertNo,
        quantity: item.quantity,
        imageUrl: media[0] || "/images/adora-choker-1.jpg",
        metalRateSnapshot: item.metalRateSnapshot,
        makingChargeSnapshot: item.makingChargeSnapshot,
        stoneChargeSnapshot: item.stoneChargeSnapshot,
        gstSnapshot: item.gstSnapshot,
        lineTotal: item.lineTotal,
      };
    }),
    shipment: shipment
      ? {
          id: shipment.id,
          shiprocketOrderId: shipment.shiprocketOrderId,
          awbCode: shipment.awbCode,
          courierName: shipment.courierName,
          trackingUrl: shipment.trackingUrl,
          status: shipment.status,
          statusDetail: shipment.statusDetail,
          estimatedDelivery: shipment.estimatedDelivery,
          checkpoints: safeJsonParse<
            Array<{ step: string; date: string; sub?: string; completed: boolean; active?: boolean }>
          >(shipment.checkpointsJson, []),
        }
      : null,
  };
}

ordersRouter.get(
  "/orders",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const statusFilter = (req.query.status as string | undefined)?.trim();
    const search = (req.query.search as string | undefined)?.trim().toLowerCase();

    const raw = await prisma.order.findMany({
      where: { userId: req.user!.sub },
      include: {
        items: {
          include: {
            variant: {
              include: { product: true },
            },
          },
        },
        shipments: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const serialized = raw.map(serializeOrder);
    const counts = {
      all: serialized.length,
      inTransit: serialized.filter((o) =>
        ["pending", "paid", "shipped"].includes(o.status)
      ).length,
      delivered: serialized.filter((o) => o.status === "delivered").length,
      cancelled: serialized.filter((o) => o.status === "cancelled").length,
    };

    const filtered = serialized.filter((o) => {
      if (statusFilter === "in_transit") {
        if (!["pending", "paid", "shipped"].includes(o.status)) return false;
      } else if (statusFilter && statusFilter !== "all") {
        if (o.status !== statusFilter) return false;
      }
      if (search) {
        const hay = `${o.orderNumber} ${o.items.map((i) => i.name).join(" ")}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    res.json({ orders: filtered, counts });
  }
);

ordersRouter.get(
  "/orders/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const order = await prisma.order.findFirst({
      where: {
        id: String(req.params.id),
        ...(req.user!.role === "admin" ? {} : { userId: req.user!.sub }),
      },
      include: {
        items: { include: { variant: { include: { product: true } } } },
        shipments: true,
        payments: true,
      },
    });

    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    res.json({
      ...serializeOrder(order),
      payments: order.payments,
    });
  }
);

ordersRouter.get(
  "/orders/:id/tracking",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const order = await prisma.order.findFirst({
      where: { id: String(req.params.id), userId: req.user!.sub },
      include: { shipments: true },
    });
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    const shipment = order.shipments[0];
    res.json({
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      shipment: shipment
        ? {
            awbCode: shipment.awbCode,
            courierName: shipment.courierName,
            trackingUrl: shipment.trackingUrl,
            status: shipment.status,
            statusDetail: shipment.statusDetail,
            estimatedDelivery: shipment.estimatedDelivery,
            checkpoints: safeJsonParse(shipment.checkpointsJson, []),
          }
        : null,
    });
  }
);

ordersRouter.get(
  "/orders/:id/invoice",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const order = await prisma.order.findFirst({
      where: {
        id: String(req.params.id),
        ...(req.user!.role === "admin" ? {} : { userId: req.user!.sub }),
      },
      include: {
        user: true,
        items: {
          include: {
            variant: { include: { product: true } },
          },
        },
        shipments: true,
      },
    });

    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const addr = safeJsonParse<Record<string, string>>(order.shippingAddress, {});
    const pdf = await generateGstInvoicePdf({
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      customerName: order.user.name,
      customerPhone: order.user.phone,
      customerEmail: order.user.email,
      shippingAddress: addr,
      subtotal: order.subtotal,
      gstAmount: order.gstAmount,
      discountAmount: order.discountAmount,
      giftWrapAmount: order.giftWrapAmount,
      promoCode: order.promoCode,
      totalAmount: order.totalAmount,
      awbCode: order.shipments[0]?.awbCode,
      courierName: order.shipments[0]?.courierName,
      items: order.items.map((item) => ({
        name: item.variant.product.name,
        sku: item.variant.sku,
        purity: item.variant.product.purity,
        hallmarkCertNo: item.variant.product.hallmarkCertNo,
        netWeightG: item.variant.netWeightG,
        grossWeightG: item.variant.grossWeightG,
        quantity: item.quantity,
        metalRateSnapshot: item.metalRateSnapshot,
        makingChargeSnapshot: item.makingChargeSnapshot,
        stoneChargeSnapshot: item.stoneChargeSnapshot,
        gstSnapshot: item.gstSnapshot,
        lineTotal: item.lineTotal,
      })),
    });

    const filename = `DEVI-Invoice-${order.orderNumber.replace("#", "")}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(pdf);
  }
);

ordersRouter.post(
  "/orders/:id/return-request",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      type: z.enum(["exchange", "buyback", "repair"]),
      reason: z.string().min(5),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Provide request type and reason." });
      return;
    }

    const order = await prisma.order.findFirst({
      where: { id: String(req.params.id), userId: req.user!.sub },
    });
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const rr = await prisma.returnRequest.create({
      data: {
        orderId: order.id,
        userId: req.user!.sub,
        type: parsed.data.type,
        reason: parsed.data.reason,
      },
    });

    res.status(201).json(rr);
  }
);

ordersRouter.get("/shipping/serviceability", (req: Request, res: Response) => {
  const pincode = String(req.query.pincode || "");
  const result = checkPincodeServiceability(pincode);
  if (!result.serviceable) {
    res.status(400).json({
      ...result,
      error: "Please enter a valid 6-digit Indian PIN code.",
    });
    return;
  }
  res.json(result);
});

ordersRouter.get(
  "/appointments",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const list = await prisma.bespokeAppointment.findMany({
      where: { userId: req.user!.sub },
      orderBy: { createdAt: "desc" },
    });
    res.json({ appointments: list });
  }
);

ordersRouter.post(
  "/appointments",
  optionalAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      customerName: z.string().min(2),
      customerPhone: z.string().min(10),
      customerEmail: z.string().email().optional().or(z.literal("")),
      productId: z.string().optional(),
      preferredDate: z.string().min(4),
      atelierCity: z.string().default("Mumbai Flagship Atelier"),
      notes: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please complete all appointment fields." });
      return;
    }

    const appt = await prisma.bespokeAppointment.create({
      data: {
        userId: req.user?.sub ?? null,
        customerName: parsed.data.customerName,
        customerPhone: parsed.data.customerPhone,
        customerEmail: parsed.data.customerEmail || null,
        productId: parsed.data.productId || null,
        preferredDate: parsed.data.preferredDate,
        atelierCity: parsed.data.atelierCity,
        notes: parsed.data.notes || null,
      },
    });

    res.status(201).json({ appointment: appt });
  }
);
