import { Router, Request, Response } from "express";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "../db";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth";
import { rateLimit } from "../middleware/rateLimit";
import {
  calculateVariantPricing,
  getActiveMetalRateMap,
} from "../services/pricing";
import {
  createRazorpayOrder,
  generateSandboxRazorpaySignature,
} from "../services/integrations";
import {
  verifyRazorpaySignature,
  verifyWebhookSignature,
} from "../utils/crypto";

export const checkoutRouter = Router();

const initiateSchema = z.object({
  addressId: z.string().optional(),
  shippingAddress: z
    .object({
      fullName: z.string().min(2),
      phone: z.string().min(10),
      line1: z.string().min(4),
      line2: z.string().optional(),
      city: z.string().min(2),
      state: z.string().min(2),
      pincode: z.string().regex(/^[1-9][0-9]{5}$/),
    })
    .optional(),
  promoCode: z.string().optional(),
  giftWrap: z.boolean().default(true),
  idempotencyKey: z.string().min(8).optional(),
});

export async function releaseExpiredReservations(): Promise<number> {
  const now = new Date();
  const expiredOrders = await prisma.order.findMany({
    where: {
      status: "pending",
      stockReleased: false,
      priceLockExpiresAt: { lt: now },
    },
    include: { items: true },
  });

  for (const order of expiredOrders) {
    await prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stockQty: { increment: item.quantity } },
        });
      }
      await tx.order.update({
        where: { id: order.id },
        data: { status: "cancelled", stockReleased: true },
      });
      await tx.payment.updateMany({
        where: { orderId: order.id, status: "created" },
        data: { status: "failed" },
      });
    });
  }

  return expiredOrders.length;
}

