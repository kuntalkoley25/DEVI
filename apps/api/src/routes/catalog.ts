import { Router, Request, Response } from "express";
import { prisma } from "../db";
import { cache } from "../services/cache";
import {
  calculateVariantPricing,
  getActiveMetalRateMap,
} from "../services/pricing";
import { getStoreSettings } from "../services/storeSettings";

export const catalogRouter = Router();

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

catalogRouter.get("/categories", async (_req: Request, res: Response) => {
  const cached = await cache.get("catalog:categories");
  if (cached) {
    res.json(cached);
    return;
  }

  const categories = await prisma.category.findMany({
    orderBy: { displayOrder: "asc" },
    include: {
      _count: { select: { products: true } },
    },
  });

  const payload = { categories };
  await cache.set("catalog:categories", payload, 300);
  res.json(payload);
});

catalogRouter.get("/store-settings", async (_req: Request, res: Response) => {
  const settings = await getStoreSettings();
  res.json({ settings });
});

catalogRouter.get(
  "/metal-rates/current",
  async (_req: Request, res: Response) => {
    const data = await getActiveMetalRateMap();
    res.json({
      rates: data.rates,
      rateMap: data.rateMap,
      updatedAt: data.rates[0]?.effectiveFrom ?? new Date().toISOString(),
    });
  }
);

function computePrimaryDisplayPrice(
  product: {
    metalType: string;
    purity: string;
    variants: Array<{
      grossWeightG: number;
      netWeightG: number;
      makingChargeType: string;
      makingChargeValue: number;
      stoneCharge: number;
    }>;
  },
  rateMap: Record<string, number>
): number {
  const primary = product.variants[0];
  if (!primary) return 0;
  return calculateVariantPricing(
    {
      metalType: product.metalType,
      purity: product.purity,
      grossWeightG: primary.grossWeightG,
      netWeightG: primary.netWeightG,
      makingChargeType: primary.makingChargeType,
      makingChargeValue: primary.makingChargeValue,
      stoneCharge: primary.stoneCharge,
    },
    rateMap
  ).subtotal;
}

async function getCatalogMaxPrice(
  rateMap: Record<string, number>
): Promise<number> {
  const cached = await cache.get<number>("catalog:max_price");
  if (typeof cached === "number" && Number.isFinite(cached)) {
    return cached;
  }

  const allProducts = await prisma.product.findMany({
    where: { isActive: true },
    select: {
      metalType: true,
      purity: true,
      variants: {
        select: {
          grossWeightG: true,
          netWeightG: true,
          makingChargeType: true,
          makingChargeValue: true,
          stoneCharge: true,
        },
      },
    },
  });

  const maxPrice = allProducts.reduce(
    (max, product) => Math.max(max, computePrimaryDisplayPrice(product, rateMap)),
    0
  );

  await cache.set("catalog:max_price", maxPrice, 300);
  return maxPrice;
}

