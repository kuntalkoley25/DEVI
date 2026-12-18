import { Router, Response } from "express";
import bcrypt from "bcryptjs";
import fs from "fs/promises";
import path from "path";
import { z } from "zod";
import { prisma } from "../db";
import {
  AuthenticatedRequest,
  requireAdmin,
  requireAuth,
} from "../middleware/auth";
import { rateLimit } from "../middleware/rateLimit";
import { config } from "../config";
import {
  calculateVariantPricing,
  getActiveMetalRateMap,
  invalidateMetalRateCache,
} from "../services/pricing";
import { bookShiprocketShipment } from "../services/integrations";
import { cache } from "../services/cache";
import {
  getShippingProvider,
  SHIPPING_STATUSES,
  shippingConfig,
  syncOrderTracking,
  buildLegacyCheckpoints,
  DEFAULT_JEWELRY_DIMENSIONS,
  DEFAULT_JEWELRY_WEIGHT_GRAMS,
} from "../services/shipping";
import {
  getStoreSettings,
  updateStoreSettings,
} from "../services/storeSettings";
import { generateOrdersDispatchPdf } from "../services/dispatchPdf";
import { sendEmail } from "../services/email/mailer";

const DOWNLOADED_ORDERS_KEY = "admin:downloaded_orders";

async function getDownloadedOrdersMap(): Promise<Record<string, string>> {
  const row = await prisma.storeSetting.findUnique({
    where: { key: DOWNLOADED_ORDERS_KEY },
  });
  if (!row?.valueJson) return {};
  try {
    const parsed = JSON.parse(row.valueJson) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function markOrdersDownloaded(
  orderIds: string[]
): Promise<Record<string, string>> {
  const current = await getDownloadedOrdersMap();
  const nowIso = new Date().toISOString();
  let changed = false;
  for (const id of orderIds) {
    if (id && !current[id]) {
      current[id] = nowIso;
      changed = true;
    }
  }
  if (changed) {
    await prisma.storeSetting.upsert({
      where: { key: DOWNLOADED_ORDERS_KEY },
      update: { valueJson: JSON.stringify(current) },
      create: { key: DOWNLOADED_ORDERS_KEY, valueJson: JSON.stringify(current) },
    });
  }
  return current;
}

function parseShippingAddressSafe(raw: string): {
  fullName?: string;
  phone?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
} {
  try {
    return JSON.parse(raw) as {
      fullName?: string;
      phone?: string;
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      pincode?: string;
    };
  } catch {
    return {};
  }
}

function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith("/images/") ||
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  );
}

function hasValidImageMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  if (ext === "png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (ext === "jpg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === "webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export const adminRouter = Router();

adminRouter.use("/admin", rateLimit("admin", 120, 60), requireAuth, requireAdmin);

adminRouter.patch(
  "/admin/profile",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      tier: z.string().trim().min(2).max(60).optional(),
      email: z.string().trim().email().optional(),
      avatarUrl: z
        .string()
        .trim()
        .min(1)
        .refine(isSafeMediaUrl, "Invalid avatar URL")
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid profile payload" });
      return;
    }

    try {
      const existing = await prisma.user.findUnique({
        where: { id: req.user!.sub },
      });
      if (!existing) {
        res.status(401).json({
          error: "Admin session expired. Please sign out and sign in again.",
        });
        return;
      }

      const updated = await prisma.user.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.name ? { name: parsed.data.name } : {}),
          ...(parsed.data.tier ? { tier: parsed.data.tier } : {}),
          ...(parsed.data.email ? { email: parsed.data.email.toLowerCase() } : {}),
          ...(parsed.data.avatarUrl ? { avatarUrl: parsed.data.avatarUrl } : {}),
        },
      });

      res.json({
        user: {
          id: updated.id,
          name: updated.name,
          email: updated.email,
          phone: updated.phone,
          tier: updated.tier,
          avatarUrl: updated.avatarUrl,
        },
      });
    } catch (err) {
      const message =
        !config.isProduction && err instanceof Error
          ? err.message
          : "Failed to update admin profile";
      res.status(400).json({ error: message });
    }
  }
);

adminRouter.get(
  "/admin/overview",
  async (_req: AuthenticatedRequest, res: Response) => {
    const [orders, variants, appointments, customersCount, ratesData] =
      await Promise.all([
        prisma.order.findMany({
          include: {
            user: true,
            items: {
              include: { variant: { include: { product: { include: { category: true } } } } },
            },
            shipments: true,
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.productVariant.findMany({
          include: { product: true },
        }),
        prisma.bespokeAppointment.findMany({
          orderBy: { createdAt: "desc" },
        }),
        prisma.user.count({ where: { role: "customer" } }),
        getActiveMetalRateMap(),
      ]);

    const paidOrders = orders.filter((o) => o.status !== "cancelled");
    const dbRevenue = paidOrders.reduce((acc, o) => acc + o.totalAmount, 0);
    const totalSalesMtd = Math.max(185000, dbRevenue);
    const activeOrdersCount = orders.filter((o) =>
      ["pending", "paid", "shipped"].includes(o.status)
    ).length;
    const avgOrderValue =
      paidOrders.length > 0
        ? Math.round(dbRevenue / paidOrders.length)
        : 2450;

    const recentOrders = orders.slice(0, 6).map((o) => {
      const ship = o.shipments[0];
      let statusLabel = "Processing";
      if (o.status === "shipped") {
        statusLabel = ship?.courierName
          ? `Shipped (${ship.courierName.split(" ")[0]})`
          : "Shipped";
      } else if (o.status === "delivered") {
        statusLabel = "Delivered";
      } else if (o.status === "pending") {
        statusLabel = "Pre-order";
      } else if (o.status === "paid") {
        statusLabel = "Processing";
      } else if (o.status === "cancelled") {
        statusLabel = "Cancelled";
      }
      return {
        id: o.id,
        orderNumber: o.orderNumber,
        clientName: o.user.name,
        amount: o.totalAmount,
        status: o.status,
        statusLabel,
        awbCode: ship?.awbCode ?? null,
        createdAt: o.createdAt,
      };
    });

    const lowStockAlerts = variants
      .filter((v) => v.stockQty <= v.lowStockThreshold)
      .map((v) => ({
        variantId: v.id,
        sku: v.sku,
        name: `${v.product.name} (${v.size})`,
        stockQty: v.stockQty,
      }));

    res.json({
      kpis: {
        totalSalesMtd,
        growthPct: 14.2,
        activeOrdersCount: Math.max(64, activeOrdersCount),
        pendingCount: Math.max(
          42,
          orders.filter((o) => o.status === "pending").length
        ),
        processingCount: Math.max(
          22,
          orders.filter((o) => o.status === "paid" || o.status === "shipped")
            .length
        ),
        averageOrderValue: avgOrderValue,
        liveVisitors: 142,
        inCheckoutVisitors: 28,
        totalCustomers: customersCount,
      },
      revenueTrend: [
        { label: "Jan", sales: 72000, festive: 48000 },
        { label: "Feb", sales: 86000, festive: 58000 },
        { label: "Mar", sales: 94000, festive: 64000 },
        { label: "Apr", sales: 82000, festive: 55000 },
        { label: "May", sales: 112000, festive: 81000 },
        { label: "Jun", sales: 104000, festive: 74000 },
        { label: "Jul", sales: 98000, festive: 69000 },
        { label: "Aug", sales: 126000, festive: 92000 },
        { label: "Sept", sales: 154000, festive: 114000 },
        { label: "Oct", sales: 142000, festive: 105000 },
        { label: "Nov", sales: 158000, festive: 118000 },
        { label: "Dec 12", sales: 172000, festive: 132000 },
        { label: "Dec 13", sales: totalSalesMtd, festive: 142000 },
      ],
      salesByCategory: [
        { name: "Bridal Sets", percentage: 42, color: "#B8934A" },
        { name: "Earrings", percentage: 24, color: "#A38248" },
        { name: "Bangles", percentage: 18, color: "#CBB486" },
        { name: "Rings", percentage: 11, color: "#BFB49F" },
        { name: "Others", percentage: 5, color: "#DFD7C8" },
      ],
      recentOrders,
      alerts: {
        topSeller: {
          name: "Adora Kundan Choker Set",
          soldCount: 18,
        },
        lowStock: lowStockAlerts,
        bridalAppointmentsToday: Math.max(3, appointments.length),
      },
      metalRates: ratesData.rates,
    });
  }
);

adminRouter.post(
  "/admin/metal-rates",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      rates: z
        .array(
          z.object({
            metalType: z.string().min(1).max(40),
            purity: z.string().min(1).max(40),
            ratePerGram: z.number().positive(),
          })
        )
        .min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid craft rate payload" });
      return;
    }

    const created = await prisma.$transaction(
      parsed.data.rates.map((r) =>
        prisma.metalRate.create({
          data: {
            metalType: r.metalType.trim(),
            purity: r.purity.trim(),
            ratePerGram: r.ratePerGram,
            updatedBy: req.user!.sub,
          },
        })
      )
    );

    await invalidateMetalRateCache();
    const fresh = await getActiveMetalRateMap();

    res.json({
      updatedCount: created.length,
      rates: fresh.rates,
      rateMap: fresh.rateMap,
    });
  }
);

adminRouter.delete(
  "/admin/metal-rates",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      metalType: z.string().min(1),
      purity: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid rate identifier" });
      return;
    }
    await prisma.metalRate.deleteMany({
      where: {
        metalType: parsed.data.metalType,
        purity: parsed.data.purity,
      },
    });
    await invalidateMetalRateCache();
    const fresh = await getActiveMetalRateMap();
    res.json({ rates: fresh.rates, rateMap: fresh.rateMap });
  }
);

