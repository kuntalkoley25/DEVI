import { prisma } from "../db";
import { cache } from "./cache";

export interface StoreNavLink {
  label: string;
  href: string;
}

export interface StoreAtelier {
  id: string;
  name: string;
  city: string;
  address: string;
  hours: string;
  latitude: number;
  longitude: number;
}

export interface StoreSettings {
  brand: {
    name: string;
    tagline: string;
    adminSubtitle: string;
  };
  header: {
    topBarAnnouncement: string;
    showLocationButton: boolean;
    showTrackOrder: boolean;
    showBespokeButton: boolean;
    navLinks: StoreNavLink[];
  };
  hero: {
    eyebrow: string;
    titleLine1: string;
    titleLine2: string;
    subtitle: string;
    ctaText: string;
    ctaHref: string;
    imageUrl: string;
  };
  trustStrip: string[];
  banners: {
    bridal: {
      title: string;
      subtitle: string;
      ctaText: string;
      href: string;
      imageUrl: string;
    };
    everyday: {
      title: string;
      subtitle: string;
      ctaText: string;
      href: string;
      imageUrl: string;
    };
  };
  sections: {
    shopByCategoryTitle: string;
    featuredCollectionTitle: string;
    collectionTitle: string;
    ateliersHeading: string;
  };
  footer: {
    aboutText: string;
    newsletterTitle: string;
    newsletterSubtitle: string;
    bottomStrip: string;
  };
  ateliers: StoreAtelier[];
  commerce: {
    gstRatePercent: number;
    hsnCode: string;
    giftWrapFee: number;
    warrantyText: string;
  };
  seller: {
    legalName: string;
    dispatchAddress: string;
    phone: string;
    email: string;
    gstin: string;
  };
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  brand: {
    name: "DEVI",
    tagline: "Handcrafted Imitation & Fashion Jewellery",
    adminSubtitle: "ADMIN PORTAL",
  },
  header: {
    topBarAnnouncement: "Free Shipping Across India",
    showLocationButton: true,
    showTrackOrder: true,
    showBespokeButton: false,
    navLinks: [
      { label: "HOME", href: "/" },
      { label: "SHOP", href: "/shop" },
      { label: "COLLECTIONS", href: "/shop?occasion=Bridal" },
      { label: "THE ATELIER", href: "/shop?metal_type=gold-plated" },
      { label: "CONTACT", href: "/legal?tab=contact" },
    ],
  },
  hero: {
    eyebrow: "THE BRIDAL EDIT",
    titleLine1: "Elegance in",
    titleLine2: "Every Detail.",
    subtitle: "Exquisite handcrafted imitation jewellery for life's celebrations.",
    ctaText: "Explore the Collection",
    ctaHref: "/shop",
    imageUrl: "/images/hero-bridal.jpg",
  },
  trustStrip: [
    "Anti-Tarnish Imitation Craft",
    "Insured Nationwide Shipping",
    "Secure Payments",
    "15-Day Easy Exchange",
  ],
  banners: {
    bridal: {
      title: "THE BRIDAL COLLECTION —",
      subtitle: "Handcrafted in 1-gram gold-plated brass & faux Kundan.",
      ctaText: "Discover Bridal",
      href: "/shop?occasion=Bridal",
      imageUrl: "/images/banner-bridal.jpg",
    },
    everyday: {
      title: "EVERYDAY LUXURY —",
      subtitle: "Modern heritage designs crafted for daily elegance.",
      ctaText: "Explore Casuals",
      href: "/shop?occasion=Everyday+Luxury",
      imageUrl: "/images/banner-everyday.jpg",
    },
  },
  sections: {
    shopByCategoryTitle: "Shop by Category",
    featuredCollectionTitle: "Featured Collection",
    collectionTitle: "Imitation Jewellery Collection",
    ateliersHeading: "Our Heritage Ateliers",
  },
  footer: {
    aboutText:
      "DEVI is an online jewellery sub-brand powered by KK Jewellery Enterprise, crafting anti-tarnish, nickel-free gold-plated, American Diamond (CZ), and Kundan imitation jewellery.",
    newsletterTitle: "Subscribe to the Atelier Newsletter",
    newsletterSubtitle:
      "Receive private previews of new imitation bridal & festive drops.",
    bottomStrip:
      "Anti-Tarnish Finish • Insured Nationwide Shipping • Secure Payments • 15-Day Easy Exchange",
  },
  ateliers: [
    {
      id: "mumbai",
      name: "Mumbai Flagship",
      city: "Mumbai",
      address: "14 Rope Walk Lane, Kala Ghoda, Fort, Mumbai 400001",
      hours: "11:00 AM – 8:00 PM",
      latitude: 18.9281,
      longitude: 72.8323,
    },
    {
      id: "delhi",
      name: "New Delhi Salon",
      city: "New Delhi",
      address: "One Style Mile, Kalka Das Marg, Mehrauli, Delhi 110030",
      hours: "11:00 AM – 8:00 PM",
      latitude: 28.5245,
      longitude: 77.1855,
    },
    {
      id: "jaipur",
      name: "Jaipur Craft House",
      city: "Jaipur",
      address: "Haveli 28, Johari Bazar, Pink City, Jaipur 302003",
      hours: "10:30 AM – 7:30 PM",
      latitude: 26.9196,
      longitude: 75.8266,
    },
  ],
  commerce: {
    gstRatePercent: 3,
    hsnCode: "7117",
    giftWrapFee: 150,
    warrantyText:
      "Lead & nickel-free imitation jewellery with anti-tarnish lacquer coat and 15-day effortless exchange.",
  },
  seller: {
    legalName: "KK Jewellery Enterprise (DEVI)",
    dispatchAddress: "14 Rope Walk Lane, Kala Ghoda, Fort, Mumbai 400001",
    phone: "+91 33 4000 0000",
    email: "concierge@devijewels.in",
    gstin: "19AABCD1234E1Z5",
  },
};

