"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Award, Building2, Gem, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { useStoreSettings } from "@/context/StoreSettingsContext";

export default function AboutPage() {
  const { settings } = useStoreSettings();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader />

      <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
        {/* Hero / Intro */}
        <section className="devi-soft-card p-6 sm:p-10 space-y-4">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8B6D38]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>About {settings.brand.name} • Powered by KK Jewellery Enterprise</span>
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-medium text-[#1F1A14] leading-tight max-w-3xl">
            Handcrafted Imitation Jewellery, Powered by KK Jewellery Enterprise.
          </h1>
          <p className="text-sm sm:text-base text-[#4B4237] leading-relaxed max-w-3xl">
            {settings.footer.aboutText}
          </p>
        </section>

        {/* Sub-brand & Parent Enterprise */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
          <div className="md:col-span-7 devi-card p-6 sm:p-8 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8B6D38]">
              <Building2 className="w-4 h-4" />
              <span>Our Heritage &amp; Enterprise</span>
            </div>
            <h2 className="font-serif text-2xl font-medium text-[#1F1A14]">
              An Online Retail Sub-Brand of KK Jewellery Enterprise
            </h2>
            <p className="text-sm text-[#4B4237] leading-relaxed">
              {settings.brand.name} is the dedicated online store and digital sub-brand powered by{" "}
              <strong className="text-[#1F1A14]">KK Jewellery Enterprise</strong>. Built to bring
              atelier-grade bridal, festive, and everyday imitation jewellery directly to discerning
              customers online, every piece balances classic Indian craftsmanship with modern,
              skin-safe finishing.
            </p>
            <p className="text-sm text-[#4B4237] leading-relaxed">
              From mirror-cut faux Kundan and Polki chokers to American Diamond (CZ) sets and
              1-gram micro gold-plated heirlooms, our collections are curated for weddings,
              celebrations, and effortless everyday luxury.
            </p>
          </div>

          <div className="md:col-span-5 devi-card p-6 sm:p-8 flex flex-col justify-between space-y-5 bg-[#FDFBF7]">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8B6D38]">
                <Award className="w-4 h-4" />
                <span>Our Craft Standards</span>
              </div>
              <ul className="space-y-3 text-xs sm:text-sm text-[#4B4237]">
                <li className="flex items-start gap-2.5">
                  <Gem className="w-4 h-4 text-[#8B6D38] shrink-0 mt-0.5" />
                  <span>
                    Lead-free, nickel-free alloy &amp; brass bases finished with anti-tarnish lacquer
                    coating.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#8B6D38] shrink-0 mt-0.5" />
                  <span>{settings.commerce.warrantyText}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Truck className="w-4 h-4 text-[#8B6D38] shrink-0 mt-0.5" />
                  <span>
                    Insured nationwide shipping across India in tamper-evident packaging with OTP
                    handover verification.
                  </span>
                </li>
              </ul>
            </div>

            <div className="pt-2 border-t border-[#EDE6D6] flex flex-wrap gap-3">
              <Link
                href="/shop"
                className="devi-gold-btn px-5 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Explore Collections</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/legal?tab=contact"
                className="px-5 py-2.5 rounded-lg text-xs font-semibold border border-[#DED4BE] bg-white text-[#1F1A14] hover:border-[#C5A059] transition-colors"
              >
                Contact Concierge
              </Link>
            </div>
          </div>
        </section>
      </main>

      <StorefrontFooter />
    </div>
  );
}
