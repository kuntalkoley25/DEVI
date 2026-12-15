"use client";

import React, { useState } from "react";
import Link from "next/link";
import { DeviLogo } from "./DeviLogo";
import { useStoreSettings } from "@/context/StoreSettingsContext";

export function StorefrontFooter() {
  const { settings } = useStoreSettings();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  return (
    <footer className="mt-16 border-t border-[#E6DEC8] bg-[#F7F2E7]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-12 lg:col-span-3 space-y-3">
          <DeviLogo compact />
          <p className="text-xs text-[#6E6356] leading-relaxed max-w-xs">
            {settings.footer.aboutText}
          </p>
        </div>

        <div className="md:col-span-7 lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-5 text-xs text-[#4B4237]">
          <div className="space-y-2">
            <p className="font-semibold uppercase tracking-wider text-[#8B6D38]">
              Collections
            </p>
            <ul className="space-y-1.5">
              <li><Link href="/shop?occasion=Bridal" className="hover:text-[#8B6D38]">The Bridal Edit</Link></li>
              <li><Link href="/shop?occasion=Everyday+Luxury" className="hover:text-[#8B6D38]">Everyday Luxury</Link></li>
              <li><Link href="/shop?category=earrings" className="hover:text-[#8B6D38]">Earrings</Link></li>
              <li><Link href="/shop?category=bangles" className="hover:text-[#8B6D38]">Polki Bangles</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-semibold uppercase tracking-wider text-[#8B6D38]">
              Client Care
            </p>
            <ul className="space-y-1.5">
              <li><Link href="/account" className="hover:text-[#8B6D38]">My Account</Link></li>
              <li><Link href="/account/orders" className="hover:text-[#8B6D38]">Orders &amp; Tracking</Link></li>
              <li><Link href="/bag" className="hover:text-[#8B6D38]">Shopping Bag</Link></li>
              <li><Link href="/legal?tab=contact" className="hover:text-[#8B6D38]">Contact Concierge</Link></li>
            </ul>
          </div>
          <div className="space-y-2 col-span-2 sm:col-span-1">
            <p className="font-semibold uppercase tracking-wider text-[#8B6D38]">
              Legal &amp; Policies
            </p>
            <ul className="space-y-1.5">
              <li><Link href="/legal?tab=privacy" className="hover:text-[#8B6D38]">Privacy Policy</Link></li>
              <li><Link href="/legal?tab=terms" className="hover:text-[#8B6D38]">Terms &amp; Conditions</Link></li>
              <li><Link href="/legal?tab=refund" className="hover:text-[#8B6D38]">Refund &amp; Cancellation</Link></li>
              <li><Link href="/legal?tab=shipping" className="hover:text-[#8B6D38]">Shipping &amp; Delivery</Link></li>
            </ul>
          </div>
        </div>

        <div className="md:col-span-5 lg:col-span-4 space-y-2.5">
          <p className="text-sm font-medium text-[#1F1A14]">
            {settings.footer.newsletterTitle}
          </p>
          <p className="text-xs text-[#6E6356]">
            {settings.footer.newsletterSubtitle}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (email.trim()) setSubscribed(true);
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="flex-1 min-w-0 bg-white border border-[#DED4BE] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#B59149]"
            />
            <button
              type="submit"
              className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
            >
              {subscribed ? "Joined ✓" : "Join"}
            </button>
          </form>
        </div>
      </div>

      <div className="border-t border-[#E6DEC8] py-3.5 px-4 text-center text-[11.5px] text-[#5B5044]">
        {settings.footer.bottomStrip}
      </div>
    </footer>
  );
}
