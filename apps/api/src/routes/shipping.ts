import crypto from "crypto";
import { Request, Response, Router } from "express";
import { z } from "zod";
import { optionalAuth, requireAuth, AuthenticatedRequest } from "../middleware/auth";
import { rateLimit } from "../middleware/rateLimit";
import { prisma } from "../db";
import { generateOrdersDispatchPdf } from "../services/dispatchPdf";
import { getStoreSettings } from "../services/storeSettings";
import {
  calculateCheckoutShipping,
  checkServiceabilityCached,
  parseShippingAddressSafe,
  shippingConfig,
  syncOrderTracking,
} from "../services/shipping";

export const shippingRouter = Router();

const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Feature 2: Pincode Serviceability & EDD Checker (12-hour cached)
shippingRouter.get(
  "/shipping/serviceability",
  rateLimit("shipping-serviceability", 120, 60),
  async (req: Request, res: Response) => {
    const pincode = String(req.query.pincode || "").trim();
    const rawWeight = Number(req.query.weight || 150);
    const cod = String(req.query.cod ?? "true").toLowerCase() !== "false";

    if (!PINCODE_REGEX.test(pincode)) {
      res.status(400).json({
        error: "Enter a valid 6-digit Indian PIN code.",
        serviceable: false,
      });
      return;
    }

    const weightGrams =
      Number.isFinite(rawWeight) && rawWeight > 0 ? Math.min(20000, rawWeight) : 150;

    try {
      const result = await checkServiceabilityCached(pincode, weightGrams, cod);
      res.json({
        ...result,
        panIndia: result.serviceable,
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : "Unable to check pincode serviceability right now.",
      });
    }
  }
);

// Feature 3: Real-Time Shipping Rate Calculation (Checkout)
shippingRouter.post(
  "/shipping/calculate-rates",
  rateLimit("shipping-rates", 120, 60),
  async (req: Request, res: Response) => {
    const schema = z.object({
      pincode: z.string().regex(PINCODE_REGEX, "Valid 6-digit Indian pincode required"),
      weightGrams: z.number().positive().max(25000).optional().default(150),
      subtotal: z.number().nonnegative(),
      paymentMethod: z.enum(["PREPAID", "COD"]).default("PREPAID"),
      dimensions: z
        .object({
          lengthCm: z.number().positive().max(100),
          breadthCm: z.number().positive().max(100),
          heightCm: z.number().positive().max(100),
        })
        .optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid shipping rate request.",
        issues: parsed.error.issues,
      });
      return;
    }

    try {
      const calc = await calculateCheckoutShipping({
        deliveryPincode: parsed.data.pincode,
        weightGrams: parsed.data.weightGrams,
        subtotal: parsed.data.subtotal,
        paymentMethod: parsed.data.paymentMethod,
        dimensions: parsed.data.dimensions,
      });

      res.json(calc);
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : "Failed to calculate real-time courier rates.",
      });
    }
  }
);