// Store Settings (CMS for Brand, Header, Hero, Banners, Trust Strip, Footer, Ateliers, Commerce)
adminRouter.get(
  "/admin/store-settings",
  async (_req: AuthenticatedRequest, res: Response) => {
    const settings = await getStoreSettings();
    res.json({ settings });
  }
);

adminRouter.put(
  "/admin/store-settings",
  async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const payload = (body?.settings ?? body) as Record<string, unknown>;
    if (!payload || typeof payload !== "object") {
      res.status(400).json({ error: "Invalid store settings payload" });
      return;
    }
    const settings = await updateStoreSettings(payload);
    res.json({ settings });
  }
);

// Image Upload (stores uploaded image into public/images and returns URL)
adminRouter.post(
  "/admin/upload-image",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      filename: z.string().min(1),
      dataUrl: z.string().min(20),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid image upload payload" });
      return;
    }
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(
      parsed.data.dataUrl.trim()
    );
    if (!match) {
      res.status(400).json({ error: "Only PNG, JPG, and WebP images are supported." });
      return;
    }
    const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
    const fileBuf = Buffer.from(match[2], "base64");
    if (fileBuf.length === 0 || fileBuf.length > 5 * 1024 * 1024) {
      res.status(413).json({ error: "Uploaded image must be under 5 MB." });
      return;
    }
    if (!hasValidImageMagicBytes(fileBuf, ext)) {
      res.status(400).json({ error: "Invalid image file contents." });
      return;
    }
    const baseName = parsed.data.filename
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "upload";
    const safeName = `${baseName}-${Date.now()}.${ext}`;
    if (process.env.CLOUDFLARE_WORKER === "1") {
      // Workers isolate filesystem is transient per request; store inline data URL in D1
      res.status(201).json({ url: parsed.data.dataUrl.trim() });
      return;
    }
    try {
      const imagesDir = path.resolve(__dirname, "../../public/images");
      await fs.mkdir(imagesDir, { recursive: true });
      await fs.writeFile(path.join(imagesDir, safeName), fileBuf);
      res.status(201).json({ url: `/images/${safeName}` });
    } catch {
      // Serverless / read-only filesystem fallback: return inline base64 data URL
      res.status(201).json({ url: parsed.data.dataUrl.trim() });
    }
  }
);

// Categories CRUD
adminRouter.get(
  "/admin/categories",
  async (_req: AuthenticatedRequest, res: Response) => {
    const categories = await prisma.category.findMany({
      orderBy: { displayOrder: "asc" },
      include: { _count: { select: { products: true } } },
    });
    res.json({ categories });
  }
);

adminRouter.post(
  "/admin/categories",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      name: z.string().min(2),
      slug: z.string().min(2),
      imageUrl: z.string().optional(),
      displayOrder: z.number().int().default(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid category" });
      return;
    }
    const category = await prisma.category.create({
      data: {
        name: parsed.data.name.trim(),
        slug: parsed.data.slug.trim().toLowerCase().replace(/\s+/g, "-"),
        imageUrl: parsed.data.imageUrl?.trim() || "/images/adora-choker-1.jpg",
        displayOrder: parsed.data.displayOrder,
      },
    });
    await cache.delByPrefix("catalog:");
    res.status(201).json({ category });
  }
);

adminRouter.patch(
  "/admin/categories/:id",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      name: z.string().min(2).optional(),
      slug: z.string().min(2).optional(),
      imageUrl: z.string().optional(),
      displayOrder: z.number().int().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid category update" });
      return;
    }
    const category = await prisma.category.update({
      where: { id: String(req.params.id) },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name.trim() } : {}),
        ...(parsed.data.slug !== undefined
          ? { slug: parsed.data.slug.trim().toLowerCase().replace(/\s+/g, "-") }
          : {}),
        ...(parsed.data.imageUrl !== undefined ? { imageUrl: parsed.data.imageUrl.trim() } : {}),
        ...(parsed.data.displayOrder !== undefined ? { displayOrder: parsed.data.displayOrder } : {}),
      },
    });
    await cache.delByPrefix("catalog:");
    res.json({ category });
  }
);

adminRouter.delete(
  "/admin/categories/:id",
  async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id);
    const count = await prisma.product.count({ where: { categoryId: id } });
    if (count > 0) {
      res.status(409).json({
        error: `Cannot delete category with ${count} active product(s). Reassign or delete those products first.`,
      });
      return;
    }
    await prisma.category.delete({ where: { id } });
    await cache.delByPrefix("catalog:");
    res.json({ deleted: true });
  }
);