checkoutRouter.post(
  "/checkout/initiate",
  requireAuth,
  rateLimit("checkout", 20, 60),
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = initiateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Invalid checkout payload",
      });
      return;
    }

    const userId = req.user!.sub;
    const idempotencyKey =
      parsed.data.idempotencyKey ||
      `idem_${userId.slice(0, 8)}_${crypto.randomBytes(8).toString("hex")}`;

    // Idempotency guard: if payment with this key already exists, return existing order
    const existingPayment = await prisma.payment.findUnique({
      where: { idempotencyKey },
      include: { order: true },
    });
    if (existingPayment) {
      res.json({
        orderId: existingPayment.orderId,
        orderNumber: existingPayment.order.orderNumber,
        razorpayOrderId: existingPayment.razorpayOrderId,
        amount: existingPayment.amount,
        amountPaise: Math.round(existingPayment.amount * 100),
        currency: "INR",
        keyId: "rzp_test_devi_atelier",
        sandboxMode: true,
        priceLockExpiresAt: existingPayment.order.priceLockExpiresAt,
      });
      return;
    }

    // Resolve shipping address
    let resolvedAddress = parsed.data.shippingAddress;
    if (!resolvedAddress && parsed.data.addressId) {
      const addr = await prisma.address.findFirst({
        where: { id: parsed.data.addressId, userId },
      });
      if (addr) {
        resolvedAddress = {
          fullName: addr.fullName,
          phone: addr.phone,
          line1: addr.line1,
          line2: addr.line2 ?? undefined,
          city: addr.city,
          state: addr.state,
          pincode: addr.pincode,
        };
      }
    }
    if (!resolvedAddress) {
      const defaultAddr = await prisma.address.findFirst({
        where: { userId },
        orderBy: [{ isDefault: "desc" }],
      });
      if (defaultAddr) {
        resolvedAddress = {
          fullName: defaultAddr.fullName,
          phone: defaultAddr.phone,
          line1: defaultAddr.line1,
          line2: defaultAddr.line2 ?? undefined,
          city: defaultAddr.city,
          state: defaultAddr.state,
          pincode: defaultAddr.pincode,
        };
      }
    }
    if (!resolvedAddress) {
      res.status(400).json({ error: "Please select or add a delivery address." });
      return;
    }

    const { rateMap } = await getActiveMetalRateMap();
    const cartItems = await prisma.cartItem.findMany({
      where: { userId },
      include: {
        variant: { include: { product: true } },
      },
    });

    if (cartItems.length === 0) {
      res.status(400).json({ error: "Your shopping bag is empty." });
      return;
    }

    // Re-verify dynamic pricing server-side
    const computedLines = cartItems.map((ci) => {
      const v = ci.variant;
      const p = v.product;
      const pricing = calculateVariantPricing(
        {
          metalType: p.metalType,
          purity: p.purity,
          grossWeightG: v.grossWeightG,
          netWeightG: v.netWeightG,
          makingChargeType: v.makingChargeType,
          makingChargeValue: v.makingChargeValue,
          stoneCharge: v.stoneCharge,
        },
        rateMap
      );
      return {
        cartItem: ci,
        variant: v,
        product: p,
        pricing,
        lineSubtotal: pricing.subtotal * ci.quantity,
        lineGst: Math.round(pricing.subtotal * ci.quantity * 0.03),
      };
    });

    const subtotal = computedLines.reduce((acc, l) => acc + l.lineSubtotal, 0);
    const giftWrapAmount = parsed.data.giftWrap ? 150 : 0;
    const gstAmount = Math.round(subtotal * 0.03);

    let discountAmount = 0;
    let appliedPromo: string | null = null;
    if (parsed.data.promoCode && parsed.data.promoCode.trim()) {
      const code = parsed.data.promoCode.trim().toUpperCase();
      const coupon = await prisma.coupon.findUnique({ where: { code } });
      if (coupon && coupon.isActive && subtotal >= coupon.minOrderAmount) {
        appliedPromo = coupon.code;
        if (coupon.discountType === "flat") {
          discountAmount = coupon.discountValue;
        } else if (coupon.discountType === "percent") {
          discountAmount = Math.round((subtotal * coupon.discountValue) / 100);
          if (coupon.maxDiscount) {
            discountAmount = Math.min(discountAmount, coupon.maxDiscount);
          }
        } else if (coupon.discountType === "making_waiver") {
          discountAmount = computedLines.reduce(
            (sum, l) => sum + l.pricing.makingCharges * l.cartItem.quantity,
            0
          );
        }
        discountAmount = Math.min(discountAmount, subtotal);
      }
    }

    const totalAmount = Math.max(
      0,
      subtotal + gstAmount + giftWrapAmount - discountAmount
    );

    // PRD §3.1 Statutory PAN verification check for >= ₹2,00,000
    if (totalAmount >= 200000) {
      const buyer = await prisma.user.findUnique({ where: { id: userId } });
      if (!buyer?.panNumberEnc) {
        res.status(422).json({
          error:
            "PAN verification is mandatory under statutory rules for orders of ₹2,00,000 or more.",
          requiresPan: true,
        });
        return;
      }
    }

    const orderNumber = `#DJ-${crypto.randomInt(984211, 999999)}`;
    const priceLockExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const isPostgres = (process.env.DATABASE_URL || "").startsWith("postgres");

    try {
      const createdOrder = await prisma.$transaction(async (tx) => {
        // Concurrency-safe pessimistic inventory reservation
        for (const line of computedLines) {
          if (isPostgres) {
            const rows = await tx.$queryRaw<Array<{ stock_qty: number }>>`
              SELECT stock_qty FROM product_variants WHERE id = ${line.variant.id} FOR UPDATE
            `;
            const available = rows[0]?.stock_qty ?? 0;
            if (available < line.cartItem.quantity) {
              throw new Error(
                `INSUFFICIENT_STOCK:${line.product.name} has only ${available} left.`
              );
            }
            await tx.productVariant.update({
              where: { id: line.variant.id },
              data: { stockQty: { decrement: line.cartItem.quantity } },
            });
          } else {
            // SQLite serialized atomic conditional decrement
            const affected = await tx.$executeRaw`
              UPDATE product_variants
              SET stock_qty = stock_qty - ${line.cartItem.quantity}
              WHERE id = ${line.variant.id} AND stock_qty >= ${line.cartItem.quantity}
            `;
            if (affected === 0) {
              throw new Error(
                `INSUFFICIENT_STOCK:${line.product.name} is out of stock or has insufficient quantity.`
              );
            }
          }
        }

        const order = await tx.order.create({
          data: {
            orderNumber,
            userId,
            shippingAddress: JSON.stringify(resolvedAddress),
            subtotal,
            gstAmount,
            discountAmount,
            giftWrapAmount,
            promoCode: appliedPromo,
            totalAmount,
            status: "pending",
            priceLockExpiresAt,
            items: {
              create: computedLines.map((line) => ({
                variantId: line.variant.id,
                quantity: line.cartItem.quantity,
                metalRateSnapshot: line.pricing.ratePerGram,
                makingChargeSnapshot: line.pricing.makingCharges,
                stoneChargeSnapshot: line.pricing.stoneCharge,
                gstSnapshot: line.lineGst,
                lineTotal: line.lineSubtotal + line.lineGst,
              })),
            },
          },
        });

        return order;
      });

      const rzpOrder = await createRazorpayOrder({
        amountInr: totalAmount,
        receipt: createdOrder.orderNumber,
        notes: { orderId: createdOrder.id },
      });

      await prisma.payment.create({
        data: {
          orderId: createdOrder.id,
          razorpayOrderId: rzpOrder.razorpayOrderId,
          amount: totalAmount,
          status: "created",
          idempotencyKey,
        },
      });

      res.status(201).json({
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        razorpayOrderId: rzpOrder.razorpayOrderId,
        amount: totalAmount,
        amountPaise: rzpOrder.amountPaise,
        currency: rzpOrder.currency,
        keyId: rzpOrder.keyId,
        sandboxMode: rzpOrder.sandboxMode,
        priceLockExpiresAt: createdOrder.priceLockExpiresAt,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Checkout failed";
      if (msg.startsWith("INSUFFICIENT_STOCK:")) {
        res.status(409).json({ error: msg.replace("INSUFFICIENT_STOCK:", "") });
        return;
      }
      res.status(500).json({ error: msg });
    }
  }
);