// Feature 4: Public Branded Live Order Tracking (Order ID or AWB Number, 30-min stale refresh)
shippingRouter.get(
  "/shipping/track",
  rateLimit("shipping-track", 30, 60),
  optionalAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const rawQuery = String(req.query.query || "").trim();
    const verifyPin = String(req.query.pincode || "").trim();
    if (!rawQuery || rawQuery.length < 3) {
      res.status(400).json({ error: "Enter a valid Order Number or AWB Number." });
      return;
    }

    const upper = rawQuery.toUpperCase();
    const orderMatch = await prisma.order.findFirst({
      where: {
        OR: [
          { awbNumber: upper },
          { awbNumber: rawQuery },
          { orderNumber: upper },
          { orderNumber: rawQuery },
          { id: rawQuery },
          {
            shipments: {
              some: {
                awbCode: upper,
              },
            },
          },
        ],
      },
      include: {
        trackingEvents: { orderBy: { eventTime: "asc" } },
        shipments: true,
        items: { include: { variant: { include: { product: true } } } },
      },
    });

    if (!orderMatch) {
      res.status(404).json({
        error: `No shipment found matching "${rawQuery}". Check your Order ID (e.g. DJ-104821) or AWB number.`,
      });
      return;
    }

    const isOwnerOrAdmin =
      req.user?.role === "admin" || req.user?.sub === orderMatch.userId;
    const initialAddr = parseShippingAddressSafe(orderMatch.shippingAddress);

    if (!isOwnerOrAdmin && verifyPin && initialAddr.pincode && initialAddr.pincode !== verifyPin) {
      res.status(403).json({ error: "Destination PIN verification did not match this order." });
      return;
    }

    const syncedResult = await syncOrderTracking(orderMatch.id, { force: false });
    const order = syncedResult?.order || orderMatch;
    const addr = parseShippingAddressSafe(order.shippingAddress);
    const events = (syncedResult?.events || order.trackingEvents || []).map((ev) => ({
      id: ev.id,
      status: ev.status,
      location: ev.location,
      remarks: ev.remarks,
      eventTime: ev.eventTime,
    }));

    // Build synthesized timeline if order hasn't synced courier scans yet
    const effectiveEvents =
      events.length > 0
        ? events
        : [
            {
              id: `ord-${order.id}`,
              status: order.shippingStatus || "PENDING",
              location: "DEVI Dispatch Vault, Kolkata",
              remarks:
                order.status === "cancelled"
                  ? "Order was cancelled."
                  : order.shippingStatus === "PACKED"
                    ? "Your handcrafted creation has been packed for courier handoff."
                    : "Order received at KK Jewellery Enterprise atelier.",
              eventTime: order.createdAt,
            },
          ];

    res.json({
      orderNumber: order.orderNumber,
      orderStatus: order.status,
      shippingStatus: order.shippingStatus,
      ...(isOwnerOrAdmin
        ? {
            paymentMethod: order.paymentMethod,
            paymentStatus: order.paymentStatus,
          }
        : {}),
      awbNumber: order.awbNumber || order.shipments[0]?.awbCode || null,
      courierName: order.courierName || order.shipments[0]?.courierName || null,
      estimatedDeliveryDate:
        order.estimatedDeliveryDate || order.shipments[0]?.estimatedDelivery || null,
      pickupScheduledAt: order.pickupScheduledAt,
      deliveredAt: order.deliveredAt,
      lastSyncedAt: order.lastSyncedAt,
      rtoFlagged:
        order.shippingStatus === "RTO_INITIATED" ||
        order.shippingStatus === "RTO_DELIVERED",
      destination: {
        city: addr.city || "India",
        state: addr.state || "",
        ...(isOwnerOrAdmin ? { pincode: addr.pincode || "" } : {}),
      },
      items: isOwnerOrAdmin
        ? order.items.map((it) => ({
            name: it.variant.product.name,
            size: it.variant.size,
            quantity: it.quantity,
          }))
        : [],
      events: effectiveEvents,
    });
  }
);