adminRouter.get(
  "/admin/products",
  async (_req: AuthenticatedRequest, res: Response) => {
    const { rateMap } = await getActiveMetalRateMap();
    const products = await prisma.product.findMany({
      include: { category: true, variants: true },
      orderBy: { createdAt: "desc" },
    });

    const items = products.map((p) => ({
      ...p,
      highlights: (() => {
        try {
          return JSON.parse(p.highlightsJson || "[]") as string[];
        } catch {
          return [];
        }
      })(),
      specs: (() => {
        try {
          return JSON.parse(p.specsJson || "{}") as Record<string, string>;
        } catch {
          return {};
        }
      })(),
      variants: p.variants.map((v) => ({
        ...v,
        mediaUrls: JSON.parse(v.mediaUrls || "[]"),
        pricing: calculateVariantPricing(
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
        ),
      })),
    }));

    res.json({ products: items });
  }
);

adminRouter.post(
  "/admin/products",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      categoryId: z.string().min(1),
      name: z.string().min(2),
      slug: z.string().min(2),
      description: z.string().min(5),
      metalType: z.string().min(1),
      purity: z.string().min(1),
      hallmarkCertNo: z.string().min(2).default("QC-DEVI-001"),
      hallmarkCenter: z
        .string()
        .default("DEVI Quality Studio • Anti-Tarnish & Nickel-Free"),
      occasion: z.string().default("Bridal"),
      gemstoneType: z.string().default("Faux Kundan"),
      collectionTag: z.string().default("THE BRIDAL COLLECTION"),
      isFeatured: z.boolean().default(false),
      isActive: z.boolean().default(true),
      highlights: z.array(z.string()).default([]),
      specs: z.record(z.string(), z.string()).default({}),
      variant: z.object({
        sku: z.string().min(2),
        size: z.string().default("Standard"),
        grossWeightG: z.number().positive(),
        netWeightG: z.number().positive(),
        makingChargeType: z.enum(["flat", "percent"]),
        makingChargeValue: z.number().nonnegative(),
        stoneCharge: z.number().nonnegative().default(0),
        stockQty: z.number().int().nonnegative(),
        lowStockThreshold: z.number().int().nonnegative().default(2),
        mediaUrls: z.array(z.string()).min(1).default(["/images/adora-choker-1.jpg"]),
      }),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid product" });
      return;
    }

    const d = parsed.data;
    const created = await prisma.product.create({
      data: {
        categoryId: d.categoryId,
        name: d.name.trim(),
        slug: d.slug.trim().toLowerCase().replace(/\s+/g, "-"),
        description: d.description.trim(),
        metalType: d.metalType,
        purity: d.purity,
        hallmarkCertNo: d.hallmarkCertNo,
        hallmarkCenter: d.hallmarkCenter,
        occasion: d.occasion,
        gemstoneType: d.gemstoneType,
        collectionTag: d.collectionTag,
        isFeatured: d.isFeatured,
        isActive: d.isActive,
        highlightsJson: JSON.stringify(d.highlights),
        specsJson: JSON.stringify(d.specs),
        variants: {
          create: {
            sku: d.variant.sku.trim(),
            size: d.variant.size,
            grossWeightG: d.variant.grossWeightG,
            netWeightG: d.variant.netWeightG,
            makingChargeType: d.variant.makingChargeType,
            makingChargeValue: d.variant.makingChargeValue,
            stoneCharge: d.variant.stoneCharge,
            stockQty: d.variant.stockQty,
            lowStockThreshold: d.variant.lowStockThreshold,
            mediaUrls: JSON.stringify(d.variant.mediaUrls),
          },
        },
      },
      include: { variants: true, category: true },
    });

    await cache.delByPrefix("catalog:");
    res.status(201).json({ product: created });
  }
);

adminRouter.patch(
  "/admin/products/:id",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      categoryId: z.string().min(1).optional(),
      name: z.string().min(2).optional(),
      slug: z.string().min(2).optional(),
      description: z.string().min(5).optional(),
      metalType: z.string().min(1).optional(),
      purity: z.string().min(1).optional(),
      hallmarkCertNo: z.string().min(2).optional(),
      hallmarkCenter: z.string().optional(),
      occasion: z.string().optional(),
      gemstoneType: z.string().optional(),
      collectionTag: z.string().optional(),
      isFeatured: z.boolean().optional(),
      isActive: z.boolean().optional(),
      highlights: z.array(z.string()).optional(),
      specs: z.record(z.string(), z.string()).optional(),
      variant: z
        .object({
          id: z.string().optional(),
          sku: z.string().min(2).optional(),
          size: z.string().optional(),
          grossWeightG: z.number().positive().optional(),
          netWeightG: z.number().positive().optional(),
          makingChargeType: z.enum(["flat", "percent"]).optional(),
          makingChargeValue: z.number().nonnegative().optional(),
          stoneCharge: z.number().nonnegative().optional(),
          stockQty: z.number().int().nonnegative().optional(),
          lowStockThreshold: z.number().int().nonnegative().optional(),
          mediaUrls: z.array(z.string()).min(1).optional(),
        })
        .optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid product update" });
      return;
    }

    const d = parsed.data;
    const productId = String(req.params.id);

    const updated = await prisma.product.update({
      where: { id: productId },
      data: {
        ...(d.categoryId !== undefined ? { categoryId: d.categoryId } : {}),
        ...(d.name !== undefined ? { name: d.name.trim() } : {}),
        ...(d.slug !== undefined ? { slug: d.slug.trim().toLowerCase().replace(/\s+/g, "-") } : {}),
        ...(d.description !== undefined ? { description: d.description.trim() } : {}),
        ...(d.metalType !== undefined ? { metalType: d.metalType } : {}),
        ...(d.purity !== undefined ? { purity: d.purity } : {}),
        ...(d.hallmarkCertNo !== undefined ? { hallmarkCertNo: d.hallmarkCertNo } : {}),
        ...(d.hallmarkCenter !== undefined ? { hallmarkCenter: d.hallmarkCenter } : {}),
        ...(d.occasion !== undefined ? { occasion: d.occasion } : {}),
        ...(d.gemstoneType !== undefined ? { gemstoneType: d.gemstoneType } : {}),
        ...(d.collectionTag !== undefined ? { collectionTag: d.collectionTag } : {}),
        ...(d.isFeatured !== undefined ? { isFeatured: d.isFeatured } : {}),
        ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
        ...(d.highlights !== undefined ? { highlightsJson: JSON.stringify(d.highlights) } : {}),
        ...(d.specs !== undefined ? { specsJson: JSON.stringify(d.specs) } : {}),
      },
      include: { variants: true, category: true },
    });

    if (d.variant) {
      const targetVariantId = d.variant.id || updated.variants[0]?.id;
      if (targetVariantId) {
        await prisma.productVariant.update({
          where: { id: targetVariantId },
          data: {
            ...(d.variant.sku !== undefined ? { sku: d.variant.sku.trim() } : {}),
            ...(d.variant.size !== undefined ? { size: d.variant.size } : {}),
            ...(d.variant.grossWeightG !== undefined ? { grossWeightG: d.variant.grossWeightG } : {}),
            ...(d.variant.netWeightG !== undefined ? { netWeightG: d.variant.netWeightG } : {}),
            ...(d.variant.makingChargeType !== undefined ? { makingChargeType: d.variant.makingChargeType } : {}),
            ...(d.variant.makingChargeValue !== undefined ? { makingChargeValue: d.variant.makingChargeValue } : {}),
            ...(d.variant.stoneCharge !== undefined ? { stoneCharge: d.variant.stoneCharge } : {}),
            ...(d.variant.stockQty !== undefined ? { stockQty: d.variant.stockQty } : {}),
            ...(d.variant.lowStockThreshold !== undefined ? { lowStockThreshold: d.variant.lowStockThreshold } : {}),
            ...(d.variant.mediaUrls !== undefined ? { mediaUrls: JSON.stringify(d.variant.mediaUrls) } : {}),
          },
        });
      }
    }

    await cache.delByPrefix("catalog:");
    const refreshed = await prisma.product.findUnique({
      where: { id: productId },
      include: { variants: true, category: true },
    });
    res.json({ product: refreshed });
  }
);

