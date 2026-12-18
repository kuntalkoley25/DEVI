"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

export interface CategoryTile {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
}

export function CategoryStrip({
  title,
  categories,
}: {
  title: string;
  categories: CategoryTile[];
}) {
  const handlePointerGlow = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  const displayTiles = categories.slice(0, 6);

  return (
    <section className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-7">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#8B6D38]">
            CURATED SILHOUETTES
          </p>
          <h2 className="font-serif text-2xl sm:text-4xl font-medium text-[#1F1A14] mt-1">
            {title || "Shop by Category"}
          </h2>
        </div>
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B6D38] hover:underline"
        >
          <span>Explore All Creations</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4">
        {displayTiles.map((cat, idx) => (
          <motion.div
            key={cat.slug}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{
              duration: 0.42,
              delay: idx * 0.06,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <Link
              href={`/shop?category=${cat.slug}`}
              onMouseMove={handlePointerGlow}
              className="devi-glass devi-spotlight-card group rounded-2xl p-3 flex flex-col items-center text-center gap-3 hover:border-[#C5A059] hover:-translate-y-1 block"
            >
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#F5F0E6] border border-[#DFCEAD] p-1.5 overflow-hidden">
                <img
                  src={cat.imageUrl || "/images/adora-choker-1.jpg"}
                  alt={cat.name}
                  className="w-full h-full object-cover rounded-full group-hover:scale-108 transition-transform duration-300"
                />
              </div>
              <div>
                <p className="font-serif text-[15px] font-semibold text-[#1F1A14] group-hover:text-[#8B6D38]">
                  {cat.name}
                </p>
                <p className="text-[10px] uppercase tracking-wider text-[#6E6356]">
                  View Edit
                </p>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
