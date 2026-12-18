"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Check, Play, ShoppingBag, Sparkles, X } from "lucide-react";
import { formatINR } from "@/lib/api";

interface HeroProduct {
  id: string;
  name: string;
  slug: string;
  primaryImage: string;
  displayPrice: number;
  purity?: string;
  variantId?: string;
}

interface HeroShowcaseProps {
  eyebrow: string;
  subtitle: string;
  ctaText: string;
  ctaHref: string;
  heroImageUrl: string;
  heroProduct: HeroProduct | null;
  onQuickAdd: (variantId: string) => Promise<void>;
}

const CALLOUTS = [
  {
    label: "Hypoallergenic",
    detail: "Nickel & lead-free alloy",
    posClass: "-left-3 sm:-left-6 top-10",
    delay: 0.25,
  },
  {
    label: "Hand-Set Stones",
    detail: "Mirror-cut Kundan & CZ",
    posClass: "-right-2 sm:-right-5 top-1/3",
    delay: 0.4,
  },
  {
    label: "Water-Resistant",
    detail: "Anti-tarnish micro coat",
    posClass: "left-4 sm:-left-4 bottom-20",
    delay: 0.55,
  },
];

export function HeroShowcase({
  eyebrow,
  subtitle,
  ctaText,
  ctaHref,
  heroImageUrl,
  heroProduct,
  onQuickAdd,
}: HeroShowcaseProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [lookbookOpen, setLookbookOpen] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window !== "undefined") {
      if (
        window.matchMedia("(pointer: coarse)").matches ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 8, ry: x * 10 });
  };

  const handleQuickAddClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!heroProduct?.variantId) return;
    setAdding(true);
    try {
      await onQuickAdd(heroProduct.variantId);
      setAdded(true);
      setTimeout(() => setAdded(false), 2600);
    } finally {
      setAdding(false);
    }
  };

  const showcaseImage = heroProduct?.primaryImage || heroImageUrl || "/images/adora-choker-1.jpg";
  const showcaseTitle = heroProduct?.name || "Adora Bridal Kundan Choker Set";
  const showcaseHref = heroProduct ? `/products/${heroProduct.slug}` : "/shop";

  return (
    <section className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-12 sm:pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Column: Editorial Typography & CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 space-y-5"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full devi-glass-warm text-[10.5px] sm:text-[11px] font-semibold tracking-[0.18em] text-[#8B6D38] uppercase">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#C5A059] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#8B6D38]" />
            </span>
            <span>{eyebrow || "ANTI-TARNISH • 18K GOLD-PLATED"}</span>
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl lg:text-[58px] font-medium text-[#1F1A14] leading-[1.04] tracking-tight">
            Crafted to shine{" "}
            <span className="italic text-[#8B6D38] font-normal">effortlessly.</span>
          </h1>

          <p className="text-sm sm:text-[15.5px] text-[#5B5044] max-w-lg leading-relaxed">
            {subtitle ||
              "Featherlight bridal Kundan, Faux Polki, and AD creations finished with micro-gold anti-tarnish seals by KK Jewellery Enterprise."}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href={ctaHref || "/shop"}
              className="devi-gold-btn inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs sm:text-[13px] font-semibold shadow-sm"
            >
              <span>{ctaText || "Explore Collection"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() => setLookbookOpen(true)}
              className="devi-glass inline-flex items-center gap-2 px-5 py-3 rounded-full text-xs sm:text-[13px] font-semibold text-[#1F1A14] hover:border-[#8B6D38] transition-colors cursor-pointer"
            >
              <span className="w-5 h-5 rounded-full bg-[#EFE4CE] flex items-center justify-center">
                <Play className="w-2.5 h-2.5 fill-[#8B6D38] text-[#8B6D38] ml-0.5" />
              </span>
              <span>Watch Lookbook</span>
            </button>
          </div>

          <p className="text-[11px] font-medium tracking-wider uppercase text-[#6E6356] pt-1">
            Anti-Tarnish Seal • Insured Pan-India Delivery • COD &amp; Easy Returns
          </p>
        </motion.div>

        {/* Right Column: Floating Glassmorphic Showcase Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 flex justify-center lg:justify-end"
        >
          <div
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
            className="relative w-full max-w-[440px]"
            style={{ perspective: "1000px" }}
          >
            <motion.div
              animate={{ y: [0, -7, 0] }}
              transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
              style={{
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                transition: "transform 0.18s ease-out",
              }}
              className="devi-glass rounded-[24px] p-3.5 sm:p-4 relative"
            >
              <Link href={showcaseHref} className="group block relative rounded-[18px] overflow-hidden aspect-[4/4.3] bg-[#F3ECE0]">
                <img
                  src={showcaseImage}
                  alt={showcaseTitle}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#1F1A14]/75 via-[#1F1A14]/25 to-transparent" />

                {/* Bottom Card Bar with Hover Quick-Add */}
                <div className="absolute inset-x-3.5 bottom-3.5 flex items-end justify-between gap-2 text-[#FAF7F0]">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold tracking-[0.16em] uppercase text-[#E6C783]">
                      {heroProduct?.purity || "1G MICRO GOLD-PLATED"}
                    </p>
                    <p className="font-serif text-lg sm:text-xl leading-tight truncate">
                      {showcaseTitle}
                    </p>
                    {heroProduct?.displayPrice && (
                      <p className="text-xs font-semibold text-[#F5EAD4] tabular-nums mt-0.5">
                        {formatINR(heroProduct.displayPrice)}
                      </p>
                    )}
                  </div>

                  {heroProduct?.variantId ? (
                    <button
                      type="button"
                      disabled={adding}
                      onClick={handleQuickAddClick}
                      className="shrink-0 devi-gold-btn px-3.5 py-2 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                    >
                      {added ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Added</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{adding ? "..." : "Quick Add"}</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="shrink-0 px-3 py-1.5 rounded-full bg-white/90 text-[#1F1A14] text-[11px] font-semibold">
                      View Piece →
                    </span>
                  )}
                </div>
              </Link>
            </motion.div>

            {/* Floating Craftsmanship Callout Nodes */}
            {CALLOUTS.map((node) => (
              <motion.div
                key={node.label}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45, delay: node.delay }}
                className={`hidden sm:flex absolute ${node.posClass} z-20 devi-glass-warm rounded-full px-3 py-1.5 items-center gap-2 shadow-lg`}
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#C5A059] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#8B6D38]" />
                </span>
                <div className="leading-none">
                  <p className="text-[11px] font-bold text-[#1F1A14]">{node.label}</p>
                  <p className="text-[9.5px] text-[#6E6356] mt-0.5">{node.detail}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Lookbook Modal */}
      {lookbookOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="DEVI Bridal & Festive Lookbook"
          onClick={() => setLookbookOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#FAF7F0] border border-[#D4C3A3] rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-[#E6DEC8] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#8B6D38]" />
                <h3 className="font-serif text-xl font-medium text-[#1F1A14]">
                  DEVI Editorial Lookbook • Festive 2026
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLookbookOpen(false)}
                aria-label="Close lookbook"
                className="p-1.5 rounded-full hover:bg-[#EFE8DA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { title: "The Bridal Choker Edit", img: "/images/adora-choker-1.jpg", href: "/shop?occasion=Bridal" },
                { title: "Faux Polki Heritage", img: "/images/heritage-bangles.jpg", href: "/shop?category=bangles" },
                { title: "AD Solitaire Glow", img: "/images/aura-earrings.jpg", href: "/shop?category=earrings" },
              ].map((card) => (
                <Link
                  key={card.title}
                  href={card.href}
                  onClick={() => setLookbookOpen(false)}
                  className="group relative rounded-xl overflow-hidden aspect-[4/5] border border-[#E6DEC8]"
                >
                  <img
                    src={card.img}
                    alt={card.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#1F1A14]/85 to-transparent text-[#FAF7F0]">
                    <p className="font-serif text-sm font-medium">{card.title}</p>
                    <p className="text-[10px] text-[#E6C783]">Explore Look →</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
