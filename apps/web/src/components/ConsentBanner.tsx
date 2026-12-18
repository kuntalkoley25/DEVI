"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { usePrivacyConsent } from "@/context/ConsentContext";

declare global {
  interface Window {
    clarity?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function ConsentBanner() {
  const {
    consent,
    hasDecided,
    preferencesOpen,
    openPreferences,
    closePreferences,
    acceptAll,
    rejectNonEssential,
    savePreferences,
  } = usePrivacyConsent();

  const [analyticsOptIn, setAnalyticsOptIn] = useState(consent.analytics);
  const [replayOptIn, setReplayOptIn] = useState(consent.sessionReplay);
  const [marketingOptIn, setMarketingOptIn] = useState(consent.marketing);

  useEffect(() => {
    setAnalyticsOptIn(consent.analytics);
    setReplayOptIn(consent.sessionReplay);
    setMarketingOptIn(consent.marketing);
  }, [consent]);

  // Consent-gated third-party script initialization (California CIPA compliant):
  // Scripts NEVER initialize until explicit user opt-in is recorded.
  useEffect(() => {
    if (!hasDecided) return;

    const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
    if (consent.analytics && gaId && !document.getElementById("devi-ga-script")) {
      const s = document.createElement("script");
      s.id = "devi-ga-script";
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer?.push(arguments);
      };
      window.gtag("js", new Date());
      window.gtag("config", gaId, { anonymize_ip: true });
    }

    const clarityId = process.env.NEXT_PUBLIC_CLARITY_ID?.trim();
    if (
      consent.sessionReplay &&
      clarityId &&
      !document.getElementById("devi-clarity-script")
    ) {
      // Mask all sensitive inputs (password, email, phone, address, payment) by default
      const s = document.createElement("script");
      s.id = "devi-clarity-script";
      s.async = true;
      s.src = `https://www.clarity.ms/tag/${encodeURIComponent(clarityId)}`;
      document.head.appendChild(s);
      window.clarity?.("set", "mask", "strict");
    }
  }, [consent.analytics, consent.sessionReplay, hasDecided]);

  if (hasDecided && !preferencesOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-label="Privacy and cookie consent preferences"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-md z-50 bg-[#FAF7F0] border border-[#D4C3A3] rounded-2xl shadow-2xl p-5 text-[#1F1A14] space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#8B6D38] shrink-0" />
          <p className="font-serif text-base font-semibold">
            Your Privacy &amp; Tracking Choices
          </p>
        </div>
        {hasDecided && (
          <button
            type="button"
            onClick={closePreferences}
            aria-label="Close privacy preferences"
            className="p-1 rounded-lg hover:bg-[#EFE8DA] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <p className="text-xs text-[#5B5044] leading-relaxed">
        Essential cookies keep authentication, cart, and checkout secure. Non-essential
        analytics, session replay, and marketing scripts remain{" "}
        <strong>disabled by default</strong> until you explicitly opt in. View our{" "}
        <Link href="/legal?tab=privacy" className="text-[#8B6D38] underline font-medium">
          Privacy Policy
        </Link>
        .
      </p>

      {preferencesOpen ? (
        <div className="space-y-2.5 text-xs border-t border-[#E6DEC8] pt-3">
          <div className="flex items-center justify-between py-1">
            <div>
              <p className="font-semibold">Essential Session &amp; Security</p>
              <p className="text-[11px] text-[#6E6356]">Always active for login &amp; bag</p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-[#E6F3EA] text-[#216B42] text-[10px] font-bold">
              Required
            </span>
          </div>

          <label className="flex items-center justify-between py-1 cursor-pointer">
            <div>
              <p className="font-semibold">Analytics &amp; Performance</p>
              <p className="text-[11px] text-[#6E6356]">Aggregated storefront insights</p>
            </div>
            <input
              type="checkbox"
              checked={analyticsOptIn}
              onChange={(e) => setAnalyticsOptIn(e.target.checked)}
              className="w-4 h-4 accent-[#8B6D38]"
            />
          </label>

          <label className="flex items-center justify-between py-1 cursor-pointer">
            <div>
              <p className="font-semibold">Session Replay (Inputs Masked)</p>
              <p className="text-[11px] text-[#6E6356]">UX diagnostics with strict PII masking</p>
            </div>
            <input
              type="checkbox"
              checked={replayOptIn}
              onChange={(e) => setReplayOptIn(e.target.checked)}
              className="w-4 h-4 accent-[#8B6D38]"
            />
          </label>

          <label className="flex items-center justify-between py-1 cursor-pointer">
            <div>
              <p className="font-semibold">Marketing &amp; Promotions</p>
              <p className="text-[11px] text-[#6E6356]">Festive campaign attribution</p>
            </div>
            <input
              type="checkbox"
              checked={marketingOptIn}
              onChange={(e) => setMarketingOptIn(e.target.checked)}
              className="w-4 h-4 accent-[#8B6D38]"
            />
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={rejectNonEssential}
              className="px-3.5 py-2 rounded-lg border border-[#D4C3A3] bg-white hover:bg-[#F5EFE2] text-xs font-semibold cursor-pointer"
            >
              Reject Non-Essential
            </button>
            <button
              type="button"
              onClick={() =>
                savePreferences({
                  analytics: analyticsOptIn,
                  sessionReplay: replayOptIn,
                  marketing: marketingOptIn,
                })
              }
              className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Save Preferences
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={acceptAll}
            className="devi-gold-btn px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
          >
            Accept All
          </button>
          <button
            type="button"
            onClick={rejectNonEssential}
            className="px-3.5 py-2 rounded-lg border border-[#D4C3A3] bg-white hover:bg-[#F5EFE2] text-xs font-semibold cursor-pointer"
          >
            Reject Non-Essential
          </button>
          <button
            type="button"
            onClick={openPreferences}
            className="px-3 py-2 rounded-lg text-xs font-semibold text-[#8B6D38] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Customize</span>
          </button>
        </div>
      )}
    </div>
  );
}
