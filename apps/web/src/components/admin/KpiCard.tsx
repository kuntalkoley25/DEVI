"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";

function useAnimatedValue(target: number, durationMs = 520) {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = target;
    if (startVal === endVal) {
      setDisplay(endVal);
      return;
    }
    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(startVal + (endVal - startVal) * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      prevRef.current = endVal;
    };
  }, [target, durationMs]);

  return display;
}

interface KpiCardProps {
  label: string;
  numericValue: number;
  formatValue: (val: number) => string;
  footerText?: string;
  trendText?: string;
  variant?: "hero" | "default";
  dark?: boolean;
  index?: number;
}

export function KpiCard({
  label,
  numericValue,
  formatValue,
  footerText,
  trendText,
  variant = "default",
  dark = false,
  index = 0,
}: KpiCardProps) {
  const animated = useAnimatedValue(numericValue);
  const isHero = variant === "hero";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.28, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
      className={`rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 border transition-colors ${
        isHero
          ? dark
            ? "bg-[#1F1F1F] border-[#333333] text-white"
            : "bg-[#1F1A14] border-[#1F1A14] text-[#FAF7F0]"
          : dark
            ? "bg-[#171717] border-[#262626] text-white"
            : "bg-white border-[#E6DEC8] text-[#1F1A14]"
      }`}
    >
      <p
        className={`text-[11.5px] font-medium tracking-wide ${
          isHero
            ? dark
              ? "text-[#A3A3A3]"
              : "text-[#D9CBB2]"
            : dark
              ? "text-[#A3A3A3]"
              : "text-[#6E6356]"
        }`}
      >
        {label}
      </p>

      <p className="text-3xl sm:text-[34px] font-semibold tracking-tight tabular-nums leading-none">
        {formatValue(animated)}
      </p>

      {trendText ? (
        <div className="pt-0.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
              isHero
                ? "bg-[#C5A059]/20 text-[#E6C783]"
                : dark
                  ? "bg-white/10 text-[#E6C783]"
                  : "bg-[#F5EFE2] text-[#8B6D38]"
            }`}
          >
            <ArrowUpRight className="w-3 h-3 shrink-0" />
            <span>{trendText}</span>
          </span>
        </div>
      ) : footerText ? (
        <p
          className={`text-xs ${
            isHero
              ? "text-[#D9CBB2]"
              : dark
                ? "text-[#A3A3A3]"
                : "text-[#6E6356]"
          }`}
        >
          {footerText}
        </p>
      ) : null}
    </motion.div>
  );
}
