"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { AmbientSilkCanvas } from "@/components/home/AmbientSilkCanvas";
import { HeroShowcase } from "@/components/home/HeroShowcase";
import { CategoryStrip, CategoryTile } from "@/components/home/CategoryStrip";
import { BrandMorphSection } from "@/components/home/BrandMorphSection";
import { CraftBentoGrid } from "@/components/home/CraftBentoGrid";
import {
  BudgetCuratorSection,
  CuratedProductItem,
} from "@/components/home/BudgetCuratorSection";
import { VipDropCta } from "@/components/home/VipDropCta";
import { useAuth } from "@/context/AuthContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { apiFetch } from "@/lib/api";

const FALLBACK_CATEGORIES: CategoryTile[] = [
  {
    id: "cat-necklaces",
    name: "Necklaces",
    slug: "necklaces",
    imageUrl: "/images/adora-choker-1.jpg",
  },
  {
    id: "cat-earrings",
    name: "Earrings",
    slug: "earrings",
    imageUrl: "/images/aura-earrings.jpg",
  },
  {
    id: "cat-bangles",
    name: "Bangles",
    slug: "bangles",
    imageUrl: "/images/heritage-bangles.jpg",
  },
  {
    id: "cat-rings",
    name: "Rings",
    slug: "rings",
    imageUrl: "/images/rosalia-ring-2.jpg",
  },
  {
    id: "cat-bridal",
    name: "Bridal",
    slug: "bridal",
    imageUrl: "/images/banner-bridal.jpg",
  },
  {
    id: "cat-festive",
    name: "Festive",
    slug: "festive",
    imageUrl: "/images/maharani-mangalsutra.jpg",
  },
];

export default function HomePage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const { settings } = useStoreSettings();

  const [products, setProducts] = useState<CuratedProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryTile[]>(FALLBACK_CATEGORIES);
  const [wishlistedIds, setWishlistedIds] = useState<string[]>([]);
  const [addingVariantId, setAddingVariantId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    setTimeout(() => {
      setToastMsg((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<{ items: CuratedProductItem[] }>("/products?limit=24")
      .then((res) => {
        if (active && Array.isArray(res.items) && res.items.length > 0) {
          setProducts(res.items);
        }
      })
      .catch(() => {});

    apiFetch<CategoryTile[]>("/categories")
      .then((cats) => {
        if (active && Array.isArray(cats) && cats.length > 0) {
          setCategories(cats);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setWishlistedIds([]);
      return;
    }
    let active = true;
    apiFetch<Array<{ productId: string }>>("/wishlist")
      .then((items) => {
        if (active && Array.isArray(items)) {
          setWishlistedIds(items.map((w) => w.productId));
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user]);

  const heroProduct = useMemo(() => {
    if (products.length === 0) return null;
    const pick = products[0];
    return {
      id: pick.id,
      name: pick.name,
      slug: pick.slug,
      primaryImage: pick.primaryImage,
      displayPrice: pick.displayPrice,
      purity: pick.purity,
      variantId: pick.variants?.[0]?.id,
    };
  }, [products]);

  const handleQuickAdd = async (variantId: string) => {
    if (!user) {
      router.push("/login?next=/");
      return;
    }
    setAddingVariantId(variantId);
    try {
      await apiFetch("/cart/items", {
        method: "POST",
        body: JSON.stringify({ variantId, quantity: 1 }),
      });
      await refreshUser();
      showToast("Added to your shopping bag.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not add to bag.");
    } finally {
      setAddingVariantId(null);
    }
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!user) {
      router.push("/login?next=/");
      return;
    }
    const alreadySaved = wishlistedIds.includes(productId);
    try {
      if (alreadySaved) {
        await apiFetch(`/wishlist/${productId}`, { method: "DELETE" });
        setWishlistedIds((prev) => prev.filter((id) => id !== productId));
        showToast("Removed from wishlist.");
      } else {
        await apiFetch("/wishlist", {
          method: "POST",
          body: JSON.stringify({ productId }),
        });
        setWishlistedIds((prev) => [...prev, productId]);
        showToast("Saved to your wishlist.");
      }
    } catch {
      showToast("Unable to update wishlist right now.");
    }
  };

  return (
    <div className="relative min-h-screen bg-[#FAF7F0] text-[#1F1A14] flex flex-col">
      {/* Section 1: Fixed Flowing Gold Silk Ribbon Ambient Canvas */}
      <AmbientSilkCanvas />

      {/* Section 2: Sticky Compacting Glassmorphic Header */}
      <StorefrontHeader />

      <main className="relative z-10 flex-1">
        {/* Section 3: Asymmetric Split Hero Showcase */}
        <HeroShowcase
          eyebrow={settings.hero.eyebrow}
          subtitle={settings.hero.subtitle}
          ctaText={settings.hero.ctaText}
          ctaHref={settings.hero.ctaHref}
          heroImageUrl={settings.hero.imageUrl}
          heroProduct={heroProduct}
          onQuickAdd={handleQuickAdd}
        />

        {/* Section 4: Staggered Glassmorphic Category Strip */}
        <CategoryStrip
          title={settings.sections.shopByCategoryTitle}
          categories={categories}
        />

        {/* Section 5: GSAP Scroll-Scrubbed Brand Morph Transition */}
        <BrandMorphSection />

        {/* Section 6: Craftsmanship & Lookbook Bento Grid */}
        <CraftBentoGrid
          bridalImage={settings.banners.bridal.imageUrl}
          everydayImage={settings.banners.everyday.imageUrl}
        />

        {/* Section 7: Interactive Budget Curator Slider + Live Morphing Grid */}
        <BudgetCuratorSection
          products={products}
          wishlistedIds={wishlistedIds}
          onToggleWishlist={handleToggleWishlist}
          onQuickAdd={handleQuickAdd}
          addingVariantId={addingVariantId}
        />

        {/* Section 8 (Part 1): High-Contrast VIP Drop CTA */}
        <VipDropCta
          title={settings.footer.newsletterTitle}
          subtitle={settings.footer.newsletterSubtitle}
        />
      </main>

      {/* Section 8 (Part 2): Structured Editorial Footer */}
      <StorefrontFooter />

      {/* Subtle Glass Feedback Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#1F1A14]/95 text-[#FAF7F0] border border-[#C5A059]/45 text-xs font-medium shadow-xl backdrop-blur-md"
        >
          <CheckCircle2 className="w-4 h-4 text-[#E6C987]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
