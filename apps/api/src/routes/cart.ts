import { Router, Response } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth";
import {
  calculateVariantPricing,
  getActiveMetalRateMap,
} from "../services/pricing";

export const cartRouter = Router();

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function buildCartPayload(
  userId: string,
  promoCode?: string,
  giftWrap = false
) {
  const { rateMap } = await getActiveMetalRateMap();
  const rows = await prisma.cartItem.findMany({
    where: { userId },
    include: {
      variant: {
        include: {
          product: { include: { category: true } },
        },
      },
    },
    orderBy: { addedAt: "asc" },
  });

  const items = rows.map((row) => {
    const v = row.variant;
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

    const mediaUrls = safeJsonParse<string[]>(v.mediaUrls, []);

    return {
      id: row.id,
      variantId: v.id,
      productId: p.id,
      slug: p.slug,
      name: p.name,
      sku: v.sku,
      size: v.size,
      purity: p.purity,
      metalType: p.metalType,
      hallmarkCertNo: p.hallmarkCertNo,
      grossWeightG: v.grossWeightG,
      stockQty: v.stockQty,
      quantity: row.quantity,
      imageUrl: mediaUrls[0] || "/images/adora-choker-1.jpg",
      unitSubtotal: pricing.subtotal,
      lineSubtotal: pricing.subtotal * row.quantity,
      pricing,
    };
  });

  const subtotal = items.reduce((sum, item) => sum + item.lineSubtotal, 0);
  const giftWrapAmount = giftWrap && items.length > 0 ? 150 : 0;

  let discountAmount = 0;
  let appliedPromo: string | null = null;
  let promoError: string | null = null;

  if (promoCode && promoCode.trim()) {
    const code = promoCode.trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code } });
    if (!coupon || !coupon.isActive) {
      promoError = "Invalid or expired promo code.";
    } else if (subtotal < coupon.minOrderAmount) {
      promoError = `Minimum order of ₹${coupon.minOrderAmount.toLocaleString("en-IN")} required for ${code}.`;
    } else {
      appliedPromo = coupon.code;
      if (coupon.discountType === "flat") {
        discountAmount = coupon.discountValue;
      } else if (coupon.discountType === "percent") {
        discountAmount = Math.round((subtotal * coupon.discountValue) / 100);
        if (coupon.maxDiscount) {
          discountAmount = Math.min(discountAmount, coupon.maxDiscount);
        }
      } else if (coupon.discountType === "making_waiver") {
        discountAmount = items.reduce(
          (sum, item) => sum + item.pricing.makingCharges * item.quantity,
          0
        );
      }
      discountAmount = Math.min(discountAmount, subtotal);
    }
  }

  // Statutory 3% GST per PRD §4.3
  const gstAmount = Math.round(subtotal * 0.03);
  const totalWeightGrams = Math.max(
    150,
    Math.round(
      items.reduce(
        (sum, item) => sum + Math.max(10, Number(item.grossWeightG || 20)) * item.quantity,
        0
      )
    )
  );
  const totalAmount = Math.max(
    0,
    subtotal + gstAmount + giftWrapAmount - discountAmount
  );

  return {
    items,
    summary: {
      itemCount: items.reduce((acc, i) => acc + i.quantity, 0),
      totalWeightGrams,
      subtotal,
      shippingAmount: 0,
      gstAmount,
      giftWrapAmount,
      discountAmount,
      appliedPromo,
      promoError,
      totalAmount,
      requiresPan: totalAmount >= 200000,
    },
  };
}

cartRouter.get(
  "/cart",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const promo = req.query.promo as string | undefined;
    const giftWrap = req.query.giftWrap !== "false";
    const payload = await buildCartPayload(req.user!.sub, promo, giftWrap);
    res.json(payload);
  }
);

