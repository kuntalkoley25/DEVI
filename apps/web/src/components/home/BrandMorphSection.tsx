"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

export function BrandMorphSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const morphBoxRef = useRef<HTMLDivElement | null>(null);
  const storyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const box = morphBoxRef.current;
    const story = storyRef.current;
    if (!section || !box || !story) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top 80%",
          end: "center 35%",
          scrub: 0.7,
        },
      });

      tl.fromTo(
        box,
        {
          scale: 1.08,
          borderRadius: "0px",
          width: "100%",
        },
        {
          scale: 1,
          borderRadius: "28px",
          width: "112px",
          ease: "power2.out",
        }
      ).fromTo(
        story,
        { opacity: 0.15, y: 24 },
        { opacity: 1, y: 0, ease: "power2.out" },
        "<0.25"
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 py-14 sm:py-20"
    >
      <div className="devi-glass-warm rounded-3xl p-7 sm:p-12 border border-[#DFCEAD] text-center flex flex-col items-center gap-6 overflow-hidden">
        {/* Scroll-Scrubbed Morphing Brand Emblem */}
        <div
          ref={morphBoxRef}
          className="h-28 mx-auto border-[1.5px] border-[#C5A059] flex items-center justify-center p-3 shadow-[0_14px_34px_rgba(31,26,20,0.1)] overflow-hidden"
          style={{
            width: "112px",
            borderRadius: "28px",
            background:
              "linear-gradient(145deg, #FFFDF8 0%, #F7EFE0 55%, #EFE3C8 100%)",
          }}
        >
          <img
            src="/images/devi-logo-full.png"
            alt="DEVI Jewellery Brand Logo"
            className="w-20 h-20 object-contain select-none pointer-events-none"
          />
        </div>

        {/* Editorial Brand Story */}
        <div ref={storyRef} className="max-w-2xl space-y-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#8B6D38]">
            A HOUSE OF KK JEWELLERY ENTERPRISE
          </p>
          <h2 className="font-serif text-3xl sm:text-5xl font-medium text-[#1F1A14] leading-tight">
            Heirloom silhouettes,{" "}
            <span className="italic text-[#8B6D38] font-normal">
              modern weightlessness.
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-[#5B5044] leading-relaxed">
            Every DEVI creation bridges artisanal Jaipur Kundan &amp; Mumbai plating mastery with everyday wearability—finished in hypoallergenic brass and sealed against humidity so bridal elegance travels seamlessly with you.
          </p>
          <div className="pt-2">
            <Link
              href="/about"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B6D38] hover:underline"
            >
              <span>Read the KK Jewellery Story</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
