"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";

interface ThemeToggleProps {
  dark: boolean;
  onToggle: () => void;
}

export function ThemeToggle({ dark, onToggle }: ThemeToggleProps) {
  const handleClick = () => {
    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => { finished: Promise<void> };
    };
    if (typeof doc.startViewTransition === "function") {
      doc.startViewTransition(() => {
        onToggle();
      });
    } else {
      onToggle();
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className={`group relative w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
        dark
          ? "bg-[#171717] border-[#262626] text-[#F5F5F5] hover:bg-[#242424]"
          : "bg-white border-[#E6DEC8] text-[#1F1A14] hover:bg-[#F5EFE2]"
      }`}
    >
      {dark ? <Sun className="w-4 h-4 text-[#C5A059]" /> : <Moon className="w-4 h-4" />}
      <span
        className={`pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10.5px] font-medium opacity-0 group-hover:opacity-100 transition-opacity shadow-sm z-50 ${
          dark ? "bg-white text-[#0D0D0D]" : "bg-[#1F1A14] text-[#FAF7F0]"
        }`}
      >
        {dark ? "Light mode" : "Dark mode"}
      </span>
    </button>
  );
}
