import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding DEVI Imitation Jewellery database...");

  // Clean slate for idempotent re-seeding
  await prisma.returnRequest.deleteMany();
  await prisma.bespokeAppointment.deleteMany();
  await prisma.shipment.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.wishlist.deleteMany();
  await prisma.metalRate.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.address.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.otpSession.deleteMany();
  await prisma.user.deleteMany();

  const seedAdminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();
  if (!seedAdminPassword) {
    throw new Error(
      "SEED_ADMIN_PASSWORD environment variable must be explicitly provided to seed admin."
    );
  }
  const passHash = await bcrypt.hash(seedAdminPassword, 12);

  // 1. Store Administrator Account
  const admin = await prisma.user.create({
    data: {
      name: "Vikram Mehta",
      email: "kk@devi.com",
      phone: "9876543200",
      passwordHash: passHash,
      role: "admin",
      tier: "Store Manager",
      rewardPoints: 0,
      memberSince: 2022,
      avatarUrl: "/images/avatar-vikram.jpg",
    },
  });

  // 2. Finish & Plating Craft Rates (INR / Gram)
  await prisma.metalRate.createMany({
    data: [
      { metalType: "gold-plated", purity: "1g Gold-Plated", ratePerGram: 35, updatedBy: admin.id },
      { metalType: "gold-plated", purity: "22K Plated", ratePerGram: 25, updatedBy: admin.id },
      { metalType: "gold-plated", purity: "18K Rose-Plated", ratePerGram: 22, updatedBy: admin.id },
      { metalType: "rhodium", purity: "AD Rhodium", ratePerGram: 24, updatedBy: admin.id },
      { metalType: "oxidised", purity: "Oxidised", ratePerGram: 18, updatedBy: admin.id },
      { metalType: "brass", purity: "Temple Matte", ratePerGram: 20, updatedBy: admin.id },
    ],
  });

  // 4. Categories (exact 6 circles + Bridal)
  const catEarrings = await prisma.category.create({
    data: { name: "Earrings", slug: "earrings", imageUrl: "/images/aura-earrings.jpg", displayOrder: 1 },
  });
  const catNecklaces = await prisma.category.create({
    data: { name: "Necklaces", slug: "necklaces", imageUrl: "/images/adora-choker-1.jpg", displayOrder: 2 },
  });
  const catRings = await prisma.category.create({
    data: { name: "Rings", slug: "rings", imageUrl: "/images/rosalia-ring.jpg", displayOrder: 3 },
  });
  const catBracelets = await prisma.category.create({
    data: { name: "Bracelets", slug: "bracelets", imageUrl: "/images/zoya-bracelet.jpg", displayOrder: 4 },
  });
  const catBangles = await prisma.category.create({
    data: { name: "Bangles", slug: "bangles", imageUrl: "/images/heritage-bangles.jpg", displayOrder: 5 },
  });
  const catAnklets = await prisma.category.create({
    data: { name: "Anklets", slug: "anklets", imageUrl: "/images/noor-anklets.jpg", displayOrder: 6 },
  });
  const catMangalsutras = await prisma.category.create({
    data: { name: "Mangalsutras", slug: "mangalsutras", imageUrl: "/images/maharani-mangalsutra.jpg", displayOrder: 7 },
  });

  // 5. Imitation Jewellery Products & Variants
  const adora = await prisma.product.create({
    data: {
      categoryId: catNecklaces.id,
      name: "Adora Bridal Kundan & Faux Ruby Choker Set",
      slug: "adora-kundan-choker-set",
      description:
        "A regal imitation bridal choker finished in 1-gram micro gold plating with hand-set mirror-cut Kundan stones, kempu faux rubies, and shell pearl drops. Includes matching jhumka earrings.",
      metalType: "gold-plated",
      purity: "1g Gold-Plated",
      hallmarkCertNo: "QC-JPR-9284",
      hallmarkCenter: "DEVI Quality Studio, Jaipur • Anti-Tarnish & Nickel-Free",
      occasion: "Bridal",
      gemstoneType: "Kundan & Faux Ruby",
      collectionTag: "THE BRIDAL COLLECTION",
      rating: 4.9,
      reviewCount: 124,
      highlightsJson: JSON.stringify([
        "1-Gram Micro Gold-Plated Brass",
        "Hand-Set Faux Kundan & Kempu Stones",
        "Set: Choker & Matching Jhumkas",
        "Nickel-Free & Anti-Tarnish Coat",
      ]),
      specsJson: JSON.stringify({
        "Base Alloy": "Lead-Free Artisanal Brass (1g Micro Gold-Plated)",
        "Stones": "Mirror-Cut Faux Kundan, Kempu Rubies & Shell Pearls",
        "Craftsmanship": "Jaipur Meenakari Reverse Enamel",
        "Closure": "Adjustable Hand-braided Resham Dori",
      }),
      isFeatured: true,
      variants: {
        create: {
          sku: "DJ-BR-2024",
          size: "Adjustable (14-18 in)",
          grossWeightG: 54.0,
          netWeightG: 42.0,
          makingChargeType: "flat",
          makingChargeValue: 1130,
          stoneCharge: 899,
          stockQty: 5,
          lowStockThreshold: 2,
          mediaUrls: JSON.stringify([
            "/images/adora-choker-1.jpg",
            "/images/adora-choker-2.jpg",
            "/images/adora-choker-3.jpg",
            "/images/adora-choker-4.jpg",
          ]),
        },
      },
    },
    include: { variants: true },
  });

  const aura = await prisma.product.create({
    data: {
      categoryId: catEarrings.id,
      name: "Aura American Diamond (CZ) Drop Earrings",
      slug: "aura-diamond-drop-earrings",
      description:
        "Luminous pear-shaped AAA+ American Diamond (Cubic Zirconia) drop earrings finished in anti-tarnish rhodium plating with micro-pavé halo detailing.",
      metalType: "rhodium",
      purity: "AD Rhodium",
      hallmarkCertNo: "QC-MUM-7120",
      hallmarkCenter: "DEVI Quality Studio, Mumbai • Hypoallergenic Finish",
      occasion: "Everyday Luxury",
      gemstoneType: "American Diamond (CZ)",
      collectionTag: "EVERYDAY LUXURY",
      rating: 4.9,
      reviewCount: 86,
      highlightsJson: JSON.stringify([
        "Rhodium-Plated Brass Alloy",
        "AAA+ Grade American Diamonds (CZ)",
        "Featherlight Drop Design",
        "Nickel-Free Push-Back Post",
      ]),
      specsJson: JSON.stringify({
        "Base Alloy": "Skin-Safe Brass with Rhodium Plating",
        "Stone Type": "AAA+ Precision-Cut Cubic Zirconia (CZ)",
        "Closure": "Secure Comfort Push-back Post",
      }),
      isFeatured: true,
      variants: {
        create: {
          sku: "DJ-ER-1102",
          size: "Standard (32 mm drop)",
          grossWeightG: 18.5,
          netWeightG: 15.0,
          makingChargeType: "flat",
          makingChargeValue: 489,
          stoneCharge: 450,
          stockQty: 9,
          mediaUrls: JSON.stringify([
            "/images/aura-earrings.jpg",
            "/images/aura-earrings-2.jpg",
            "/images/aura-earrings-3.jpg",
          ]),
        },
      },
    },
    include: { variants: true },
  });

  const rosalia = await prisma.product.create({
    data: {
      categoryId: catRings.id,
      name: "Rosalia Faux Ruby & Gold-Plated Band",
      slug: "rosalia-ruby-gold-band",
      description:
        "Delicate floral cluster cocktail ring finished in 22K micro gold plating, crowned with vibrant faux ruby crystals and sparkling CZ accents.",
      metalType: "gold-plated",
      purity: "22K Plated",
      hallmarkCertNo: "QC-MUM-5582",
      hallmarkCenter: "DEVI Quality Studio, Mumbai • Anti-Tarnish Seal",
      occasion: "Festive",
      gemstoneType: "Faux Ruby & CZ",
      collectionTag: "HERITAGE RINGS",
      rating: 4.8,
      reviewCount: 63,
      highlightsJson: JSON.stringify([
        "22K Micro Gold-Plated Finish",
        "Faceted Faux Ruby & CZ Halo",
        "Adjustable Comfort-Fit Band",
        "Tarnish-Resistant Lacquer Seal",
      ]),
      specsJson: JSON.stringify({
        "Base Alloy": "Brass with 22K Micro Gold Plating",
        "Stones": "Faceted Faux Ruby Crystals & CZ",
        "Sizing": "Comfort-fit adjustable shank",
      }),
      isFeatured: true,
      variants: {
        create: {
          sku: "DJ-RG-3091",
          size: "Adjustable (10–14)",
          grossWeightG: 12.0,
          netWeightG: 10.0,
          makingChargeType: "flat",
          makingChargeValue: 299,
          stoneCharge: 250,
          stockQty: 7,
          mediaUrls: JSON.stringify([
            "/images/rosalia-ring-2.jpg",
            "/images/rosalia-ring.jpg",
            "/images/rosalia-ring-3.jpg",
          ]),
        },
      },
    },
    include: { variants: true },
  });

  const heritage = await prisma.product.create({
    data: {
      categoryId: catBangles.id,
      name: "Heritage Faux Polki Kada Bangles",
      slug: "heritage-polki-kada-bangles",
      description:
        "Iconic set of two 22K gold-plated imitation kada bangles encrusted with mirror-cut faux polki stones and classic Jaipur meenakari inner detailing.",
      metalType: "gold-plated",
      purity: "22K Plated",
      hallmarkCertNo: "QC-JPR-4409",
      hallmarkCenter: "DEVI Quality Studio, Jaipur • Anti-Tarnish & Nickel-Free",
      occasion: "Bridal",
      gemstoneType: "Faux Polki",
      collectionTag: "THE BRIDAL COLLECTION",
      rating: 4.9,
      reviewCount: 92,
      highlightsJson: JSON.stringify([
        "22K Gold-Plated Brass (Set of 2)",
        "Mirror-Cut Faux Polki",
        "Hidden Screw Clasp",
        "Size 2.6 Standard",
      ]),
      specsJson: JSON.stringify({
        "Base Alloy": "22K Gold-Plated Artisanal Brass",
        "Set Includes": "Pair of 2 Imitation Kada Bangles",
        "Bangle Size": "2.6 (59.5 mm inner diameter)",
      }),
      isFeatured: true,
      variants: {
        create: {
          sku: "DJ-BG-4018",
          size: "2.6",
          grossWeightG: 48.0,
          netWeightG: 40.0,
          makingChargeType: "flat",
          makingChargeValue: 649,
          stoneCharge: 550,
          stockQty: 2, // Triggers low-stock alert in Admin Portal ("2 left")
          lowStockThreshold: 3,
          mediaUrls: JSON.stringify([
            "/images/heritage-bangles.jpg",
            "/images/heritage-bangles-2.jpg",
            "/images/heritage-bangles-3.jpg",
          ]),
        },
      },
    },
    include: { variants: true },
  });

  const maharani = await prisma.product.create({
    data: {
      categoryId: catMangalsutras.id,
      name: "Maharani AD Solitaire Mangalsutra",
      slug: "maharani-solitaire-mangalsutra",
      description:
        "Contemporary 1-gram gold-plated imitation mangalsutra crafted with traditional black glass beads and a radiant American Diamond lotus centerpiece.",
      metalType: "gold-plated",
      purity: "1g Gold-Plated",
      hallmarkCertNo: "QC-MUM-8812",
      hallmarkCenter: "DEVI Quality Studio, Mumbai • Sweat-Resistant Coat",
      occasion: "Bridal",
      gemstoneType: "American Diamond (CZ)",
      collectionTag: "MODERN HERITAGE",
      rating: 4.9,
      reviewCount: 41,
      highlightsJson: JSON.stringify([
        "1-Gram Micro Gold-Plated",
        "AAA+ American Diamond Lotus",
        "Double-Strand Black Beads",
        "18-inch Princess Length",
      ]),
      isFeatured: false,
      variants: {
        create: {
          sku: "DJ-MG-5012",
          size: "18 in",
          grossWeightG: 24.0,
          netWeightG: 20.0,
          makingChargeType: "flat",
          makingChargeValue: 449,
          stoneCharge: 350,
          stockQty: 6,
          mediaUrls: JSON.stringify([
            "/images/maharani-mangalsutra.jpg",
            "/images/maharani-mangalsutra-2.jpg",
            "/images/maharani-mangalsutra-3.jpg",
          ]),
        },
      },
    },
    include: { variants: true },
  });

  const zoya = await prisma.product.create({
    data: {
      categoryId: catBracelets.id,
      name: "Zoya Rose-Gold Plated AD Tennis Bracelet",
      slug: "zoya-rose-gold-tennis-bracelet",
      description:
        "Fluid 18K rose-gold plated imitation tennis bracelet lined with 42 calibrated brilliant-cut American Diamonds (CZ) for effortless everyday radiance.",
      metalType: "gold-plated",
      purity: "18K Rose-Plated",
      hallmarkCertNo: "QC-DEL-6620",
      hallmarkCenter: "DEVI Quality Studio, New Delhi • Anti-Tarnish Seal",
      occasion: "Everyday Luxury",
      gemstoneType: "American Diamond (CZ)",
      collectionTag: "EVERYDAY LUXURY",
      rating: 4.8,
      reviewCount: 54,
      highlightsJson: JSON.stringify([
        "18K Rose-Gold Micro-Plating",
        "42 Prong-Set CZ Stones",
        "Double Safety Clasp",
        "Skin-Safe & Water-Resistant",
      ]),
      isFeatured: false,
      variants: {
        create: {
          sku: "DJ-BC-6004",
          size: "6.5 in",
          grossWeightG: 18.0,
          netWeightG: 15.0,
          makingChargeType: "flat",
          makingChargeValue: 469,
          stoneCharge: 400,
          stockQty: 8,
          mediaUrls: JSON.stringify([
            "/images/zoya-bracelet.jpg",
            "/images/zoya-bracelet-2.jpg",
            "/images/zoya-bracelet-3.jpg",
          ]),
        },
      },
    },
    include: { variants: true },
  });

  const noor = await prisma.product.create({
    data: {
      categoryId: catAnklets.id,
      name: "Noor Oxidised Silver-Tone Pearl Payal",
      slug: "noor-heritage-silver-payal",
      description:
        "Artisanal oxidised silver-tone imitation payal anklets finished with antique temple detailing and delicate shell pearl ghungroos.",
      metalType: "oxidised",
      purity: "Oxidised",
      hallmarkCertNo: "QC-JPR-1190",
      hallmarkCenter: "DEVI Quality Studio, Jaipur • Lead & Nickel Free",
      occasion: "Festive",
      gemstoneType: "Faux Pearl",
      collectionTag: "FESTIVE EDIT",
      rating: 4.7,
      reviewCount: 38,
      highlightsJson: JSON.stringify([
        "Oxidised Silver-Tone Alloy",
        "Artisanal Ghungroo Chimes",
        "Shell Pearl Drops",
        "Pair Included",
      ]),
      isFeatured: false,
      variants: {
        create: {
          sku: "DJ-AK-7011",
          size: "10.5 in (Pair)",
          grossWeightG: 36.0,
          netWeightG: 30.0,
          makingChargeType: "flat",
          makingChargeValue: 209,
          stoneCharge: 150,
          stockQty: 14,
          mediaUrls: JSON.stringify([
            "/images/noor-anklets.jpg",
            "/images/noor-anklets-2.jpg",
            "/images/noor-anklets-3.jpg",
          ]),
        },
      },
    },
    include: { variants: true },
  });

  const raniHaar = await prisma.product.create({
    data: {
      categoryId: catNecklaces.id,
      name: "Royal Faux Polki & Emerald Rani Haar",
      slug: "royal-polki-emerald-rani-haar",
      description:
        "Regal multi-layered bridal imitation rani haar set in antique matte gold-plated brass featuring mirror-cut faux polki and carved faux emerald drops.",
      metalType: "brass",
      purity: "Temple Matte",
      hallmarkCertNo: "QC-JPR-9901",
      hallmarkCenter: "DEVI Quality Studio, Jaipur • Anti-Tarnish & Nickel-Free",
      occasion: "Bridal",
      gemstoneType: "Faux Polki",
      collectionTag: "THE BRIDAL COLLECTION",
      rating: 5.0,
      reviewCount: 29,
      highlightsJson: JSON.stringify([
        "Antique Matte Gold-Plated Brass",
        "Carved Faux Emerald Drops",
        "Mirror-Cut Faux Polki",
        "Includes Matching Chandbalis",
      ]),
      isFeatured: false,
      variants: {
        create: {
          sku: "DJ-BR-9001",
          size: "Long (22 in)",
          grossWeightG: 82.0,
          netWeightG: 65.0,
          makingChargeType: "flat",
          makingChargeValue: 1999,
          stoneCharge: 1600,
          stockQty: 3,
          mediaUrls: JSON.stringify([
            "/images/rani-haar-1.jpg",
            "/images/rani-haar-2.jpg",
            "/images/banner-bridal.jpg",
          ]),
        },
      },
    },
    include: { variants: true },
  });

  // 6. Coupons
  await prisma.coupon.createMany({
    data: [
      {
        code: "FESTIVE2026",
        discountType: "flat",
        discountValue: 400,
        minOrderAmount: 2500,
        description: "₹400 Instant Atelier Privilege on orders above ₹2,500",
        isActive: true,
      },
      {
        code: "DEVI10",
        discountType: "percent",
        discountValue: 10,
        minOrderAmount: 1000,
        maxDiscount: 800,
        description: "10% Privilege Discount up to ₹800",
        isActive: true,
      },
      {
        code: "BRIDALWAIVE",
        discountType: "making_waiver",
        discountValue: 100,
        minOrderAmount: 2500,
        description: "100% Waiver on Artisan Craftsmanship Charges",
        isActive: true,
      },
    ],
  });

  console.log("Seed complete (catalog, rates, coupons, and admin initialized; no fake customer accounts).");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
