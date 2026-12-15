import { Router, Response } from "express";
import fs from "fs/promises";
import path from "path";
import { z } from "zod";
import { prisma } from "../db";
import {
  AuthenticatedRequest,
  requireAdmin,
  requireAuth,
} from "../middleware/auth";
import {
  calculateVariantPricing,
  getActiveMetalRateMap,
  invalidateMetalRateCache,
} from "../services/pricing";
import { bookShiprocketShipment } from "../services/integrations";
import { cache } from "../services/cache";
import {
  getStoreSettings,
  updateStoreSettings,
} from "../services/storeSettings";

export const adminRouter = Router();

adminRouter.use("/admin", requireAuth, requireAdmin);

adminRouter.patch(
  "/admin/profile",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      tier: z.string().trim().min(2).max(60).optional(),
      email: z.string().trim().email().optional(),
      avatarUrl: z.string().trim().min(1).optional(),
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
        err instanceof Error ? err.message : "Failed to update admin profile";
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
      await fs.writeFile(
        path.join(imagesDir, safeName),
        Buffer.from(match[2], "base64")
      );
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
      specs: z.record(z.string()).default({}),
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
      specs: z.record(z.string()).optional(),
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
    const orders = await prisma.order.findMany({
      include: {
        user: true,
        items: { include: { variant: { include: { product: true } } } },
        shipments: true,
        payments: true,
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ orders });
  }
);

adminRouter.post(
  "/admin/orders/:id/ship",
  async (req: AuthenticatedRequest, res: Response) => {
    const order = await prisma.order.findUnique({
      where: { id: String(req.params.id) },
      include: { shipments: true },
    });
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const booking = await bookShiprocketShipment(order.orderNumber);
    const checkpoints = [
      { step: "Order Placed", date: "Dec 12", completed: true },
      { step: "Handcrafted & Verified", date: "Dec 13", completed: true },
      { step: "Dispatched from Atelier", date: "Dec 13", completed: true },
      {
        step: "In Transit",
        sub: "(Mumbai Hub)",
        completed: false,
        active: true,
      },
      { step: "Out for Delivery", date: "", completed: false },
      { step: "Delivered", date: "", completed: false },
    ];

    const shipment = order.shipments[0]
      ? await prisma.shipment.update({
          where: { id: order.shipments[0].id },
          data: {
            shiprocketOrderId: booking.shiprocketOrderId,
            awbCode: booking.awbCode,
            courierName: booking.courierName,
            trackingUrl: booking.trackingUrl,
            status: "In Transit",
            statusDetail:
              "Shipment dispatched via BlueDart Air, en route to destination gateway.",
            checkpointsJson: JSON.stringify(checkpoints),
          },
        })
      : await prisma.shipment.create({
          data: {
            orderId: order.id,
            shiprocketOrderId: booking.shiprocketOrderId,
            awbCode: booking.awbCode,
            courierName: booking.courierName,
            trackingUrl: booking.trackingUrl,
            status: "In Transit",
            statusDetail:
              "Shipment dispatched via BlueDart Air, en route to destination gateway.",
            estimatedDelivery: "Dec 16, 2026",
            checkpointsJson: JSON.stringify(checkpoints),
          },
        });

    await prisma.order.update({
      where: { id: order.id },
      data: { status: "shipped" },
    });

    res.json({ orderId: order.id, shipment });
  }
);

adminRouter.patch(
  "/admin/orders/:id/status",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      status: z.enum(["pending", "paid", "shipped", "delivered", "cancelled"]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid order status" });
      return;
    }

    const updated = await prisma.order.update({
      where: { id: String(req.params.id) },
      data: { status: parsed.data.status },
    });

    if (parsed.data.status === "delivered") {
      await prisma.shipment.updateMany({
        where: { orderId: updated.id },
        data: { status: "Delivered" },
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
  async (_req: AuthenticatedRequest, res: Response) => {
    const customers = await prisma.user.findMany({
      where: { role: "customer" },
      include: {
        _count: { select: { orders: true, wishlists: true } },
        orders: { select: { totalAmount: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({
      customers: customers.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        tier: c.tier,
        rewardPoints: c.rewardPoints,
        memberSince: c.memberSince,
        panVerified: Boolean(c.panNumberEnc),
        ordersCount: c._count.orders,
        lifetimeSpend: c.orders.reduce((s, o) => s + o.totalAmount, 0),
      })),
    });
  }
);

adminRouter.patch(
  "/admin/customers/:id",
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      name: z.string().min(2).optional(),
      email: z.string().email().optional().nullable(),
      tier: z.string().min(2).optional(),
      rewardPoints: z.number().int().nonnegative().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid customer update" });
      return;
    }
    const updated = await prisma.user.update({
      where: { id: String(req.params.id) },
      data: parsed.data,
    });
    res.json({ customer: updated });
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
