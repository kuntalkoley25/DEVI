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
  return (
    <div className="inline-flex flex-col leading-none select-none">
      <span
        className={`font-brand uppercase font-semibold tracking-[0.28em] bg-gradient-to-b from-[#A8843F] via-[#8B6D38] to-[#6E5322] bg-clip-text text-transparent ${
          compact ? "text-[24px] sm:text-[26px]" : "text-[32px]"
        }`}
      >
        {settings.brand.name || "DEVI"}
      </span>
      {subtitle && (
        <span className="mt-1.5 text-[10px] tracking-[0.22em] text-[#6E6356] uppercase font-medium">
          {subtitle}
        </span>
      )}
    </div>
  );
}
