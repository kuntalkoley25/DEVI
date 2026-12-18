"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Heart, ShoppingBag, SlidersHorizontal } from "lucide-react";
import { ProductImageSlider } from "@/components/ProductImageSlider";

export interface CuratedProductItem {
  id: string;
  name: string;
  slug: string;
  primaryImage: string;
  displayPrice: number;
  purity: string;
  category?: { name: string; slug: string };
  variants?: Array<{ id?: string; mediaUrls?: string[]; grossWeightG?: number }>;
}

const SLIDER_MIN = 299;
const SLIDER_MAX = 4999;

const BUDGET_PRESETS = [
  { label: "Under ₹999", value: 999 },
  { label: "Under ₹1,999", value: 1999 },
  { label: "Under ₹3,499", value: 3499 },
  { label: "Full Edit (₹4,999)", value: 4999 },
];

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function BudgetCuratorSection({
  products,
  wishlistedIds,
  onToggleWishlist,
  onQuickAdd,
  addingVariantId,
}: {
  products: CuratedProductItem[];
  wishlistedIds: string[];
  onToggleWishlist: (productId: string) => void;
  onQuickAdd?: (variantId: string) => void;
  addingVariantId?: string | null;
}) {
  const prefersReduced = useReducedMotion();
  const [maxBudget, setMaxBudget] = useState<number>(3499);

  const sliderProgress =
    ((maxBudget - SLIDER_MIN) / (SLIDER_MAX - SLIDER_MIN)) * 100;

  const filteredProducts = useMemo(() => {
    const withinBudget = products.filter((p) => p.displayPrice <= maxBudget);
    const pool =
      withinBudget.length > 0
        ? withinBudget
        : [...products].sort((a, b) => a.displayPrice - b.displayPrice);
    return pool.slice(0, 4);
  }, [products, maxBudget]);

  const totalUnderCap = useMemo(
    () => products.filter((p) => p.displayPrice <= maxBudget).length,
    [products, maxBudget]
  );

  const handleCardMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <section
      aria-labelledby="budget-curator-heading"
      className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20"
    >
      <div className="devi-glass-warm rounded-[28px] border border-[#DFD2B7] p-6 sm:p-9 lg:p-10 shadow-[0_20px_54px_rgba(31,26,20,0.06)]">
        {/* Header + Live Budget Summary Pill */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8B6D38] mb-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#C5A059]" />
              INTERACTIVE CURATOR &bull; TRANSPARENT PRICING
            </p>
            <h2
              id="budget-curator-heading"
              className="font-serif text-3xl sm:text-4xl text-[#1F1A14] leading-tight"
            >
              Shop by{" "}
              <em className="italic font-normal text-[#8B6D38]">budget &amp; set.</em>
            </h2>
            <p className="text-[13.5px] text-[#5B5044] mt-2 max-w-xl">
              Slide to set your comfort ceiling — handcrafted imitation sets &amp; gift-ready pieces filter instantaneously below.
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-3 self-start lg:self-end rounded-2xl bg-white/85 border border-[#E6DEC8] px-4 py-3 shadow-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C5A059]" />
            <span className="text-[13px] font-medium text-[#1F1A14] tabular-nums">
              Up to{" "}
              <strong className="font-semibold text-[#8B6D38]">
                {formatInr(maxBudget)}
              </strong>
            </span>
            <span className="text-[#C8B998]">&bull;</span>
            <span className="text-[12.5px] text-[#6E6356] tabular-nums">
              {totalUnderCap > 0
                ? `${totalUnderCap} piece${totalUnderCap === 1 ? "" : "s"} in range`
                : "Closest starter edit shown"}
            </span>
          </div>
        </div>

        {/* Tactile Gold Range Slider + Quick Preset Pills */}
        <div className="rounded-2xl bg-white/80 border border-[#EDE6D6] p-5 sm:p-6 mb-8">
          <div className="flex items-center justify-between text-[11.5px] font-medium text-[#6E6356] tabular-nums mb-3">
            <span>{formatInr(SLIDER_MIN)}</span>
            <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#8B6D38]">
              Budget Ceiling: {formatInr(maxBudget)}
            </span>
            <span>{formatInr(SLIDER_MAX)}+</span>
          </div>

          <input
            type="range"
            min={SLIDER_MIN}
            max={SLIDER_MAX}
            step={50}
            value={maxBudget}
            onChange={(e) => setMaxBudget(Number(e.target.value))}
            aria-label="Filter curated jewelry by maximum budget"
            className="devi-range-slider w-full cursor-pointer"
            style={{
              background: `linear-gradient(90deg, #C5A059 0%, #8B6D38 ${sliderProgress}%, #EAE1CE ${sliderProgress}%, #EAE1CE 100%)`,
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
            <div className="flex flex-wrap items-center gap-2">
              {BUDGET_PRESETS.map((preset) => {
                const active = maxBudget === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setMaxBudget(preset.value)}
                    className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer border ${
                      active
                        ? "bg-[#1F1A14] text-[#FAF7F0] border-[#1F1A14] shadow-xs"
                        : "bg-[#FAF7F0] text-[#5B5044] border-[#E6DEC8] hover:border-[#C5A059] hover:text-[#1F1A14]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <Link
              href={`/shop?maxPrice=${maxBudget}`}
              className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#8B6D38] hover:text-[#1F1A14] transition-colors"
            >
              <span>View all under {formatInr(maxBudget)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Morphing Curated Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl bg-white/70 border border-[#EDE6D6] p-10 text-center text-[#6E6356] text-sm">
            Loading curated atelier editions...
          </div>
        ) : (
          <motion.div
            layout={!prefersReduced}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
          >
            <AnimatePresence mode="popLayout">
              {filteredProducts.map((item, idx) => {
                const isWished = wishlistedIds.includes(item.id);
                const variantImages = item.variants?.[0]?.mediaUrls || [];
                const sliderImages =
                  variantImages.length > 0
                    ? variantImages
                    : [item.primaryImage || "/images/adora-choker-1.jpg"];
                const firstVariantId = item.variants?.[0]?.id;

                return (
                  <motion.article
                    key={item.id}
                    layout={!prefersReduced}
                    initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    onPointerMove={handleCardMove}
                    className="group relative devi-glass devi-spotlight-card rounded-2xl border border-[#E6DEC8] overflow-hidden flex flex-col justify-between bg-white/85"
                  >
                    <div className="relative aspect-square bg-[#F5EFE4] overflow-hidden">
                      <Link href={`/product/${item.slug}`} className="block w-full h-full">
                        <ProductImageSlider
                          images={sliderImages}
                          alt={item.name}
                          intervalMs={3400}
                          initialDelayMs={idx * 650}
                        />
                      </Link>

                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#FAF7F0]/90 backdrop-blur-sm border border-[#E6DEC8] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8B6D38]">
                        {item.category?.name || item.purity}
                      </span>

                      <button
                        type="button"
                        onClick={() => onToggleWishlist(item.id)}
                        aria-label={isWished ? "Remove from wishlist" : "Add to wishlist"}
                        className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-[#FAF7F0]/92 backdrop-blur-sm border border-[#E6DEC8] flex items-center justify-center text-[#3A3127] hover:border-[#C5A059] transition-colors cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            isWished ? "fill-[#8A1C24] text-[#8A1C24]" : "text-[#5B5044]"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <p className="text-[10.5px] uppercase tracking-[0.16em] text-[#8B6D38]">
                          {item.purity}
                        </p>
                        <Link href={`/product/${item.slug}`}>
                          <h3 className="font-serif text-[17px] text-[#1F1A14] leading-snug mt-0.5 group-hover:text-[#8B6D38] transition-colors line-clamp-1">
                            {item.name}
                          </h3>
                        </Link>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFE7D6]">
                        <span className="text-[16px] font-semibold text-[#1F1A14] tabular-nums">
                          {formatInr(item.displayPrice)}
                        </span>

                        {onQuickAdd && firstVariantId ? (
                          <button
                            type="button"
                            disabled={addingVariantId === firstVariantId}
                            onClick={() => onQuickAdd(firstVariantId)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF5EA] border border-[#DFD2B7] text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6E562A] hover:bg-[#1F1A14] hover:text-[#FAF7F0] hover:border-[#1F1A14] transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>
                              {addingVariantId === firstVariantId ? "Adding..." : "Add"}
                            </span>
                          </button>
                        ) : (
                          <Link
                            href={`/product/${item.slug}`}
                            className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#8B6D38] hover:text-[#1F1A14]"
                          >
                            Inspect &rarr;
                          </Link>
                        )}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </section>
  );
}
