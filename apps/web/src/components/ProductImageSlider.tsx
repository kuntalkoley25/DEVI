"use client";

import React, { useEffect, useState } from "react";

export function ProductImageSlider({
  images,
  alt,
  intervalMs = 3000,
  initialDelayMs = 0,
  className = "",
}: {
  images: string[];
  alt: string;
  intervalMs?: number;
  initialDelayMs?: number;
  className?: string;
}) {
  const safeImages = images.length > 0 ? images : ["/images/adora-choker-1.jpg"];
  const [activeIdx, setActiveIdx] = useState(0);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    setActiveIdx(0);
  }, [safeImages.length]);

  useEffect(() => {
    if (safeImages.length <= 1 || hovered) return;

    let intervalId: ReturnType<typeof setInterval> | null = null;
    const timeoutId = setTimeout(() => {
      intervalId = setInterval(() => {
        setActiveIdx((prev) => (prev + 1) % safeImages.length);
      }, intervalMs);
    }, initialDelayMs);

    return () => {
      clearTimeout(timeoutId);
      if (intervalId) clearInterval(intervalId);
    };
  }, [safeImages.length, hovered, intervalMs, initialDelayMs]);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`relative w-full h-full overflow-hidden ${className}`}
    >
      <div
        className="flex w-full h-full transition-transform duration-700 ease-in-out"
        style={{ transform: `translateX(-${activeIdx * 100}%)` }}
      >
        {safeImages.map((src, i) => (
          <img
            key={`${src}-${i}`}
            src={src}
            alt={`${alt} view ${i + 1}`}
            className="w-full h-full object-cover shrink-0 group-hover:scale-105 transition-transform duration-300"
          />
        ))}
      </div>

      {safeImages.length > 1 && (
        <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-2 py-1 rounded-full bg-black/25 backdrop-blur-xs">
          {safeImages.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`View photo ${i + 1}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setActiveIdx(i);
              }}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                i === activeIdx ? "w-4 bg-[#F5EAD4]" : "w-1.5 bg-white/60"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