checkoutRouter.post(
  "/checkout/verify",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      orderId: z.string().min(1),
      razorpayOrderId: z.string().min(1),
      razorpayPaymentId: z.string().min(1),
      razorpaySignature: z.string().optional(),
      sandboxConfirm: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid payment verification payload" });
      return;
    }

    const { orderId, razorpayOrderId, razorpayPaymentId } = parsed.data;
    const signature =
      parsed.data.sandboxConfirm && !parsed.data.razorpaySignature
        ? generateSandboxRazorpaySignature(razorpayOrderId, razorpayPaymentId)
        : parsed.data.razorpaySignature || "";

    if (!verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, signature)) {
      res.status(400).json({ error: "Invalid Razorpay HMAC signature" });
      return;
    }

    const order = await prisma.order.findFirst({
      where: { id: orderId, userId: req.user!.sub },
    });
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    if (order.status === "paid") {
      res.json({ verified: true, orderId: order.id, orderNumber: order.orderNumber });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.updateMany({
        where: { orderId: order.id, razorpayOrderId },
        data: {
          razorpayPaymentId,
          razorpaySignature: signature,
          status: "captured",
        },
      });
      await tx.order.update({
        where: { id: order.id },
        data: { status: "paid" },
      });
      await tx.shipment.create({
        data: {
          orderId: order.id,
          courierName: "BlueDart Air",
          status: "Order Placed",
          statusDetail:
            "Order confirmed at Mumbai Atelier. Anti-tarnish quality check & dispatch queued.",
          estimatedDelivery: new Date(
            Date.now() + 3 * 86400_000
          ).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
          checkpointsJson: JSON.stringify([
            {
              step: "Order Placed",
              date: new Date().toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              }),
              completed: true,
            },
            { step: "Handcrafted & Verified", date: "", completed: false },
            { step: "Dispatched from Atelier", date: "", completed: false },
            { step: "In Transit", date: "", completed: false },
            { step: "Out for Delivery", date: "", completed: false },
            { step: "Delivered", date: "", completed: false },
          ]),
        },
      });
      await tx.cartItem.deleteMany({ where: { userId: req.user!.sub } });
      await tx.user.update({
        where: { id: req.user!.sub },
        data: { rewardPoints: { increment: Math.round(order.totalAmount / 100) } },
      });
    });

    res.json({
      verified: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
    });
  }
);

checkoutRouter.post(
  "/payments/razorpay-webhook",
  async (req: Request, res: Response) => {
    const signature = String(req.headers["x-razorpay-signature"] || "");
    const rawBody =
      typeof req.body === "string" ? req.body : JSON.stringify(req.body);

    if (!signature || !verifyWebhookSignature(rawBody, signature)) {
      res.status(401).json({ error: "Invalid webhook HMAC-SHA256 signature" });
      return;
    }

    const event = req.body?.event as string | undefined;
    const entity = req.body?.payload?.payment?.entity as
      | {
          id?: string;
          order_id?: string;
          status?: string;
        }
      | undefined;

    if (!entity?.order_id) {
      res.json({ received: true });
      return;
    }

    const payment = await prisma.payment.findFirst({
      where: { razorpayOrderId: entity.order_id },
      include: { order: { include: { items: true } } },
    });

    if (!payment) {
      res.json({ received: true, ignored: "unknown_order" });
      return;
    }

    // Idempotency guard: skip if already captured
    if (payment.status === "captured" && event === "payment.captured") {
      res.json({ received: true, idempotent: true });
      return;
    }

    if (event === "payment.captured") {
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            razorpayPaymentId: entity.id || payment.razorpayPaymentId,
            razorpaySignature: signature,
            status: "captured",
          },
        });
        await tx.order.update({
          where: { id: payment.orderId },
          data: { status: "paid" },
        });
      });
    } else if (event === "payment.failed") {
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "failed" },
        });
        if (!payment.order.stockReleased && payment.order.status === "pending") {
          for (const item of payment.order.items) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stockQty: { increment: item.quantity } },
            });
          }
          await tx.order.update({
            where: { id: payment.orderId },
            data: { status: "cancelled", stockReleased: true },
          });
        }
      });
    }

    res.json({ received: true });
  }
);
