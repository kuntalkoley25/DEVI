"use client";

import React from "react";
import { useStoreSettings } from "@/context/StoreSettingsContext";

export function DeviLogo({
  subtitle,
  compact = false,
}: {
  subtitle?: string;
  compact?: boolean;
}) {
  const { settings } = useStoreSettings();
  const brandName = (settings.brand.name || "DEVI").trim();
  const isDefaultBrand = brandName.toUpperCase() === "DEVI";

  if (!isDefaultBrand) {
    return (
      <div className="inline-flex items-center gap-2.5 select-none">
        <img
          src="/images/devi-mark.png"
          alt={brandName}
          className={compact ? "h-8 w-auto object-contain" : "h-10 w-auto object-contain"}
        />
        <div className="inline-flex flex-col leading-none">
          <span
            className={`font-brand uppercase font-semibold tracking-[0.22em] text-[#231A15] ${
              compact ? "text-[22px] sm:text-[24px]" : "text-[28px]"
            }`}
          >
            {brandName}
          </span>
          {subtitle && (
            <span className="mt-1 text-[9.5px] tracking-[0.2em] text-[#6E6356] uppercase font-medium">
              {subtitle}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="inline-flex items-center gap-2 sm:gap-2.5 select-none">
        <img
          src="/images/devi-mark.png"
          alt="DEVI Logo"
          className="h-8 sm:h-9 w-auto object-contain shrink-0"
        />
        <div className="inline-flex flex-col leading-none">
          <img
            src="/images/devi-wordmark.png"
            alt="DEVI"
            className="h-[19px] sm:h-[22px] w-auto object-contain object-left"
          />
          {subtitle && (
            <span className="mt-1 text-[9.5px] tracking-[0.22em] text-[#6E6356] uppercase font-medium">
              {subtitle}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center leading-none select-none">
      <img
        src="/images/devi-logo-full.png"
        alt="DEVI"
        className="h-20 sm:h-24 w-auto object-contain"
      />
      {subtitle && (
        <span className="mt-2 text-[10px] tracking-[0.22em] text-[#6E6356] uppercase font-medium">
          {subtitle}
        </span>
      )}
    </div>
  );
}
