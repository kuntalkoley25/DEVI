"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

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

interface StoreSettingsContextValue {
  settings: StoreSettings;
  refreshStoreSettings: () => Promise<void>;
}

const StoreSettingsContext = createContext<StoreSettingsContextValue>({
  settings: DEFAULT_STORE_SETTINGS,
  refreshStoreSettings: async () => {},
});

export function StoreSettingsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  const refreshStoreSettings = useCallback(async () => {
    try {
      const res = await apiFetch<{ settings: StoreSettings }>("/store-settings");
      if (res?.settings) {
        const normalizedNavLinks = Array.isArray(res.settings.header?.navLinks)
          ? res.settings.header.navLinks.map((nav) =>
              nav.label.trim().toUpperCase() === "CONTACT" &&
              nav.href === "/account/appointments"
                ? { ...nav, href: "/legal?tab=contact" }
                : nav
            )
          : res.settings.header?.navLinks;
        setSettings({
          ...res.settings,
          header: {
            ...res.settings.header,
            navLinks: normalizedNavLinks,
          },
        });
      }
    } catch {
      // keep defaults if offline
    }
  }, []);

  useEffect(() => {
    void refreshStoreSettings();
  }, [refreshStoreSettings]);

  return (
    <StoreSettingsContext.Provider value={{ settings, refreshStoreSettings }}>
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings() {
  return useContext(StoreSettingsContext);
}