catalogRouter.get("/products", async (req: Request, res: Response) => {
  const categorySlug = (req.query.category as string | undefined)?.trim();
  const metalType = (req.query.metal_type as string | undefined)?.trim();
  const purity = (req.query.purity as string | undefined)?.trim();
  const occasion = (req.query.occasion as string | undefined)?.trim();
  const gemstone = (req.query.gemstone as string | undefined)?.trim();
  const featured = req.query.featured === "true";
  const search = (req.query.search as string | undefined)?.trim().toLowerCase();
  const minPriceRaw = req.query.min_price;
  const maxPriceRaw = req.query.max_price;
  const hasMinPrice =
    minPriceRaw !== undefined && String(minPriceRaw).trim() !== "";
  const hasMaxPrice =
    maxPriceRaw !== undefined && String(maxPriceRaw).trim() !== "";
  const minPrice = hasMinPrice ? Number(minPriceRaw) : 0;
  const maxPrice = hasMaxPrice ? Number(maxPriceRaw) : 0;
  const minWeight = Number(req.query.min_weight || 0);
  const maxWeight = Number(req.query.max_weight || 0);
  const sort = (req.query.sort as string | undefined) || "featured";
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 24)));

  const { rateMap } = await getActiveMetalRateMap();

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(featured ? { isFeatured: true } : {}),
      ...(metalType ? { metalType } : {}),
      ...(purity ? { purity } : {}),
      ...(occasion ? { occasion } : {}),
      ...(gemstone ? { gemstoneType: { contains: gemstone } } : {}),
      ...(categorySlug && categorySlug !== "all"
        ? { category: { slug: categorySlug } }
        : {}),
    },
    include: {
      category: true,
      variants: true,
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
  });

  const allEnriched = products.map((product) => {
    const variants = product.variants.map((v) => {
      const pricing = calculateVariantPricing(
        {
          metalType: product.metalType,
          purity: product.purity,
          grossWeightG: v.grossWeightG,
          netWeightG: v.netWeightG,
          makingChargeType: v.makingChargeType,
          makingChargeValue: v.makingChargeValue,
          stoneCharge: v.stoneCharge,
        },
        rateMap
      );
      return {
        ...v,
        mediaUrls: safeJsonParse<string[]>(v.mediaUrls, []),
        pricing,
      };
    });

    const primaryVariant = variants[0];
    const displayPrice = primaryVariant?.pricing.subtotal ?? 0;

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      metalType: product.metalType,
      purity: product.purity,
      hallmarkCertNo: product.hallmarkCertNo,
      hallmarkCenter: product.hallmarkCenter,
      occasion: product.occasion,
      gemstoneType: product.gemstoneType,
      collectionTag: product.collectionTag,
      rating: product.rating,
      reviewCount: product.reviewCount,
      isFeatured: product.isFeatured,
      category: product.category,
      highlights: safeJsonParse<string[]>(product.highlightsJson, []),
      specs: safeJsonParse<Record<string, string>>(product.specsJson, {}),
      primaryImage: primaryVariant?.mediaUrls[0] || "/images/adora-choker-1.jpg",
      displayPrice,
      totalWithGst: primaryVariant?.pricing.totalWithGst ?? 0,
      grossWeightG: primaryVariant?.grossWeightG ?? 0,
      netWeightG: primaryVariant?.netWeightG ?? 0,
      inStock: variants.some((v) => v.stockQty > 0),
      variants,
    };
  });

  const isUnfilteredCatalog =
    !featured &&
    !metalType &&
    !purity &&
    !occasion &&
    !gemstone &&
    (!categorySlug || categorySlug === "all");

  let catalogMaxPrice: number;
  if (isUnfilteredCatalog) {
    catalogMaxPrice = allEnriched.reduce(
      (max, p) => Math.max(max, p.displayPrice),
      0
    );
    await cache.set("catalog:max_price", catalogMaxPrice, 300);
  } else {
    catalogMaxPrice = await getCatalogMaxPrice(rateMap);
  }

  const enriched = allEnriched.filter((p) => {
    if (search) {
      const hay = `${p.name} ${p.description} ${p.category.name} ${p.gemstoneType} ${p.purity} ${p.collectionTag}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    if (
      hasMinPrice &&
      Number.isFinite(minPrice) &&
      minPrice > 0 &&
      p.displayPrice < minPrice
    ) {
      return false;
    }
    if (
      hasMaxPrice &&
      Number.isFinite(maxPrice) &&
      maxPrice >= 0 &&
      p.displayPrice > maxPrice
    ) {
      return false;
    }
    if (minWeight > 0 && p.grossWeightG < minWeight) return false;
    if (maxWeight > 0 && p.grossWeightG > maxWeight) return false;
    return true;
  });

  if (sort === "price_asc") {
    enriched.sort((a, b) => a.displayPrice - b.displayPrice);
  } else if (sort === "price_desc") {
    enriched.sort((a, b) => b.displayPrice - a.displayPrice);
  } else if (sort === "rating") {
    enriched.sort((a, b) => b.rating - a.rating);
  }

  const total = enriched.length;
  const start = (page - 1) * limit;
  const items = enriched.slice(start, start + limit);

  res.json({
    items,
    priceRange: {
      min: 0,
      max: catalogMaxPrice,
    },
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

catalogRouter.get("/products/:slug", async (req: Request, res: Response) => {
  const slug = String(req.params.slug);
  const { rateMap } = await getActiveMetalRateMap();

  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      category: true,
      variants: true,
    },
  });

  if (!product) {
    res.status(404).json({ error: "Jewelry creation not found" });
    return;
  }

  const variants = product.variants.map((v) => ({
    ...v,
    mediaUrls: safeJsonParse<string[]>(v.mediaUrls, []),
    pricing: calculateVariantPricing(
      {
        metalType: product.metalType,
        purity: product.purity,
        grossWeightG: v.grossWeightG,
        netWeightG: v.netWeightG,
        makingChargeType: v.makingChargeType,
        makingChargeValue: v.makingChargeValue,
        stoneCharge: v.stoneCharge,
      },
      rateMap
    ),
  }));

  // Related products ("Complete the Bridal Look")
  const relatedRaw = await prisma.product.findMany({
    where: { isActive: true, id: { not: product.id } },
    take: 4,
    include: { category: true, variants: true },
    orderBy: { isFeatured: "desc" },
  });

  const related = relatedRaw.map((rp) => {
    const v = rp.variants[0];
    const pricing = v
      ? calculateVariantPricing(
          {
            metalType: rp.metalType,
            purity: rp.purity,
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
      id: rp.id,
      name: rp.name,
      slug: rp.slug,
      purity: rp.purity,
      primaryImage: media[0] || "/images/aura-earrings.jpg",
      displayPrice: pricing?.subtotal ?? 0,
      variantId: v?.id,
    };
  });

  res.json({
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    metalType: product.metalType,
    purity: product.purity,
    hallmarkCertNo: product.hallmarkCertNo,
    hallmarkCenter: product.hallmarkCenter,
    occasion: product.occasion,
    gemstoneType: product.gemstoneType,
    collectionTag: product.collectionTag,
    rating: product.rating,
    reviewCount: product.reviewCount,
    category: product.category,
    highlights: safeJsonParse<string[]>(product.highlightsJson, []),
    specs: safeJsonParse<Record<string, string>>(product.specsJson, {}),
    variants,
    related,
  });
});