const CACHE_KEY = "store_settings:main";

const LEGACY_DEFAULT_ABOUT_TEXT =
  "Handcrafted gold-plated, American Diamond (CZ), and Kundan imitation jewellery. Anti-tarnish, nickel-free ateliers across Mumbai, New Delhi, and Jaipur.";

function sanitizeStoreUrl(url: string | undefined, fallback: string): string {
  if (!url) return fallback;
  const trimmed = url.trim();
  if (
    trimmed.startsWith("/") ||
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  ) {
    return trimmed;
  }
  return fallback;
}

function mergeSettings(partial?: Partial<StoreSettings>): StoreSettings {
  if (!partial) return DEFAULT_STORE_SETTINGS;
  const mergedFooter = { ...DEFAULT_STORE_SETTINGS.footer, ...(partial.footer || {}) };
  if (mergedFooter.aboutText === LEGACY_DEFAULT_ABOUT_TEXT) {
    mergedFooter.aboutText = DEFAULT_STORE_SETTINGS.footer.aboutText;
  }
  return {
    brand: { ...DEFAULT_STORE_SETTINGS.brand, ...(partial.brand || {}) },
    header: {
      ...DEFAULT_STORE_SETTINGS.header,
      ...(partial.header || {}),
      navLinks: Array.isArray(partial.header?.navLinks)
        ? partial.header.navLinks.map((nav) => {
            const rawHref =
              nav.label?.trim().toUpperCase() === "CONTACT" &&
              nav.href === "/account/appointments"
                ? "/legal?tab=contact"
                : nav.href;
            return {
              ...nav,
              href: sanitizeStoreUrl(rawHref, "/shop"),
            };
          })
        : DEFAULT_STORE_SETTINGS.header.navLinks,
    },
    hero: {
      ...DEFAULT_STORE_SETTINGS.hero,
      ...(partial.hero || {}),
      ctaHref: sanitizeStoreUrl(
        partial.hero?.ctaHref,
        DEFAULT_STORE_SETTINGS.hero.ctaHref
      ),
      imageUrl: sanitizeStoreUrl(
        partial.hero?.imageUrl,
        DEFAULT_STORE_SETTINGS.hero.imageUrl
      ),
    },
    trustStrip: Array.isArray(partial.trustStrip)
      ? partial.trustStrip
      : DEFAULT_STORE_SETTINGS.trustStrip,
    banners: {
      bridal: {
        ...DEFAULT_STORE_SETTINGS.banners.bridal,
        ...(partial.banners?.bridal || {}),
      },
      everyday: {
        ...DEFAULT_STORE_SETTINGS.banners.everyday,
        ...(partial.banners?.everyday || {}),
      },
    },
    sections: {
      ...DEFAULT_STORE_SETTINGS.sections,
      ...(partial.sections || {}),
    },
    footer: mergedFooter,
    ateliers: Array.isArray(partial.ateliers)
      ? partial.ateliers
      : DEFAULT_STORE_SETTINGS.ateliers,
    commerce: {
      ...DEFAULT_STORE_SETTINGS.commerce,
      ...(partial.commerce || {}),
    },
    seller: {
      ...DEFAULT_STORE_SETTINGS.seller,
      ...(partial.seller || {}),
    },
  };
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const cached = await cache.get<StoreSettings>(CACHE_KEY);
  if (cached) return cached;

  const row = await prisma.storeSetting.findUnique({ where: { key: "main" } });
  let parsed: Partial<StoreSettings> | undefined;
  if (row?.valueJson) {
    try {
      parsed = JSON.parse(row.valueJson) as Partial<StoreSettings>;
    } catch {
      parsed = undefined;
    }
  }
  const merged = mergeSettings(parsed);
  await cache.set(CACHE_KEY, merged, 300);
  return merged;
}

export async function updateStoreSettings(
  next: Partial<StoreSettings>
): Promise<StoreSettings> {
  const current = await getStoreSettings();
  const merged = mergeSettings({
    ...current,
    ...next,
    brand: { ...current.brand, ...(next.brand || {}) },
    header: { ...current.header, ...(next.header || {}) },
    hero: { ...current.hero, ...(next.hero || {}) },
    banners: {
      bridal: { ...current.banners.bridal, ...(next.banners?.bridal || {}) },
      everyday: { ...current.banners.everyday, ...(next.banners?.everyday || {}) },
    },
    sections: { ...current.sections, ...(next.sections || {}) },
    footer: { ...current.footer, ...(next.footer || {}) },
    commerce: { ...current.commerce, ...(next.commerce || {}) },
    seller: { ...current.seller, ...(next.seller || {}) },
  });

  await prisma.storeSetting.upsert({
    where: { key: "main" },
    create: { key: "main", valueJson: JSON.stringify(merged) },
    update: { valueJson: JSON.stringify(merged) },
  });

  await cache.delByPrefix("store_settings:");
  return merged;
}
