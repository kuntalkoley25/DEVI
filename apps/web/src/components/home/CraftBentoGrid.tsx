"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ShieldCheck, Sparkles, Star } from "lucide-react";

function AnimatedCounter({
  target,
  decimals = 0,
  suffix = "",
  prefix = "",
}: {
  target: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(prefersReduced ? target : 0);

  useEffect(() => {
    if (!inView) return;
    if (prefersReduced) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const duration = 1200;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplay(target * eased);
      if (elapsed < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, target, prefersReduced]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString("en-IN");

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

const QUALITY_SPECS = [
  {
    id: "plating",
    label: "18K Micro-Plating Durability",
    score: 96,
    note: "Triple-micron gold electroplate tested against daily humidity.",
  },
  {
    id: "comfort",
    label: "Featherlight Ergonomic Balance",
    score: 94,
    note: "Hollow-cast bridal silhouettes engineered for 10+ hour celebrations.",
  },
  {
    id: "tarnish",
    label: "Anti-Tarnish Seal & Shield",
    score: 98,
    note: "Clear lacquer barrier preserves mirror lustre between wears.",
  },
];

const LOOKBOOK_TILES = [
  {
    title: "The Bridal Trousseau",
    eyebrow: "ROYAL KUNDAN",
    image: "/images/banner-bridal.jpg",
    href: "/shop?occasion=Bridal",
    spanClass: "md:col-span-3 lg:col-span-5",
  },
  {
    title: "Everyday Polki Glow",
    eyebrow: "FEATHERLIGHT",
    image: "/images/aura-earrings.jpg",
    href: "/shop?category=earrings",
    spanClass: "md:col-span-3 lg:col-span-4",
  },
  {
    title: "Carved Festive Kangans",
    eyebrow: "HAND-SET MEENAKARI",
    image: "/images/heritage-bangles.jpg",
    href: "/shop?category=bangles",
    spanClass: "md:col-span-6 lg:col-span-3",
  },
];

export function CraftBentoGrid({
  bridalImage,
  everydayImage,
}: {
  bridalImage?: string;
  everydayImage?: string;
}) {
  const prefersReduced = useReducedMotion();
  const ringRef = useRef<HTMLDivElement | null>(null);
  const ringInView = useInView(ringRef, { once: true, amount: 0.4 });
  const [activeSpec, setActiveSpec] = useState(QUALITY_SPECS[0].id);

  const circumference = 2 * Math.PI * 42;
  const finishRetention = 99.2;
  const ringOffset = circumference * (1 - finishRetention / 100);

  const handleCardMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  const resolvedLookbook = LOOKBOOK_TILES.map((tile, idx) => {
    if (idx === 0 && bridalImage) return { ...tile, image: bridalImage };
    if (idx === 1 && everydayImage) return { ...tile, image: everydayImage };
    return tile;
  });

  const activeSpecObj =
    QUALITY_SPECS.find((s) => s.id === activeSpec) ?? QUALITY_SPECS[0];

  return (
    <section
      aria-labelledby="craft-bento-heading"
      className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-9 sm:mb-11">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8B6D38] mb-2">
            ATELIER BENCHMARKS &bull; LOOKBOOK
          </p>
          <h2
            id="craft-bento-heading"
            className="font-serif text-3xl sm:text-4xl lg:text-[42px] text-[#1F1A14] leading-[1.12] tracking-tight"
          >
            Engineered to gleam{" "}
            <em className="italic font-normal text-[#8B6D38]">season after season.</em>
          </h2>
        </div>
        <Link
          href="/about"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold uppercase tracking-[0.14em] text-[#6E562A] hover:text-[#1F1A14] transition-colors shrink-0"
        >
          <span>KK Jewellery Craft Standard</span>
          <ArrowUpRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Top Row: Stat Metrics + Quality Progress Bars + Circular SVG Gauge */}
      <div className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-5 mb-5">
        {/* Stat Counter Trio Card */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          onPointerMove={handleCardMove}
          className="md:col-span-6 lg:col-span-5 devi-glass devi-spotlight-card rounded-3xl p-6 sm:p-7 border border-[#E6DEC8] flex flex-col justify-between gap-6"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B6D38]">
              <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
              Verified Patron Proof
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#FAF5EA] border border-[#E6DEC8] text-[10.5px] font-medium text-[#6E6356]">
              Pan-India Dispatch
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="rounded-2xl bg-white/70 border border-[#EDE6D6] p-4">
              <p className="font-serif text-2xl sm:text-[26px] text-[#1F1A14] leading-none">
                <AnimatedCounter target={10000} suffix="+" />
              </p>
              <p className="text-[11.5px] text-[#6E6356] mt-2 leading-snug">
                Orders Delivered Across India
              </p>
            </div>

            <div className="rounded-2xl bg-white/70 border border-[#EDE6D6] p-4">
              <p className="font-serif text-2xl sm:text-[26px] text-[#1F1A14] leading-none">
                <AnimatedCounter target={100} suffix="%" />
              </p>
              <p className="text-[11.5px] text-[#6E6356] mt-2 leading-snug">
                Skin-Safe &amp; Nickel-Free
              </p>
            </div>

            <div className="rounded-2xl bg-white/70 border border-[#EDE6D6] p-4">
              <p className="font-serif text-2xl sm:text-[26px] text-[#1F1A14] leading-none inline-flex items-center gap-1">
                <AnimatedCounter target={4.9} decimals={1} />
                <Star className="w-4 h-4 fill-[#C5A059] text-[#C5A059]" />
              </p>
              <p className="text-[11.5px] text-[#6E6356] mt-2 leading-snug">
                Verified Customer Rating
              </p>
            </div>
          </div>

          <p className="text-[12.5px] text-[#5B5044] leading-relaxed">
            Backed by <strong className="font-semibold text-[#1F1A14]">KK Jewellery Enterprise</strong>
            , every piece undergoes a 3-stage tarnish, clasp tension, and hypoallergenic finish inspection before velvet boxing.
          </p>
        </motion.div>

        {/* Interactive Quality Breakdown Bars */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, delay: 0.08 }}
          onPointerMove={handleCardMove}
          className="md:col-span-3 lg:col-span-4 devi-glass devi-spotlight-card rounded-3xl p-6 sm:p-7 border border-[#E6DEC8] flex flex-col justify-between gap-5"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B6D38]">
              QUALITY METRICS
            </p>
            <h3 className="font-serif text-xl text-[#1F1A14] mt-1">
              Material &amp; Finish Scorecard
            </h3>
          </div>

          <div className="space-y-3.5">
            {QUALITY_SPECS.map((spec) => {
              const selected = spec.id === activeSpec;
              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => setActiveSpec(spec.id)}
                  onMouseEnter={() => setActiveSpec(spec.id)}
                  className={`w-full text-left rounded-2xl p-3 border transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#FAF5EA]/90 border-[#C5A059]"
                      : "bg-white/60 border-[#EDE6D6] hover:border-[#D5C39C]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[12px] font-medium text-[#1F1A14] mb-2">
                    <span>{spec.label}</span>
                    <span className="tabular-nums font-semibold text-[#8B6D38]">
                      {spec.score}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#EFE7D6] overflow-hidden">
                    <motion.div
                      initial={{ width: prefersReduced ? `${spec.score}%` : "0%" }}
                      whileInView={{ width: `${spec.score}%` }}
                      viewport={{ once: true, amount: 0.4 }}
                      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full"
                      style={{
                        background:
                          "linear-gradient(90deg, #C5A059 0%, #DFBA72 60%, #8B6D38 100%)",
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-[12px] text-[#6E6356] leading-relaxed min-h-[2.4em]">
            {activeSpecObj.note}
          </p>
        </motion.div>

        {/* Animated Circular SVG Gauge Card */}
        <motion.div
          ref={ringRef}
          initial={prefersReduced ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, delay: 0.16 }}
          onPointerMove={handleCardMove}
          className="md:col-span-3 lg:col-span-3 devi-glass-warm devi-spotlight-card rounded-3xl p-6 sm:p-7 border border-[#DFD2B7] flex flex-col items-center justify-between text-center gap-4"
        >
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#8B6D38]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#9A7B3E]" />
            Tarnish Seal Rating
          </span>

          <div className="relative w-32 h-32 flex items-center justify-center my-1">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#EAE0CA"
                strokeWidth="7"
              />
              <motion.circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="url(#deviRingGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{
                  strokeDashoffset: prefersReduced ? ringOffset : circumference,
                }}
                animate={{
                  strokeDashoffset: ringInView ? ringOffset : circumference,
                }}
                transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1] }}
              />
              <defs>
                <linearGradient id="deviRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#8B6D38" />
                  <stop offset="55%" stopColor="#C5A059" />
                  <stop offset="100%" stopColor="#E6C987" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-serif text-2xl text-[#1F1A14] leading-none tabular-nums">
                99.2%
              </span>
              <span className="text-[10px] uppercase tracking-[0.14em] text-[#8B6D38] mt-1">
                Finish Lock
              </span>
            </div>
          </div>

          <p className="text-[12px] text-[#5B5044] leading-relaxed">
            Moisture-sealed gold tone tested for monsoon weddings and long-haul travel.
          </p>
        </motion.div>
      </div>

      {/* Bottom Row: Editorial Lookbook Tiles */}
      <div className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-5">
        {resolvedLookbook.map((tile, idx) => (
          <motion.div
            key={tile.title}
            initial={prefersReduced ? false : { opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: idx * 0.08 }}
            className={`${tile.spanClass} group relative rounded-3xl overflow-hidden border border-[#E6DEC8] bg-[#F5EFE4] min-h-[270px] sm:min-h-[300px] shadow-[0_12px_32px_rgba(31,26,20,0.06)]`}
          >
            <Link href={tile.href} className="block w-full h-full relative">
              <img
                src={tile.image}
                alt={tile.title}
                className="w-full h-full object-cover min-h-[270px] sm:min-h-[300px] transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div
                className="absolute inset-0 transition-opacity duration-300"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(31,26,20,0.05) 35%, rgba(31,26,20,0.72) 100%)",
                }}
              />

              {/* Persistent Editorial Title + Slide-Up Glass Pill */}
              <div className="absolute inset-x-4 bottom-4 sm:inset-x-5 sm:bottom-5 flex items-end justify-between gap-3">
                <div className="text-[#FAF7F0]">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E6C987] mb-1">
                    {tile.eyebrow}
                  </p>
                  <h3 className="font-serif text-xl sm:text-2xl leading-tight">
                    {tile.title}
                  </h3>
                </div>

                <span className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FAF7F0]/90 backdrop-blur-md border border-[#E6DEC8] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1F1A14] shadow-md transform translate-y-1 opacity-95 sm:translate-y-2 sm:opacity-90 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                  <span>Shop This Look</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#8B6D38]" />
                </span>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