adminRouter.delete(
  "/admin/products/:id",
  async (req: AuthenticatedRequest, res: Response) => {
    const productId = String(req.params.id);
    const orderedCount = await prisma.orderItem.count({
      where: { variant: { productId } },
    });
    if (orderedCount > 0) {
      await prisma.product.update({
        where: { id: productId },
        data: { isActive: false },
      });
      await cache.delByPrefix("catalog:");
      res.json({ archived: true, deleted: false });
      return;
    }
    await prisma.product.delete({ where: { id: productId } });
    await cache.delByPrefix("catalog:");
    res.json({ deleted: true, archived: false });
  }
);

adminRouter.patch(
  "/admin/variants/:id/stock",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      stockQty: z.number().int().min(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid stock quantity" });
      return;
    }

    const updated = await prisma.productVariant.update({
      where: { id: String(req.params.id) },
      data: { stockQty: parsed.data.stockQty },
    });

    res.json({ variant: updated });
  }
);

adminRouter.get(
  "/admin/orders",
  async (_req: AuthenticatedRequest, res: Response) => {
    const [orders, downloadedMap] = await Promise.all([
      prisma.order.findMany({
        include: {
          user: true,
          items: { include: { variant: { include: { product: true } } } },
          shipments: true,
          payments: true,
          trackingEvents: { orderBy: { eventTime: "asc" } },
          returnRequests: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      getDownloadedOrdersMap(),
    ]);

    res.json({
      orders: orders.map((o) => ({
        ...o,
        downloadedAt: downloadedMap[o.id] ?? null,
        parsedShippingAddress: parseShippingAddressSafe(o.shippingAddress),
      })),
    });
  }
);

adminRouter.post(
  "/admin/orders/mark-downloaded",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      orderIds: z.array(z.string().min(1)).min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Provide at least one orderId" });
      return;
    }

    const downloadedMap = await markOrdersDownloaded(parsed.data.orderIds);
    res.json({ downloadedMap });
  }
);

adminRouter.post(
  "/admin/orders/dispatch-pdf",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      orderIds: z.array(z.string().min(1)).optional(),
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
      dateLabel: z.string().optional(),
      markDownloaded: z.boolean().optional().default(true),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid export request" });
      return;
    }

    const { orderIds, dateFrom, dateTo, markDownloaded } = parsed.data;

    const where: Record<string, unknown> = {};
    if (orderIds && orderIds.length > 0) {
      where.id = { in: orderIds };
    }
    if (dateFrom || dateTo) {
      const createdAt: Record<string, Date> = {};
      if (dateFrom) createdAt.gte = new Date(`${dateFrom}T00:00:00.000Z`);
      if (dateTo) createdAt.lte = new Date(`${dateTo}T23:59:59.999Z`);
      where.createdAt = createdAt;
    }

    const [orders, storeSettings] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          user: true,
          items: { include: { variant: { include: { product: true } } } },
          shipments: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      getStoreSettings(),
    ]);

    if (orders.length === 0) {
      res.status(404).json({ error: "No matching orders found to export." });
      return;
    }

    if (markDownloaded) {
      await markOrdersDownloaded(orders.map((o) => o.id));
    }

    const entries = orders.map((o) => {
      const addr = parseShippingAddressSafe(o.shippingAddress);
      const ship = o.shipments[0];
      const addressLine1 = addr.line1 || "Address unavailable";
      const landmark = addr.line2 || "";
      const cityStatePin = [
        [addr.city, addr.state].filter(Boolean).join(", "),
        addr.pincode ? `PIN: ${addr.pincode}` : "",
      ]
        .filter(Boolean)
        .join(" — ");
      const fullAddress = [
        addressLine1,
        landmark ? `Landmark: ${landmark}` : "",
        cityStatePin,
      ]
        .filter(Boolean)
        .join(", ");

      return {
        orderNumber: o.orderNumber,
        createdAt: o.createdAt,
        status: o.status,
        totalAmount: o.totalAmount,
        awbCode: ship?.awbCode ?? null,
        courierName: ship?.courierName ?? null,
        customerName: addr.fullName || o.user.name,
        contactNumber: addr.phone || o.user.phone,
        addressLine1,
        landmark,
        cityStatePin: cityStatePin || "India",
        fullAddress,
        items: o.items.map((it) => ({
          name: it.variant.product.name,
          sku: it.variant.sku,
          size: it.variant.size,
          quantity: it.quantity,
        })),
      };
    });

    const pdf = await generateOrdersDispatchPdf(entries, {
      ...storeSettings.seller,
      hsnCode: storeSettings.commerce.hsnCode || "7117",
    });
    const filenameDate = dateFrom || new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="DEVI-Shipping-Labels-${filenameDate}.pdf"`
    );
    res.send(pdf);
  }
);

adminRouter.post(
  "/admin/orders/:id/ship",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      weightGrams: z.number().positive().max(25000).optional(),
      dimensions: z
        .object({
          lengthCm: z.number().positive().max(100),
          breadthCm: z.number().positive().max(100),
          heightCm: z.number().positive().max(100),
        })
        .optional(),
      force: z.boolean().optional().default(false),
    });

    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid parcel dimensions or weight." });
      return;
    }

    const order = await prisma.order.findUnique({
      where: { id: String(req.params.id) },
      include: {
        user: true,
        items: { include: { variant: { include: { product: true } } } },
        shipments: true,
      },
    });
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    if (order.status === "cancelled" || order.shippingStatus === "CANCELLED") {
      res.status(400).json({ error: "Cannot generate AWB for a cancelled order." });
      return;
    }

    const isEligibleState =
      order.shippingStatus === "PACKED" ||
      order.shippingStatus === "CONFIRMED" ||
      (order.status === "paid" &&
        (!order.awbNumber || parsed.data.force) &&
        ["PENDING", "PACKED", "CONFIRMED"].includes(order.shippingStatus)) ||
      (order.paymentMethod === "COD" &&
        ["PENDING", "PACKED", "CONFIRMED"].includes(order.shippingStatus));

    if (!isEligibleState && !parsed.data.force) {
      res.status(400).json({
        error: `Order must be in PACKED or CONFIRMED state (current: ${order.shippingStatus}, order status: ${order.status}).`,
      });
      return;
    }

    const addr = parseShippingAddressSafe(order.shippingAddress);
    const totalItemWeight = order.items.reduce(
      (sum, it) => sum + Math.max(10, Number(it.variant.grossWeightG || 20)) * it.quantity,
      0
    );
    const weightGrams = Math.round(
      parsed.data.weightGrams || Math.max(DEFAULT_JEWELRY_WEIGHT_GRAMS, totalItemWeight)
    );
    const dimensions = parsed.data.dimensions || DEFAULT_JEWELRY_DIMENSIONS;

    const provider = getShippingProvider();
    const created = await provider.createShipmentAndAWB({
      orderId: order.id,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      paymentMethod: order.paymentMethod === "COD" ? "COD" : "PREPAID",
      subtotal: order.subtotal,
      totalAmount: order.totalAmount,
      pickupPincode: shippingConfig.warehousePincode,
      customerName: addr.fullName || order.user.name,
      customerPhone: addr.phone || order.user.phone,
      customerEmail: order.user.email,
      deliveryAddress: {
        line1: addr.line1 || "Address unavailable",
        line2: addr.line2 || "",
        city: addr.city || "Kolkata",
        state: addr.state || "West Bengal",
        pincode: addr.pincode || shippingConfig.warehousePincode,
      },
      weightGrams,
      dimensions,
      items: order.items.map((it) => ({
        name: `${it.variant.product.name} (${it.variant.size})`,
        sku: it.variant.sku,
        quantity: it.quantity,
        unitPrice: it.lineTotal / Math.max(1, it.quantity),
        weightGrams: Number(it.variant.grossWeightG || 20),
      })),
    });

    const labelRes = await provider.generateShippingLabel(created.shipmentId);
    const etaFormatted = created.estimatedDeliveryDate.toLocaleDateString("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const checkpoints = buildLegacyCheckpoints("AWB_GENERATED", addr.city || undefined);
    const now = new Date();

    const shipment = order.shipments[0]
      ? await prisma.shipment.update({
          where: { id: order.shipments[0].id },
          data: {
            shiprocketOrderId: created.shipmentId,
            awbCode: created.awbNumber,
            courierName: created.courierName,
            trackingUrl: created.trackingUrl || `/track-order?query=${created.awbNumber}`,
            status: "AWB_GENERATED",
            statusDetail: `AWB ${created.awbNumber} assigned via ${created.courierName}. Ready for pickup.`,
            estimatedDelivery: etaFormatted,
            checkpointsJson: JSON.stringify(checkpoints),
          },
        })
      : await prisma.shipment.create({
          data: {
            orderId: order.id,
            shiprocketOrderId: created.shipmentId,
            awbCode: created.awbNumber,
            courierName: created.courierName,
            trackingUrl: created.trackingUrl || `/track-order?query=${created.awbNumber}`,
            status: "AWB_GENERATED",
            statusDetail: `AWB ${created.awbNumber} assigned via ${created.courierName}. Ready for pickup.`,
            estimatedDelivery: etaFormatted,
            checkpointsJson: JSON.stringify(checkpoints),
          },
        });

    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "shipped",
        awbNumber: created.awbNumber,
        shipmentId: created.shipmentId,
        courierName: created.courierName,
        shippingStatus: "AWB_GENERATED",
        labelUrl: labelRes.labelUrl,
        estimatedDeliveryDate: created.estimatedDeliveryDate,
        lastSyncedAt: now,
      },
    });

    await prisma.shipmentTrackingEvent.create({
      data: {
        orderId: order.id,
        awbNumber: created.awbNumber,
        status: "AWB_GENERATED",
        location: `KK Jewellery Enterprise Vault (${shippingConfig.warehousePincode})`,
        remarks: `AWB ${created.awbNumber} generated (${weightGrams}g, ${dimensions.lengthCm}×${dimensions.breadthCm}×${dimensions.heightCm} cm).`,
        eventTime: now,
        rawPayload: JSON.stringify(created.rawResponse || {}),
      },
    });

    res.json({
      orderId: order.id,
      awbNumber: created.awbNumber,
      shipmentId: created.shipmentId,
      courierName: created.courierName,
      labelUrl: labelRes.labelUrl,
      shippingStatus: updatedOrder.shippingStatus,
      estimatedDeliveryDate: updatedOrder.estimatedDeliveryDate,
      shipment,
    });
  }
);

adminRouter.post(
  "/admin/orders/:id/sync-tracking",
  async (req: AuthenticatedRequest, res: Response) => {
    const orderId = String(req.params.id);
    try {
      const synced = await syncOrderTracking(orderId, { force: true });
      if (!synced) {
        res.status(404).json({ error: "Order not found" });
        return;
      }
      if (!synced.order.awbNumber) {
        res.status(400).json({ error: "Generate AWB before syncing tracking." });
        return;
      }
      res.json({
        orderId: synced.order.id,
        awbNumber: synced.order.awbNumber,
        shippingStatus: synced.order.shippingStatus,
        rtoFlagged: synced.rtoFlagged,
        lastSyncedAt: synced.order.lastSyncedAt,
        events: synced.events,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Failed to sync tracking.",
      });
    }
  }
);

adminRouter.post(
  "/admin/shipments/schedule-pickup",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      orderIds: z.array(z.string().min(1)).min(1),
      pickupDate: z.string().min(4),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Select at least one order and a valid pickup date." });
      return;
    }

    const pickupDt = new Date(parsed.data.pickupDate);
    if (Number.isNaN(pickupDt.getTime())) {
      res.status(400).json({ error: "Invalid pickup date format." });
      return;
    }

    const orders = await prisma.order.findMany({
      where: { id: { in: parsed.data.orderIds } },
    });

    if (orders.length === 0) {
      res.status(404).json({ error: "No matching orders found." });
      return;
    }

    const eligible = orders.filter((o) => Boolean(o.shipmentId && o.awbNumber));
    if (eligible.length === 0) {
      res.status(400).json({
        error: "Selected orders do not have an AWB / Shipment ID generated yet.",
      });
      return;
    }

    const shipmentIds = eligible.map((o) => o.shipmentId!);
    const pickupRes = await getShippingProvider().schedulePickup(shipmentIds, pickupDt);

    await prisma.$transaction(async (tx) => {
      for (const ord of eligible) {
        await tx.order.update({
          where: { id: ord.id },
          data: {
            pickupScheduledAt: pickupDt,
            shippingStatus: "PICKUP_SCHEDULED",
            status: ord.status === "paid" ? "shipped" : ord.status,
          },
        });
        await tx.shipment.updateMany({
          where: { orderId: ord.id },
          data: {
            status: "PICKUP_SCHEDULED",
            statusDetail: `Courier pickup scheduled for ${pickupDt.toLocaleDateString("en-IN")} (Token: ${pickupRes.pickupToken}).`,
            checkpointsJson: JSON.stringify(buildLegacyCheckpoints("PICKUP_SCHEDULED")),
          },
        });
        await tx.shipmentTrackingEvent.create({
          data: {
            orderId: ord.id,
            awbNumber: ord.awbNumber!,
            status: "PICKUP_SCHEDULED",
            location: `KK Jewellery Enterprise Vault (${shippingConfig.warehousePincode})`,
            remarks: `Pickup scheduled for ${pickupDt.toLocaleDateString("en-IN")} (Token: ${pickupRes.pickupToken}).`,
            eventTime: new Date(),
            rawPayload: JSON.stringify(pickupRes.rawResponse || {}),
          },
        });
      }
    });

    res.json({
      scheduledCount: eligible.length,
      pickupToken: pickupRes.pickupToken,
      pickupScheduledAt: pickupDt.toISOString(),
      orderIds: eligible.map((o) => o.id),
    });
  }
);

adminRouter.get(
  "/admin/returns",
  async (_req: AuthenticatedRequest, res: Response) => {
    const [returns, rtoOrders, totalShippedCount] = await Promise.all([
      prisma.returnRequest.findMany({
        include: {
          user: { select: { id: true, name: true, phone: true, email: true } },
          order: {
            include: {
              items: { include: { variant: { include: { product: true } } } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.order.findMany({
        where: {
          shippingStatus: { in: ["RTO_INITIATED", "RTO_DELIVERED"] },
        },
        include: {
          user: { select: { id: true, name: true, phone: true, email: true } },
          items: { include: { variant: { include: { product: true } } } },
        },
        orderBy: { lastSyncedAt: "desc" },
      }),
      prisma.order.count({
        where: { awbNumber: { not: null } },
      }),
    ]);

    const rtoCount = rtoOrders.length;
    const rtoRatePercent =
      totalShippedCount > 0
        ? Number(((rtoCount / totalShippedCount) * 100).toFixed(1))
        : 0;

    res.json({
      returns: returns.map((r) => ({
        ...r,
        parsedShippingAddress: parseShippingAddressSafe(r.order.shippingAddress),
      })),
      rtoOrders: rtoOrders.map((o) => ({
        ...o,
        parsedShippingAddress: parseShippingAddressSafe(o.shippingAddress),
      })),
      metrics: {
        pendingReturns: returns.filter(
          (r) => r.status === "REQUESTED" || r.status === "Under Review"
        ).length,
        totalReturns: returns.length,
        rtoCount,
        totalShippedCount,
        rtoRatePercent,
      },
    });
  }
);

adminRouter.post(
  "/admin/returns/:id/approve",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      adminNotes: z.string().max(400).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid approval notes." });
      return;
    }

    const rr = await prisma.returnRequest.findUnique({
      where: { id: String(req.params.id) },
      include: {
        user: true,
        order: {
          include: {
            items: { include: { variant: { include: { product: true } } } },
          },
        },
      },
    });

    if (!rr) {
      res.status(404).json({ error: "Return request not found" });
      return;
    }
    if (rr.status === "REJECTED" || rr.status === "RETURNED") {
      res.status(400).json({ error: `Cannot approve return in ${rr.status} state.` });
      return;
    }

    const addr = parseShippingAddressSafe(rr.order.shippingAddress);
    const totalWeight = rr.order.items.reduce(
      (s, it) => s + Math.max(10, Number(it.variant.grossWeightG || 20)) * it.quantity,
      0
    );

    const rev = await getShippingProvider().createReversePickup({
      returnRequestId: rr.id,
      orderId: rr.order.id,
      orderNumber: rr.order.orderNumber,
      forwardAwbNumber: rr.order.awbNumber,
      reason: rr.reason,
      customerName: addr.fullName || rr.user.name,
      customerPhone: addr.phone || rr.user.phone,
      pickupAddress: {
        line1: addr.line1 || "Customer Address",
        line2: addr.line2 || "",
        city: addr.city || "Kolkata",
        state: addr.state || "West Bengal",
        pincode: addr.pincode || shippingConfig.warehousePincode,
      },
      weightGrams: Math.max(DEFAULT_JEWELRY_WEIGHT_GRAMS, Math.round(totalWeight)),
      dimensions: DEFAULT_JEWELRY_DIMENSIONS,
      items: rr.order.items.map((it) => ({
        name: `${it.variant.product.name} (${it.variant.size})`,
        sku: it.variant.sku,
        quantity: it.quantity,
        unitPrice: it.lineTotal / Math.max(1, it.quantity),
      })),
    });

    const updated = await prisma.returnRequest.update({
      where: { id: rr.id },
      data: {
        status: "REVERSE_PICKUP_SCHEDULED",
        reverseAwbNumber: rev.reverseAwbNumber,
        reverseShipmentId: rev.reverseShipmentId,
        reverseLabelUrl: rev.reverseLabelUrl,
        reverseCourierName: rev.courierName,
        ...(parsed.data.adminNotes ? { adminNotes: parsed.data.adminNotes } : {}),
      },
    });

    res.json({ returnRequest: updated, reversePickup: rev });
  }
);

adminRouter.post(
  "/admin/returns/:id/reject",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      adminNotes: z.string().min(2).max(400).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid rejection payload." });
      return;
    }

    const updated = await prisma.returnRequest.update({
      where: { id: String(req.params.id) },
      data: {
        status: "REJECTED",
        ...(parsed.data.adminNotes ? { adminNotes: parsed.data.adminNotes } : {}),
      },
    });
    res.json({ returnRequest: updated });
  }
);

adminRouter.post(
  "/admin/returns/:id/mark-returned",
  async (req: AuthenticatedRequest, res: Response) => {
    const updated = await prisma.returnRequest.update({
      where: { id: String(req.params.id) },
      data: { status: "RETURNED" },
    });
    res.json({ returnRequest: updated });
  }
);

adminRouter.patch(
  "/admin/orders/:id/status",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      status: z.enum(["pending", "paid", "shipped", "delivered", "cancelled"]).optional(),
      shippingStatus: z.enum(SHIPPING_STATUSES).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || (!parsed.data.status && !parsed.data.shippingStatus)) {
      res.status(400).json({ error: "Invalid order status" });
      return;
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.status) data.status = parsed.data.status;
    if (parsed.data.shippingStatus) data.shippingStatus = parsed.data.shippingStatus;
    if (parsed.data.status === "paid" && !parsed.data.shippingStatus) {
      data.shippingStatus = "PACKED";
    }
    if (
      parsed.data.status === "delivered" ||
      parsed.data.shippingStatus === "DELIVERED"
    ) {
      data.status = "delivered";
      data.shippingStatus = "DELIVERED";
      data.deliveredAt = new Date();
    }

    const updated = await prisma.order.update({
      where: { id: String(req.params.id) },
      data,
    });

    if (updated.status === "delivered") {
      await prisma.shipment.updateMany({
        where: { orderId: updated.id },
        data: { status: "DELIVERED" },
      });
    }

    res.json({ order: updated });
  }
);

adminRouter.patch(
  "/admin/orders/:id/shipment",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      courierName: z.string().optional(),
      awbCode: z.string().optional(),
      status: z.string().optional(),
      statusDetail: z.string().optional(),
      estimatedDelivery: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid shipment update" });
      return;
    }
    const orderId = String(req.params.id);
    const existing = await prisma.shipment.findFirst({ where: { orderId } });
    const shipment = existing
      ? await prisma.shipment.update({
          where: { id: existing.id },
          data: parsed.data,
        })
      : await prisma.shipment.create({
          data: {
            orderId,
            courierName: parsed.data.courierName || "BlueDart Air",
            awbCode: parsed.data.awbCode || null,
            status: parsed.data.status || "Order Placed",
            statusDetail: parsed.data.statusDetail || null,
            estimatedDelivery: parsed.data.estimatedDelivery || null,
          },
        });
    res.json({ shipment });
  }
);

adminRouter.get(
  "/admin/customers",
  async (req: AuthenticatedRequest, res: Response) => {
    const search = String(req.query.search || "").trim().toLowerCase();
    const roleFilter = String(req.query.role || "").trim().toLowerCase();

    const users = await prisma.user.findMany({
      where: roleFilter && roleFilter !== "all" ? { role: roleFilter } : undefined,
      include: {
        addresses: { orderBy: [{ isDefault: "desc" }] },
        _count: { select: { orders: true, wishlists: true, cartItems: true } },
        orders: {
          select: {
            id: true,
            orderNumber: true,
            totalAmount: true,
            status: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const filtered = search
      ? users.filter((u) => {
          const addrText = u.addresses
            .map((a) => `${a.line1} ${a.line2 || ""} ${a.city} ${a.state} ${a.pincode}`)
            .join(" ");
          const hay = `${u.name} ${u.email || ""} ${u.phone} ${u.tier} ${u.role} ${addrText}`.toLowerCase();
          return hay.includes(search);
        })
      : users;

    res.json({
      customers: filtered.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        role: c.role,
        tier: c.tier,
        rewardPoints: c.rewardPoints,
        memberSince: c.memberSince,
        avatarUrl: c.avatarUrl,
        createdAt: c.createdAt,
        panVerified: Boolean(c.panNumberEnc),
        panLast4: c.panLast4,
        addresses: c.addresses,
        ordersCount: c._count.orders,
        wishlistsCount: c._count.wishlists,
        cartItemsCount: c._count.cartItems,
        lifetimeSpend: c.orders.reduce((s, o) => s + o.totalAmount, 0),
        recentOrders: c.orders.slice(0, 5),
      })),
    });
  }
);

adminRouter.post(
  "/admin/customers",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      name: z.string().trim().min(2, "Full name is required"),
      phone: z.string().trim().min(10, "Valid 10-digit mobile number is required"),
      email: z
        .string()
        .trim()
        .email("Valid email address is required")
        .optional()
        .or(z.literal("")),
      password: z.string().min(6, "Password must be at least 6 characters").max(72, "Password must be 72 characters or fewer"),
      role: z.enum(["customer", "admin", "suspended"]).optional().default("customer"),
      tier: z.string().trim().min(2).optional().default("Silver Patron"),
      rewardPoints: z.number().int().nonnegative().optional().default(0),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid user details" });
      return;
    }

    const digits = parsed.data.phone.replace(/\D/g, "");
    const normalizedPhone = digits.length > 10 ? digits.slice(-10) : digits;
    if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
      res.status(400).json({ error: "Enter a valid 10-digit Indian mobile number." });
      return;
    }

    const normalizedEmail = parsed.data.email?.trim()
      ? parsed.data.email.trim().toLowerCase()
      : null;

    const existingPhone = await prisma.user.findUnique({ where: { phone: normalizedPhone } });
    if (existingPhone) {
      res.status(409).json({ error: "A user with this mobile number already exists." });
      return;
    }
    if (normalizedEmail) {
      const existingEmail = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (existingEmail) {
        res.status(409).json({ error: "A user with this email already exists." });
        return;
      }
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const created = await prisma.user.create({
      data: {
        name: parsed.data.name,
        phone: normalizedPhone,
        email: normalizedEmail,
        passwordHash,
        role: parsed.data.role,
        tier: parsed.data.tier,
        rewardPoints: parsed.data.rewardPoints,
        memberSince: new Date().getFullYear(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        tier: true,
        rewardPoints: true,
        memberSince: true,
        createdAt: true,
      },
    });

    res.status(201).json({ customer: created });
  }
);

adminRouter.patch(
  "/admin/customers/:id",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      name: z.string().trim().min(2).optional(),
      email: z.string().trim().email().optional().nullable().or(z.literal("")),
      phone: z.string().trim().min(10).max(16).optional(),
      tier: z.string().trim().min(2).optional(),
      rewardPoints: z.number().int().nonnegative().optional(),
      role: z.enum(["customer", "admin", "suspended"]).optional(),
      password: z.string().min(6).max(72).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid customer update" });
      return;
    }

    const targetId = String(req.params.id);
    const existing = await prisma.user.findUnique({ where: { id: targetId } });
    if (!existing) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    if (targetId === req.user!.sub && parsed.data.role && parsed.data.role !== "admin") {
      res.status(400).json({ error: "You cannot suspend or demote your own admin account." });
      return;
    }

    let normalizedPhone: string | undefined;
    if (parsed.data.phone !== undefined) {
      const digits = parsed.data.phone.replace(/\D/g, "");
      const cleaned = digits.length > 10 ? digits.slice(-10) : digits;
      if (!/^[6-9]\d{9}$/.test(cleaned)) {
        res.status(400).json({ error: "Enter a valid 10-digit Indian mobile number." });
        return;
      }
      const phoneOwner = await prisma.user.findUnique({ where: { phone: cleaned } });
      if (phoneOwner && phoneOwner.id !== targetId) {
        res.status(409).json({ error: "Mobile number is already linked to another user." });
        return;
      }
      normalizedPhone = cleaned;
    }

    let normalizedEmail: string | null | undefined;
    if (parsed.data.email !== undefined) {
      normalizedEmail = parsed.data.email && parsed.data.email.trim()
        ? parsed.data.email.trim().toLowerCase()
        : null;
      if (normalizedEmail) {
        const emailOwner = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (emailOwner && emailOwner.id !== targetId) {
          res.status(409).json({ error: "Email is already linked to another user." });
          return;
        }
      }
    }

    const passwordHash = parsed.data.password
      ? await bcrypt.hash(parsed.data.password, 12)
      : undefined;

    const updated = await prisma.user.update({
      where: { id: targetId },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
        ...(normalizedPhone !== undefined ? { phone: normalizedPhone } : {}),
        ...(parsed.data.tier !== undefined ? { tier: parsed.data.tier } : {}),
        ...(parsed.data.rewardPoints !== undefined ? { rewardPoints: parsed.data.rewardPoints } : {}),
        ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        tier: true,
        rewardPoints: true,
        memberSince: true,
      },
    });
    res.json({ customer: updated });
  }
);

adminRouter.put(
  "/admin/customers/:id/addresses",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      addressId: z.string().optional(),
      fullName: z.string().trim().min(2, "Full name is required"),
      phone: z.string().trim().min(10, "Valid 10-digit mobile number is required"),
      line1: z.string().trim().min(4, "Address Line 1 is required"),
      line2: z.string().trim().min(2, "Nearest landmark is required"),
      city: z.string().trim().min(2, "City is required"),
      state: z.string().trim().min(2, "State is required"),
      pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Valid 6-digit PIN required"),
      isDefault: z.boolean().optional(),
    });

    const rawBody = (req.body || {}) as Record<string, unknown>;
    const parsed = schema.safeParse({
      ...rawBody,
      line2: rawBody.line2 ?? rawBody.landmark ?? "",
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid address" });
      return;
    }

    const targetUserId = String(req.params.id);
    const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!targetUser) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const data = parsed.data;
    if (data.isDefault) {
      await prisma.address.updateMany({
        where: { userId: targetUserId },
        data: { isDefault: false },
      });
    }

    if (data.addressId) {
      const existingAddr = await prisma.address.findFirst({
        where: { id: data.addressId, userId: targetUserId },
      });
      if (!existingAddr) {
        res.status(404).json({ error: "Address not found for user" });
        return;
      }
      await prisma.address.update({
        where: { id: existingAddr.id },
        data: {
          fullName: data.fullName,
          phone: data.phone,
          line1: data.line1,
          line2: data.line2,
          city: data.city,
          state: data.state,
          pincode: data.pincode,
          isDefault: data.isDefault ?? existingAddr.isDefault,
        },
      });
    } else {
      const existingCount = await prisma.address.count({ where: { userId: targetUserId } });
      await prisma.address.create({
        data: {
          userId: targetUserId,
          fullName: data.fullName,
          phone: data.phone,
          line1: data.line1,
          line2: data.line2,
          city: data.city,
          state: data.state,
          pincode: data.pincode,
          isDefault: data.isDefault ?? existingCount === 0,
        },
      });
    }

    const addresses = await prisma.address.findMany({
      where: { userId: targetUserId },
      orderBy: [{ isDefault: "desc" }],
    });
    res.json({ addresses });
  }
);

adminRouter.delete(
  "/admin/customers/:id/addresses/:addressId",
  async (req: AuthenticatedRequest, res: Response) => {
    await prisma.address.deleteMany({
      where: {
        id: String(req.params.addressId),
        userId: String(req.params.id),
      },
    });
    res.json({ deleted: true });
  }
);

adminRouter.delete(
  "/admin/customers/:id",
  async (req: AuthenticatedRequest, res: Response) => {
    const targetId = String(req.params.id);
    if (targetId === req.user!.sub) {
      res.status(400).json({ error: "You cannot delete your own active admin account." });
      return;
    }

    const existing = await prisma.user.findUnique({ where: { id: targetId } });
    if (!existing) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.metalRate.updateMany({
        where: { updatedBy: targetId },
        data: { updatedBy: req.user!.sub },
      });
      await tx.order.deleteMany({ where: { userId: targetId } });
      await tx.user.delete({ where: { id: targetId } });
    });

    res.json({ deleted: true });
  }
);

adminRouter.get(
  "/admin/appointments",
  async (_req: AuthenticatedRequest, res: Response) => {
    const appointments = await prisma.bespokeAppointment.findMany({
      orderBy: { createdAt: "desc" },
    });
    res.json({ appointments });
  }
);

adminRouter.patch(
  "/admin/appointments/:id",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      status: z.string().min(2).optional(),
      preferredDate: z.string().optional(),
      atelierCity: z.string().optional(),
      notes: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid appointment update" });
      return;
    }
    const appointment = await prisma.bespokeAppointment.update({
      where: { id: String(req.params.id) },
      data: parsed.data,
    });
    res.json({ appointment });
  }
);

adminRouter.delete(
  "/admin/appointments/:id",
  async (req: AuthenticatedRequest, res: Response) => {
    await prisma.bespokeAppointment.delete({
      where: { id: String(req.params.id) },
    });
    res.json({ deleted: true });
  }
);

adminRouter.get(
  "/admin/coupons",
  async (_req: AuthenticatedRequest, res: Response) => {
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
    });
    res.json({ coupons });
  }
);

adminRouter.post(
  "/admin/coupons",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      code: z.string().min(3).max(24),
      discountType: z.enum(["flat", "percent", "making_waiver"]),
      discountValue: z.number().nonnegative(),
      minOrderAmount: z.number().nonnegative().default(0),
      maxDiscount: z.number().positive().optional(),
      description: z.string().min(3),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid coupon payload" });
      return;
    }

    const coupon = await prisma.coupon.create({
      data: {
        ...parsed.data,
        code: parsed.data.code.trim().toUpperCase(),
      },
    });
    res.status(201).json({ coupon });
  }
);

adminRouter.patch(
  "/admin/coupons/:id",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      code: z.string().min(3).max(24).optional(),
      discountType: z.enum(["flat", "percent", "making_waiver"]).optional(),
      discountValue: z.number().nonnegative().optional(),
      minOrderAmount: z.number().nonnegative().optional(),
      maxDiscount: z.number().positive().nullable().optional(),
      description: z.string().min(3).optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid coupon update" });
      return;
    }
    const coupon = await prisma.coupon.update({
      where: { id: String(req.params.id) },
      data: {
        ...parsed.data,
        ...(parsed.data.code ? { code: parsed.data.code.trim().toUpperCase() } : {}),
      },
    });
    res.json({ coupon });
  }
);

adminRouter.delete(
  "/admin/coupons/:id",
  async (req: AuthenticatedRequest, res: Response) => {
    await prisma.coupon.delete({
      where: { id: String(req.params.id) },
    });
    res.json({ deleted: true });
  }
);

adminRouter.post(
  "/admin/marketing/send",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      subject: z.string().trim().min(3).max(160),
      htmlBody: z.string().trim().min(10).max(20000),
      targetEmail: z.string().trim().email().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid marketing campaign payload." });
      return;
    }

    const recipients = parsed.data.targetEmail
      ? await prisma.user.findMany({
          where: { email: parsed.data.targetEmail.toLowerCase() },
        })
      : await prisma.user.findMany({
          where: {
            email: { not: null },
            marketingOptIn: true,
            unsubscribedAt: null,
          },
        });

    let sentCount = 0;
    let suppressedCount = 0;
    const samples: Array<{ email: string; sent: boolean; suppressed?: boolean; reason?: string }> = [];

    for (const user of recipients) {
      if (!user.email) continue;
      const result = await sendEmail({
        category: "marketing",
        userId: user.id,
        to: user.email,
        subject: parsed.data.subject,
        htmlBody: parsed.data.htmlBody,
      });
      if (result.sent) sentCount++;
      if (result.suppressed) suppressedCount++;
      samples.push({
        email: user.email,
        sent: result.sent,
        suppressed: result.suppressed,
        reason: result.reason,
      });
    }

    res.json({ sentCount, suppressedCount, samples });
  }
);