cartRouter.post(
  "/cart/items",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      variantId: z.string().min(1),
      quantity: z.number().int().min(1).max(10).default(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid cart item payload" });
      return;
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: parsed.data.variantId },
    });
    if (!variant) {
      res.status(404).json({ error: "Product variant not found" });
      return;
    }

    const existing = await prisma.cartItem.findUnique({
      where: {
        userId_variantId: {
          userId: req.user!.sub,
          variantId: parsed.data.variantId,
        },
      },
    });

    const nextQty = (existing?.quantity || 0) + parsed.data.quantity;
    if (nextQty > variant.stockQty) {
      res.status(409).json({
        error: `Only ${variant.stockQty} piece(s) currently available in the Atelier.`,
      });
      return;
    }

    await prisma.cartItem.upsert({
      where: {
        userId_variantId: {
          userId: req.user!.sub,
          variantId: parsed.data.variantId,
        },
      },
      update: { quantity: nextQty },
      create: {
        userId: req.user!.sub,
        variantId: parsed.data.variantId,
        quantity: parsed.data.quantity,
      },
    });

    const payload = await buildCartPayload(req.user!.sub, undefined, true);
    res.status(201).json(payload);
  }
);

cartRouter.patch(
  "/cart/items/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      quantity: z.number().int().min(0).max(10),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid quantity" });
      return;
    }

    const item = await prisma.cartItem.findFirst({
      where: { id: String(req.params.id), userId: req.user!.sub },
      include: { variant: true },
    });

    if (!item) {
      res.status(404).json({ error: "Cart item not found" });
      return;
    }

    if (parsed.data.quantity === 0) {
      await prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      if (parsed.data.quantity > item.variant.stockQty) {
        res.status(409).json({
          error: `Only ${item.variant.stockQty} piece(s) available in stock.`,
        });
        return;
      }
      await prisma.cartItem.update({
        where: { id: item.id },
        data: { quantity: parsed.data.quantity },
      });
    }

    const promo = req.query.promo as string | undefined;
    const giftWrap = req.query.giftWrap !== "false";
    const payload = await buildCartPayload(req.user!.sub, promo, giftWrap);
    res.json(payload);
  }
);

cartRouter.delete(
  "/cart/items/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    await prisma.cartItem.deleteMany({
      where: { id: String(req.params.id), userId: req.user!.sub },
    });
    const promo = req.query.promo as string | undefined;
    const giftWrap = req.query.giftWrap !== "false";
    const payload = await buildCartPayload(req.user!.sub, promo, giftWrap);
    res.json(payload);
  }
);

cartRouter.post(
  "/cart/validate-promo",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const code = String(req.body?.code || "").trim();
    const giftWrap = req.body?.giftWrap !== false;
    const payload = await buildCartPayload(req.user!.sub, code, giftWrap);
    res.json(payload);
  }
);

cartRouter.get(
  "/wishlist",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const { rateMap } = await getActiveMetalRateMap();
    const entries = await prisma.wishlist.findMany({
      where: { userId: req.user!.sub },
      include: {
        product: {
          include: {
            category: true,
            variants: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const items = entries.map((entry) => {
      const p = entry.product;
      const v = p.variants[0];
      const pricing = v
        ? calculateVariantPricing(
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
          )
        : null;
      const media = v ? safeJsonParse<string[]>(v.mediaUrls, []) : [];
      return {
        id: entry.id,
        productId: p.id,
        slug: p.slug,
        name: p.name,
        purity: p.purity,
        metalType: p.metalType,
        categoryName: p.category.name,
        primaryImage: media[0] || "/images/adora-choker-1.jpg",
        displayPrice: pricing?.subtotal ?? 0,
        variantId: v?.id,
        createdAt: entry.createdAt,
      };
    });

    res.json({ items });
  }
);

cartRouter.post(
  "/wishlist",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({ productId: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid productId" });
      return;
    }

    const productExists = await prisma.product.findUnique({
      where: { id: parsed.data.productId },
      select: { id: true },
    });
    if (!productExists) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const existing = await prisma.wishlist.findUnique({
      where: {
        userId_productId: {
          userId: req.user!.sub,
          productId: parsed.data.productId,
        },
      },
    });

    if (!existing) {
      await prisma.wishlist.create({
        data: {
          userId: req.user!.sub,
          productId: parsed.data.productId,
        },
      });
    }

    res.status(201).json({ saved: true, productId: parsed.data.productId });
  }
);

cartRouter.delete(
  "/wishlist/:productId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    await prisma.wishlist.deleteMany({
      where: {
        userId: req.user!.sub,
        productId: String(req.params.productId),
      },
    });
    res.json({ removed: true });
  }
);
