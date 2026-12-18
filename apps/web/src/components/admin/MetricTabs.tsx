"use client";

import React from "react";
import { motion } from "framer-motion";

export interface MetricTabOption<T extends string> {
  key: T;
  label: string;
}

interface MetricTabsProps<T extends string> {
  tabs: MetricTabOption<T>[];
  activeTab: T;
  onTabChange: (tab: T) => void;
  timeframe: "6w" | "12w";
  onTimeframeChange: (tf: "6w" | "12w") => void;
  dark?: boolean;
}

export function MetricTabs<T extends string>({
  tabs,
  activeTab,
  onTabChange,
  timeframe,
  onTimeframeChange,
  dark = false,
}: MetricTabsProps<T>) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {/* Segmented Metric Pill Tabs */}
      <div
        className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-full border ${
          dark
            ? "bg-[#171717] border-[#262626]"
            : "bg-[#EFE8DA] border-[#E6DEC8]"
        }`}
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTabChange(tab.key)}
              className={`relative px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? dark
                    ? "text-[#0D0D0D]"
                    : "text-[#FAF7F0]"
                  : dark
                    ? "text-[#A3A3A3] hover:text-white"
                    : "text-[#5B5044] hover:text-[#1F1A14]"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="admin-metric-tab-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className={`absolute inset-0 rounded-full ${
                    dark ? "bg-white" : "bg-[#1F1A14]"
                  }`}
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Timeframe Toggle Pill */}
      <div
        className={`inline-flex items-center p-1 rounded-full border ${
          dark
            ? "bg-[#171717] border-[#262626]"
            : "bg-[#EFE8DA] border-[#E6DEC8]"
        }`}
      >
        {(["6w", "12w"] as const).map((tf) => {
          const isActive = timeframe === tf;
          return (
            <button
              key={tf}
              type="button"
              onClick={() => onTimeframeChange(tf)}
              className={`relative px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? dark
                    ? "text-[#0D0D0D]"
                    : "text-[#FAF7F0]"
                  : dark
                    ? "text-[#A3A3A3] hover:text-white"
                    : "text-[#5B5044] hover:text-[#1F1A14]"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="admin-timeframe-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className={`absolute inset-0 rounded-full ${
                    dark ? "bg-white" : "bg-[#1F1A14]"
                  }`}
                />
              )}
              <span className="relative z-10">
                {tf === "6w" ? "6 weeks" : "12 weeks"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
