import { Router, Request, Response } from "express";
import crypto from "crypto";
import { z } from "zod";
import { config } from "../config";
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
import { calculateCheckoutShipping } from "../services/shipping";

export const checkoutRouter = Router();

const initiateSchema = z.object({
  addressId: z.string().optional(),
  shippingAddress: z
    .preprocess((val) => {
      if (val && typeof val === "object" && !Array.isArray(val)) {
        const v = val as Record<string, unknown>;
        return { ...v, line2: v.line2 ?? v.landmark ?? "" };
      }
      return val;
    }, z.object({
      fullName: z.string().trim().min(2, "Full name is required"),
      phone: z.string().trim().min(10, "Valid 10-digit mobile number is required"),
      line1: z.string().trim().min(4, "Address Line 1 is required"),
      line2: z.string().trim().min(2, "Nearest landmark is required"),
      city: z.string().trim().min(2, "City is required"),
      state: z.string().trim().min(2, "State is required"),
      pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Valid 6-digit PIN required"),
    }))
    .optional(),
  promoCode: z.string().optional(),
  giftWrap: z.boolean().default(true),
  paymentMethod: z.enum(["PREPAID", "COD"]).default("PREPAID"),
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
    const accountUser = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        isAgeVerified: true,
        parentalConsentStatus: true,
        dateOfBirth: true,
      },
    });
    if (
      accountUser &&
      (accountUser.parentalConsentStatus === "PENDING" ||
        accountUser.parentalConsentStatus === "BLOCKED" ||
        (accountUser.dateOfBirth && !accountUser.isAgeVerified))
    ) {
      res.status(403).json({
        error:
          "Age verification or verifiable parental consent is required under India DPDP Act 2023 before placing an order.",
        requiresAgeVerification: true,
      });
      return;
    }

    const idempotencyKey =
      parsed.data.idempotencyKey ||
      `idem_${userId.slice(0, 8)}_${crypto.randomBytes(8).toString("hex")}`;

    // Idempotency guard: if payment with this key already exists for THIS user, return existing order
    const existingPayment = await prisma.payment.findUnique({
      where: { idempotencyKey },
      include: { order: true },
    });
    if (existingPayment) {
      if (existingPayment.order.userId !== userId) {
        res.status(409).json({ error: "Idempotency key conflict" });
        return;
      }
      res.json({
        orderId: existingPayment.orderId,
        orderNumber: existingPayment.order.orderNumber,
        razorpayOrderId: existingPayment.razorpayOrderId,
        amount: existingPayment.amount,
        amountPaise: Math.round(existingPayment.amount * 100),
        currency: "INR",
        keyId: config.razorpayKeyId || "rzp_test_devi_atelier",
        sandboxMode: !(config.razorpayKeyId && config.razorpayKeySecret),
        priceLockExpiresAt: existingPayment.order.priceLockExpiresAt,
      });
      return;
    }

    // Resolve shipping address
    let resolvedAddress = parsed.data.shippingAddress;
    if (resolvedAddress && !parsed.data.addressId) {
      const existingCount = await prisma.address.count({ where: { userId } });
      const duplicate = await prisma.address.findFirst({
        where: {
          userId,
          line1: resolvedAddress.line1,
          pincode: resolvedAddress.pincode,
        },
      });
      if (!duplicate) {
        await prisma.address.create({
          data: {
            userId,
            fullName: resolvedAddress.fullName,
            phone: resolvedAddress.phone,
            line1: resolvedAddress.line1,
            line2: resolvedAddress.line2,
            city: resolvedAddress.city,
            state: resolvedAddress.state,
            pincode: resolvedAddress.pincode,
            isDefault: existingCount === 0,
          },
        });
      }
    }
    if (!resolvedAddress && parsed.data.addressId) {
      const addr = await prisma.address.findFirst({
        where: { id: parsed.data.addressId, userId },
      });
      if (addr) {
        if (!addr.line2 || addr.line2.trim().length < 2) {
          res.status(400).json({
            error: "Please add your nearest landmark to this delivery address before continuing.",
          });
          return;
        }
        resolvedAddress = {
          fullName: addr.fullName,
          phone: addr.phone,
          line1: addr.line1,
          line2: addr.line2.trim(),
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
        if (!defaultAddr.line2 || defaultAddr.line2.trim().length < 2) {
          res.status(400).json({
            error: "Please add your nearest landmark to your saved delivery address before continuing.",
          });
          return;
        }
        resolvedAddress = {
          fullName: defaultAddr.fullName,
          phone: defaultAddr.phone,
          line1: defaultAddr.line1,
          line2: defaultAddr.line2.trim(),
          city: defaultAddr.city,
          state: defaultAddr.state,
          pincode: defaultAddr.pincode,
        };
      }
    }
    if (!resolvedAddress) {
      res.status(400).json({ error: "Please select or add a delivery address with your nearest landmark." });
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

    const preShippingTotal = Math.max(
      0,
      subtotal + gstAmount + giftWrapAmount - discountAmount
    );

    const paymentMethod = parsed.data.paymentMethod;
    const totalWeightGrams = Math.max(
      150,
      Math.round(
        computedLines.reduce(
          (acc, l) => acc + Math.max(10, Number(l.variant.grossWeightG || 20)) * l.cartItem.quantity,
          0
        )
      )
    );

    const shippingCalc = await calculateCheckoutShipping({
      deliveryPincode: resolvedAddress.pincode,
      weightGrams: totalWeightGrams,
      subtotal,
      paymentMethod,
    });

    if (!shippingCalc.serviceable) {
      res.status(400).json({
        error: `Delivery is currently not serviceable for PIN code ${resolvedAddress.pincode}.`,
      });
      return;
    }

    if (paymentMethod === "COD" && !shippingCalc.codAvailable) {
      res.status(400).json({
        error: `Cash on Delivery is unavailable for PIN code ${resolvedAddress.pincode}. Please select UPI / Card / Prepaid.`,
      });
      return;
    }

    const shippingCharge = shippingCalc.appliedShippingFee;
    const codFee = paymentMethod === "COD" ? shippingCalc.appliedCodFee : 0;
    const totalAmount = Math.max(0, preShippingTotal + shippingCharge + codFee);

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
            shippingCharge,
            codFee,
            paymentMethod,
            paymentStatus: "PENDING",
            courierName: shippingCalc.courierName,
            shippingStatus: paymentMethod === "COD" ? "PACKED" : "PENDING",
            estimatedDeliveryDate: new Date(
              Date.now() + Math.max(1, shippingCalc.estimatedDays || 4) * 86_400_000
            ),
            promoCode: appliedPromo,
            totalAmount,
            status: paymentMethod === "COD" ? "paid" : "pending",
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

        if (paymentMethod === "COD") {
          await tx.shipment.create({
            data: {
              orderId: order.id,
              courierName: shippingCalc.courierName,
              status: "PACKED",
              statusDetail:
                "COD Order confirmed at KK Jewellery Enterprise atelier. Ready for AWB generation.",
              estimatedDelivery: shippingCalc.estimatedDeliveryDate,
              checkpointsJson: JSON.stringify([
                {
                  step: "Order Placed",
                  date: new Date().toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
                  completed: true,
                },
                { step: "Packed at Atelier", date: "", completed: false, active: true },
                { step: "Shipped", date: "", completed: false },
                { step: "Out for Delivery", date: "", completed: false },
                { step: "Delivered", date: "", completed: false },
              ]),
            },
          });
          await tx.cartItem.deleteMany({ where: { userId } });
          await tx.user.update({
            where: { id: userId },
            data: { rewardPoints: { increment: Math.round(totalAmount / 100) } },
          });
        }

        return order;
      });

      if (paymentMethod === "COD") {
        await prisma.payment.create({
          data: {
            orderId: createdOrder.id,
            razorpayOrderId: `COD_${createdOrder.orderNumber.replace("#", "")}`,
            amount: totalAmount,
            status: "created",
            idempotencyKey,
          },
        });

        res.status(201).json({
          orderId: createdOrder.id,
          orderNumber: createdOrder.orderNumber,
          paymentMethod: "COD",
          codConfirmed: true,
          amount: totalAmount,
          shippingCharge,
          codFee,
          courierName: shippingCalc.courierName,
          estimatedDeliveryDate: shippingCalc.estimatedDeliveryDate,
          currency: "INR",
        });
        return;
      }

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
      res.status(500).json({
        error: config.isProduction ? "Could not complete checkout. Please try again." : msg,
      });
    }
  }
);

