"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Gem,
  Truck,
  CreditCard,
  Headphones,
  Heart,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { BespokeModal } from "@/components/BespokeModal";
import { ProductImageSlider } from "@/components/ProductImageSlider";
import { apiFetch, formatINR } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
}

interface ProductCardItem {
  id: string;
  name: string;
  slug: string;
  primaryImage: string;
  displayPrice: number;
  purity: string;
  variants?: Array<{ mediaUrls?: string[] }>;
}

const CATEGORIES = [
  { name: "Earrings", slug: "earrings", img: "/images/aura-earrings.jpg" },
  { name: "Necklaces", slug: "necklaces", img: "/images/adora-choker-1.jpg" },
  { name: "Rings", slug: "rings", img: "/images/rosalia-ring-2.jpg" },
  { name: "Bracelets", slug: "bracelets", img: "/images/zoya-bracelet.jpg" },
  { name: "Bangles", slug: "bangles", img: "/images/heritage-bangles.jpg" },
  { name: "Anklets", slug: "anklets", img: "/images/noor-anklets.jpg" },
];

export default function HomePage() {
  const { user, refreshUser } = useAuth();
  const { settings } = useStoreSettings();
  const router = useRouter();
  const [featured, setFeatured] = useState<ProductCardItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>(
    CATEGORIES.map((c) => ({ id: c.slug, name: c.name, slug: c.slug, imageUrl: c.img }))
  );
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [bespokeOpen, setBespokeOpen] = useState(false);

  useEffect(() => {
    apiFetch<{ items: ProductCardItem[] }>("/products?featured=true&limit=4")
      .then((res) => setFeatured(res.items))
      .catch(() => {});
    apiFetch<{ categories: CategoryItem[] }>("/categories")
      .then((res) => {
        if (res.categories?.length) setCategories(res.categories);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setWishlistIds(new Set());
      return;
    }
    apiFetch<{ items: Array<{ productId: string }> }>("/wishlist")
      .then((res) => setWishlistIds(new Set(res.items.map((w) => w.productId))))
      .catch(() => {});
  }, [user]);

  const toggleWishlist = async (e: React.MouseEvent, productId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      router.push("/login");
      return;
    }
    const isSaved = wishlistIds.has(productId);
    if (isSaved) {
      await apiFetch(`/wishlist/${productId}`, { method: "DELETE" });
      setWishlistIds((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
    } else {
      await apiFetch("/wishlist", {
        method: "POST",
        body: JSON.stringify({ productId }),
      });
      setWishlistIds((prev) => new Set(prev).add(productId));
    }
    await refreshUser();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader onOpenBespoke={() => setBespokeOpen(true)} />

      <main className="flex-1">
        {/* Hero Banner matching Screenshot 6 */}
        <section className="relative overflow-hidden border-b border-[#E6DEC8] bg-[#F3ECE0]">
          <div className="max-w-[1280px] mx-auto relative min-h-[340px] sm:min-h-[380px] md:min-h-[440px] flex items-center">
            <img
              src={settings.hero.imageUrl}
              alt={`${settings.brand.name} Bridal Edit`}
              className="absolute inset-0 w-full h-full object-cover object-center md:object-right"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#F7F2E7]/92 via-[#F7F2E7]/82 to-[#F7F2E7]/35 md:to-transparent md:w-[65%]" />

            <div className="relative z-10 px-5 sm:px-10 py-10 sm:py-14 max-w-xl space-y-3.5 sm:space-y-4">
              <p className="inline-flex items-center gap-1.5 sm:gap-2 text-[10.5px] sm:text-[11px] font-semibold tracking-[0.16em] sm:tracking-[0.2em] text-[#8B6D38] uppercase">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>{settings.hero.eyebrow}</span>
                <Sparkles className="w-3 h-3 shrink-0" />
              </p>
              <h1 className="font-serif text-3xl sm:text-5xl md:text-6xl font-medium text-[#1F1A14] leading-[1.06]">
                {settings.hero.titleLine1}
                <br />
                {settings.hero.titleLine2}
              </h1>
              <p className="text-[13px] sm:text-[15px] text-[#4B4237] max-w-sm leading-relaxed">
                {settings.hero.subtitle}
              </p>
              <div className="pt-1 sm:pt-2">
                <Link
                  href={settings.hero.ctaHref || "/shop"}
                  className="devi-gold-btn inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-lg text-[13px] sm:text-[13.5px] font-semibold"
                >
                  <span>{settings.hero.ctaText}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Trust Strip */}
        <section className="border-b border-[#E6DEC8] bg-[#FAF7F0]">
          <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-3.5 sm:py-4 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 text-[11.5px] sm:text-[13px] text-[#3A3127]">
            <div className="flex items-center justify-center gap-1.5 sm:gap-2 text-center">
              <Gem className="w-4 h-4 text-[#9A7B3E] shrink-0" />
              <span>{settings.trustStrip[0] || "Anti-Tarnish Imitation Craft"}</span>
            </div>
            <div className="flex items-center justify-center gap-1.5 sm:gap-2 text-center">
              <Truck className="w-4 h-4 text-[#9A7B3E] shrink-0" />
              <span>{settings.trustStrip[1] || "Insured Nationwide Shipping"}</span>
            </div>
            <div className="flex items-center justify-center gap-1.5 sm:gap-2 text-center">
              <CreditCard className="w-4 h-4 text-[#9A7B3E] shrink-0" />
              <span>{settings.trustStrip[2] || "Secure Payments"}</span>
            </div>
            <button
              type="button"
              onClick={() => setBespokeOpen(true)}
              className="flex items-center justify-center gap-1.5 sm:gap-2 hover:text-[#8B6D38] cursor-pointer text-center"
            >
              <Headphones className="w-4 h-4 text-[#9A7B3E] shrink-0" />
              <span>{settings.trustStrip[3] || "Private Consultation"}</span>
            </button>
          </div>
        </section>

        {/* Shop by Category */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 sm:py-12">
          <h2 className="font-serif text-2xl sm:text-3xl text-center font-medium text-[#1F1A14]">
            {settings.sections.shopByCategoryTitle}
          </h2>

          <div className="mt-6 sm:mt-8 grid grid-cols-3 sm:grid-cols-4 md:flex md:flex-wrap md:items-center md:justify-center gap-4 sm:gap-7 lg:gap-9">
            {categories.slice(0, 6).map((cat) => (
              <Link
                key={cat.slug}
                href={`/shop?category=${cat.slug}`}
                className="group flex flex-col items-center gap-2 sm:gap-2.5 text-center"
              >
                <div className="w-20 h-20 sm:w-24 sm:h-24 md:w-26 md:h-26 rounded-full bg-[#F6F1E6] border border-[#D4C3A3] p-2 sm:p-2.5 flex items-center justify-center overflow-hidden group-hover:border-[#9A7B3E] group-hover:shadow-md transition-all">
                  <img
                    src={cat.imageUrl || "/images/adora-choker-1.jpg"}
                    alt={cat.name}
                    className="w-full h-full object-cover rounded-full"
                  />
                </div>
                <span className="text-xs sm:text-[13px] font-medium text-[#2A231B] group-hover:text-[#8B6D38]">
                  {cat.name}
                </span>
              </Link>
            ))}

            <Link
              href="/shop"
              className="group flex flex-col items-center gap-2 sm:gap-2.5 text-center col-span-3 sm:col-span-1"
            >
              <div className="w-20 h-20 sm:w-24 sm:h-24 md:w-26 md:h-26 rounded-full bg-[#F6F1E6] border border-[#D4C3A3] p-2 sm:p-2.5 flex items-center justify-center overflow-hidden group-hover:border-[#9A7B3E] group-hover:shadow-md transition-all">
                <img
                  src="/images/maharani-mangalsutra.jpg"
                  alt="View All"
                  className="w-full h-full object-cover rounded-full"
                />
              </div>
              <span className="inline-flex items-center gap-1 text-xs sm:text-[13px] font-medium text-[#2A231B] group-hover:text-[#8B6D38]">
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>

          {/* Editorial Split Banners */}
          <div className="mt-10 sm:mt-12 grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            <Link
              href={settings.banners.bridal.href || "/shop?occasion=Bridal"}
              className="group relative overflow-hidden rounded-xl border border-[#DED4BE] bg-[#F5F0E6] min-h-[190px] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between"
            >
              <div className="relative z-10 p-5 sm:p-7 sm:max-w-[56%] space-y-2">
                <p className="text-[12px] font-bold tracking-[0.1em] text-[#1F1A14] uppercase">
                  {settings.banners.bridal.title}
                </p>
                <p className="text-xs sm:text-[13px] text-[#5B5044] leading-relaxed">
                  {settings.banners.bridal.subtitle}
                </p>
                <span className="inline-flex items-center gap-1.5 pt-1 sm:pt-2 text-[13px] font-medium text-[#6E5629] group-hover:translate-x-1 transition-transform">
                  <span>{settings.banners.bridal.ctaText}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
              <img
                src={settings.banners.bridal.imageUrl}
                alt={settings.banners.bridal.title}
                className="w-full h-44 sm:w-[46%] sm:h-[200px] object-cover object-center shrink-0"
              />
            </Link>

            <Link
              href={settings.banners.everyday.href || "/shop?occasion=Everyday+Luxury"}
              className="group relative overflow-hidden rounded-xl border border-[#DED4BE] bg-[#F5F0E6] min-h-[190px] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between"
            >
              <div className="relative z-10 p-5 sm:p-7 sm:max-w-[56%] space-y-2">
                <p className="text-[12px] font-bold tracking-[0.1em] text-[#1F1A14] uppercase">
                  {settings.banners.everyday.title}
                </p>
                <p className="text-xs sm:text-[13px] text-[#5B5044] leading-relaxed">
                  {settings.banners.everyday.subtitle}
                </p>
                <span className="inline-flex items-center gap-1.5 pt-1 sm:pt-2 text-[13px] font-medium text-[#6E5629] group-hover:translate-x-1 transition-transform">
                  <span>{settings.banners.everyday.ctaText}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
              <img
                src={settings.banners.everyday.imageUrl}
                alt={settings.banners.everyday.title}
                className="w-full h-44 sm:w-[46%] sm:h-[200px] object-cover object-center shrink-0"
              />
            </Link>
          </div>
        </section>

        {/* Featured Collection */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-12">
          <div className="flex items-center justify-center gap-4 mb-6 sm:mb-8">
            <span className="hidden sm:block h-[1px] flex-1 max-w-[260px] bg-[#E2D8C3]" />
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#1F1A14] inline-flex items-center justify-center text-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C5A059] shrink-0" />
              <span>{settings.sections.featuredCollectionTitle}</span>
              <Sparkles className="w-4 h-4 text-[#C5A059] shrink-0" />
            </h2>
            <span className="hidden sm:block h-[1px] flex-1 max-w-[260px] bg-[#E2D8C3]" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {featured.map((item, idx) => {
              const saved = wishlistIds.has(item.id);
              const gallery =
                item.variants?.[0]?.mediaUrls && item.variants[0].mediaUrls.length > 0
                  ? item.variants[0].mediaUrls
                  : [item.primaryImage];
              return (
                <Link
                  key={item.id}
                  href={`/products/${item.slug}`}
                  className="group block"
                >
                  <div className="relative aspect-square rounded-xl bg-[#F5F0E6] border border-[#EAE1CE] overflow-hidden">
                    <ProductImageSlider
                      images={gallery}
                      alt={item.name}
                      initialDelayMs={idx * 450}
                    />
                    <button
                      type="button"
                      onClick={(e) => toggleWishlist(e, item.id)}
                      aria-label="Save to wishlist"
                      className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/85 backdrop-blur-xs flex items-center justify-center border border-[#E6DEC8] hover:bg-white cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          saved
                            ? "fill-[#8B6D38] text-[#8B6D38]"
                            : "text-[#6E6356]"
                        }`}
                      />
                    </button>
                  </div>
                  <div className="mt-3 space-y-0.5">
                    <h3 className="text-[14px] font-medium text-[#1F1A14] group-hover:text-[#8B6D38] line-clamp-1">
                      {item.name}
                    </h3>
                    <p className="text-[14px] font-semibold text-[#3A3127]">
                      {formatINR(item.displayPrice)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      <StorefrontFooter />
      <BespokeModal open={bespokeOpen} onClose={() => setBespokeOpen(false)} />
    </div>
  );
}