// Authenticated 4x6 Shipping Label Download / Thermal Print View (forward or reverse shipment)
shippingRouter.get(
  "/shipping/label/:shipmentId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const shipmentId = decodeURIComponent(String(req.params.shipmentId || "")).trim();
    const format = String(req.query.format || "pdf").toLowerCase();

    if (!shipmentId) {
      res.status(400).json({ error: "Missing shipment ID" });
      return;
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ shipmentId }, { id: shipmentId }, { orderNumber: shipmentId }],
      },
      include: {
        user: true,
        items: { include: { variant: { include: { product: true } } } },
        shipments: true,
      },
    });

    const reverseReq = !order
      ? await prisma.returnRequest.findFirst({
          where: {
            OR: [{ reverseShipmentId: shipmentId }, { id: shipmentId }],
          },
          include: {
            user: true,
            order: {
              include: {
                items: { include: { variant: { include: { product: true } } } },
              },
            },
          },
        })
      : null;

    const targetOrder = order || reverseReq?.order;
    if (!targetOrder) {
      res.status(404).json({ error: "Shipping label record not found." });
      return;
    }

    const ownerId = order ? order.userId : reverseReq!.userId;
    if (req.user?.role !== "admin" && req.user?.sub !== ownerId) {
      res.status(403).json({ error: "Not authorized to access this shipping label." });
      return;
    }

    const addr = parseShippingAddressSafe(targetOrder.shippingAddress);
    const storeSettings = await getStoreSettings();
    const awbCode = reverseReq
      ? reverseReq.reverseAwbNumber || reverseReq.id
      : order?.awbNumber || order?.shipments[0]?.awbCode || targetOrder.orderNumber;
    const courierName = reverseReq
      ? reverseReq.reverseCourierName || "Blue Dart Reverse Concierge"
      : order?.courierName || order?.shipments[0]?.courierName || "Blue Dart Air Express";

    if (format === "html") {
      const itemsHtml = targetOrder.items
        .map(
          (it) =>
            `<tr><td>${escapeHtml(it.variant.product.name)} (${escapeHtml(it.variant.size)})</td><td style="text-align:right">x${escapeHtml(it.quantity)}</td></tr>`
        )
        .join("");

      const recipientName = addr.fullName || (order ? order.user.name : reverseReq!.user.name);
      const recipientPhone = addr.phone || (order ? order.user.phone : reverseReq!.user.phone);
      const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Shipping Label - ${escapeHtml(targetOrder.orderNumber)}</title>
  <style>
    @page { size: 4in 6in; margin: 0.15in; }
    body { font-family: Arial, sans-serif; width: 3.7in; margin: 0 auto; color: #111; font-size: 11px; }
    .box { border: 2px solid #000; padding: 10px; }
    .hdr { display: flex; justify-content: space-between; border-bottom: 1.5px solid #000; padding-bottom: 6px; margin-bottom: 8px; }
    .badge { font-weight: 800; font-size: 12px; letter-spacing: 0.05em; }
    .awb { border: 1.5px dashed #000; padding: 6px; text-align: center; margin: 8px 0; font-family: monospace; font-size: 13px; font-weight: bold; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    td { padding: 3px 0; border-bottom: 1px solid #ddd; }
  </style>
</head>
<body>
  <div class="box">
    <div class="hdr">
      <div><div class="badge">${reverseReq ? "REVERSE PICKUP LABEL" : "DEVI INSURED PARCEL"}</div><div>KK Jewellery Enterprise</div></div>
      <div style="text-align:right"><strong>${escapeHtml(targetOrder.orderNumber)}</strong><div>${targetOrder.paymentMethod === "COD" ? `COD: Rs. ${Math.round(targetOrder.totalAmount)}` : "PREPAID"}</div></div>
    </div>
    <div><strong>${reverseReq ? "PICKUP FROM (CUSTOMER):" : "DELIVER TO:"}</strong><br/>
      <strong>${escapeHtml(recipientName)}</strong><br/>
      ${escapeHtml(addr.line1 || "")}${addr.line2 ? `<br/>Landmark: ${escapeHtml(addr.line2)}` : ""}<br/>
      ${escapeHtml([addr.city, addr.state].filter(Boolean).join(", "))} - <strong>${escapeHtml(addr.pincode || "")}</strong><br/>
      Tel: ${escapeHtml(recipientPhone)}
    </div>
    <div class="awb">
      <div>COURIER: ${escapeHtml(courierName)}</div>
      <div>AWB: ${escapeHtml(awbCode)}</div>
    </div>
    <table>${itemsHtml}</table>
    <p style="margin-top:8px;font-size:10px;">Origin Warehouse PIN: ${escapeHtml(shippingConfig.warehousePincode)} | ${escapeHtml(storeSettings.brand.name)}</p>
  </div>
</body>
</html>`;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(html);
      return;
    }

    const cityStatePin = [
      [addr.city, addr.state].filter(Boolean).join(", "),
      addr.pincode ? `PIN: ${addr.pincode}` : "",
    ]
      .filter(Boolean)
      .join(" — ");
    const addressLine1 = addr.line1 || "Address unavailable";
    const landmark = addr.line2 || "";
    const fullAddress = [
      addressLine1,
      landmark ? `Landmark: ${landmark}` : "",
      cityStatePin,
    ]
      .filter(Boolean)
      .join(", ");

    const pdf = await generateOrdersDispatchPdf(
      [
        {
          orderNumber: targetOrder.orderNumber,
          createdAt: targetOrder.createdAt,
          status: targetOrder.shippingStatus || targetOrder.status,
          totalAmount: targetOrder.totalAmount,
          awbCode,
          courierName,
          customerName: addr.fullName || (order ? order.user.name : reverseReq!.user.name),
          contactNumber: addr.phone || (order ? order.user.phone : reverseReq!.user.phone),
          addressLine1,
          landmark,
          cityStatePin: cityStatePin || "India",
          fullAddress,
          items: targetOrder.items.map((it) => ({
            name: it.variant.product.name,
            sku: it.variant.sku,
            size: it.variant.size,
            quantity: it.quantity,
          })),
        },
      ],
      {
        ...storeSettings.seller,
        hsnCode: storeSettings.commerce.hsnCode || "7117",
      }
    );

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="DEVI-Label-${targetOrder.orderNumber}.pdf"`
    );
    res.setHeader("Content-Length", String(pdf.length));
    res.send(pdf);
  }
);

// Feature 4 & 6: Scheduled Cron Polling Endpoint for Active Shipments (CRON_SECRET header protected)
shippingRouter.get(
  "/cron/sync-shipments",
  rateLimit("cron-sync", 10, 60),
  async (req: Request, res: Response) => {
    const expectedSecret = shippingConfig.cronSecret;
    const providedHeader = String(req.headers["x-cron-secret"] || "");
    const authHeader = String(req.headers.authorization || "");
    const bearerToken = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";
    const candidate = providedHeader || bearerToken;

    if (!expectedSecret || !candidate || !timingSafeEquals(candidate, expectedSecret)) {
      res.status(401).json({ error: "Unauthorized cron invocation" });
      return;
    }

    const activeOrders = await prisma.order.findMany({
      where: {
        awbNumber: { not: null },
        shippingStatus: {
          in: [
            "AWB_GENERATED",
            "PICKUP_SCHEDULED",
            "PICKED_UP",
            "IN_TRANSIT",
            "OUT_FOR_DELIVERY",
          ],
        },
      },
      select: { id: true, orderNumber: true, awbNumber: true },
    });

    let deliveredCount = 0;
    let rtoFlaggedCount = 0;
    const results: Array<{
      orderId: string;
      orderNumber: string;
      awbNumber: string | null;
      shippingStatus: string;
      rtoFlagged: boolean;
    }> = [];

    for (const row of activeOrders) {
      try {
        const synced = await syncOrderTracking(row.id, { force: true });
        if (synced?.order) {
          if (synced.order.shippingStatus === "DELIVERED") deliveredCount++;
          if (synced.rtoFlagged) rtoFlaggedCount++;
          results.push({
            orderId: row.id,
            orderNumber: row.orderNumber,
            awbNumber: row.awbNumber,
            shippingStatus: synced.order.shippingStatus,
            rtoFlagged: synced.rtoFlagged,
          });
        }
      } catch {
        // Continue syncing remaining active orders even if one courier poll fails
      }
    }

    res.json({
      checkedCount: activeOrders.length,
      syncedCount: results.length,
      deliveredCount,
      rtoFlaggedCount,
      results,
    });
  }
);