checkoutRouter.post(
  "/checkout/verify",
  requireAuth,
  rateLimit("checkout-verify", 30, 60),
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
    const isLiveRazorpayConfigured = Boolean(
      config.razorpayKeyId && config.razorpayKeySecret
    );
    const allowSandbox =
      !isLiveRazorpayConfigured &&
      (!config.isProduction || process.env.ALLOW_SANDBOX_CHECKOUT === "true");

    if (parsed.data.sandboxConfirm && !parsed.data.razorpaySignature && !allowSandbox) {
      res.status(403).json({ error: "Sandbox payment bypass is disabled in live mode" });
      return;
    }

    const signature =
      parsed.data.sandboxConfirm && !parsed.data.razorpaySignature && allowSandbox
        ? generateSandboxRazorpaySignature(razorpayOrderId, razorpayPaymentId)
        : parsed.data.razorpaySignature || "";

    if (!signature || !verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, signature)) {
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

    const paymentRecord = await prisma.payment.findFirst({
      where: { orderId: order.id, razorpayOrderId },
    });
    if (!paymentRecord) {
      res.status(400).json({ error: "Payment record does not match order" });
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
        data: {
          status: "paid",
          paymentStatus: "PAID",
          shippingStatus: "PACKED",
        },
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
  rateLimit("razorpay-webhook", 60, 60),
  async (req: Request, res: Response) => {
    const signature = String(req.headers["x-razorpay-signature"] || "");
    const rawBody =
      (req as Request & { rawBody?: string }).rawBody ||
      (typeof req.body === "string" ? req.body : undefined);

    if (!rawBody || !signature || !verifyWebhookSignature(rawBody, signature)) {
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
          data: {
            status: "paid",
            paymentStatus: "PAID",
            shippingStatus: "PACKED",
          },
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
