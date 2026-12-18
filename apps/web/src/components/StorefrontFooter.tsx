"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { DeviLogo } from "./DeviLogo";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { usePrivacyConsent } from "@/context/ConsentContext";

export function StorefrontFooter() {
  const { settings } = useStoreSettings();
  const { openPreferences } = usePrivacyConsent();

  return (
    <footer className="relative z-10 mt-14 border-t border-[#E6DEC8] bg-[#F7F2E7]/95 backdrop-blur-sm">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-4 space-y-3">
          <DeviLogo compact />
          <p className="text-[12.5px] text-[#6E6356] leading-relaxed max-w-xs">
            {settings.brand.tagline} — an online retail sub-brand powered by{" "}
            <span className="font-medium text-[#1F1A14]">
              {settings.seller.legalName || "KK Jewellery Enterprise"}
            </span>
            .
          </p>
          <Link
            href="/about"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#8B6D38] hover:text-[#1F1A14] transition-colors"
          >
            <span>About DEVI &amp; KK Jewellery</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6 text-xs text-[#4B4237]">
          <div className="space-y-2.5">
            <p className="font-semibold uppercase tracking-[0.16em] text-[#8B6D38]">
              Shop
            </p>
            <ul className="space-y-2">
              <li><Link href="/shop" className="hover:text-[#8B6D38] transition-colors">All Jewellery</Link></li>
              <li><Link href="/shop?category=necklaces" className="hover:text-[#8B6D38] transition-colors">Necklace Sets</Link></li>
              <li><Link href="/shop?category=earrings" className="hover:text-[#8B6D38] transition-colors">Jhumkas &amp; Studs</Link></li>
              <li><Link href="/shop?category=bangles" className="hover:text-[#8B6D38] transition-colors">Polki Bangles</Link></li>
              <li><Link href="/shop?category=rings" className="hover:text-[#8B6D38] transition-colors">Cocktail Rings</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-semibold uppercase tracking-[0.16em] text-[#8B6D38]">
              Collections
            </p>
            <ul className="space-y-2">
              <li><Link href="/shop?occasion=Bridal" className="hover:text-[#8B6D38] transition-colors">The Bridal Edit</Link></li>
              <li><Link href="/shop?occasion=Everyday+Luxury" className="hover:text-[#8B6D38] transition-colors">Everyday Luxury</Link></li>
              <li><Link href="/shop?occasion=Festive" className="hover:text-[#8B6D38] transition-colors">Festive Heritage</Link></li>
              <li><Link href="/about" className="hover:text-[#8B6D38] transition-colors">Craftsmanship Story</Link></li>
              <li><Link href="/track-order" className="hover:text-[#8B6D38] transition-colors">Track Order</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-semibold uppercase tracking-[0.16em] text-[#8B6D38]">
              Care &amp; Policies
            </p>
            <ul className="space-y-2">
              <li><Link href="/account/orders" className="hover:text-[#8B6D38] transition-colors">Orders &amp; Returns</Link></li>
              <li><Link href="/legal?tab=shipping" className="hover:text-[#8B6D38] transition-colors">Shipping &amp; Delivery</Link></li>
              <li><Link href="/legal?tab=refund" className="hover:text-[#8B6D38] transition-colors">Refund &amp; Cancellation</Link></li>
              <li><Link href="/legal?tab=privacy" className="hover:text-[#8B6D38] transition-colors">Privacy Policy</Link></li>
              <li><Link href="/legal?tab=terms" className="hover:text-[#8B6D38] transition-colors">Terms &amp; Conditions</Link></li>
              <li>
                <button
                  type="button"
                  onClick={openPreferences}
                  className="hover:text-[#8B6D38] underline cursor-pointer text-left"
                >
                  Privacy &amp; Cookie Preferences
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-semibold uppercase tracking-[0.16em] text-[#8B6D38]">
              Contact
            </p>
            <ul className="space-y-2 text-[#5B5044]">
              <li className="flex items-start gap-2">
                <Mail className="w-3.5 h-3.5 text-[#9A7B3E] shrink-0 mt-0.5" />
                <span className="break-all">
                  {settings.seller.email || "concierge@devijewels.in"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Phone className="w-3.5 h-3.5 text-[#9A7B3E] shrink-0 mt-0.5" />
                <span className="tabular-nums">
                  {settings.seller.phone || "+91 98300 00000"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#9A7B3E] shrink-0 mt-0.5" />
                <span className="leading-snug">
                  {settings.seller.dispatchAddress || "Kolkata, West Bengal, India"}
                </span>
              </li>
              <li>
                <Link
                  href="/legal?tab=contact"
                  className="inline-block font-semibold text-[#8B6D38] hover:underline pt-0.5"
                >
                  Contact Concierge &rarr;
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Compact Trust & Status Strip */}
      <div className="border-t border-[#E6DEC8] bg-[#F2EBDC]/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11.5px] text-[#5B5044]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#3A3127]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8B6D38]" />
            Pan-India Shipping &bull; COD Available &bull; Easy Returns
          </span>
          <span className="text-center sm:text-right">{settings.footer.bottomStrip}</span>
        </div>
      </div>
    </footer>
  );
}
