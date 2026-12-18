"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Heart, SlidersHorizontal, Sparkles, ChevronDown } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { ProductImageSlider } from "@/components/ProductImageSlider";
import { apiFetch, formatINR } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";

interface CatalogProduct {
  id: string;
  name: string;
  slug: string;
  metalType: string;
  purity: string;
  occasion: string;
  gemstoneType: string;
  hallmarkCertNo: string;
  primaryImage: string;
  displayPrice: number;
  grossWeightG: number;
  inStock: boolean;
  category: { name: string; slug: string };
  variants?: Array<{ mediaUrls?: string[] }>;
}

interface MetalRateItem {
  metalType: string;
  purity: string;
  ratePerGram: number;
}

function ShopContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const { settings } = useStoreSettings();

  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [categoriesList, setCategoriesList] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [rates, setRates] = useState<MetalRateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    apiFetch<{ categories: Array<{ id: string; name: string; slug: string }> }>("/categories")
      .then((res) => setCategoriesList(res.categories || []))
      .catch(() => {});
  }, []);

  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [metalType, setMetalType] = useState(searchParams.get("metal_type") || "");
  const [purity, setPurity] = useState(searchParams.get("purity") || "");
  const [occasion, setOccasion] = useState(searchParams.get("occasion") || "");
  const [gemstone, setGemstone] = useState(searchParams.get("gemstone") || "");
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [sliderMaxPrice, setSliderMaxPrice] = useState<number | null>(null);
  const [catalogMaxPrice, setCatalogMaxPrice] = useState<number | null>(null);
  const [sort, setSort] = useState("featured");
  const [search, setSearch] = useState(searchParams.get("search") || "");

  useEffect(() => {
    const timer = setTimeout(() => {
      setMaxPrice(sliderMaxPrice);
    }, 200);
    return () => clearTimeout(timer);
  }, [sliderMaxPrice]);

  useEffect(() => {
    setCategory(searchParams.get("category") || "all");
    setOccasion(searchParams.get("occasion") || "");
    setMetalType(searchParams.get("metal_type") || "");
    setSearch(searchParams.get("search") || "");
  }, [searchParams]);

  useEffect(() => {
    apiFetch<{ rates: MetalRateItem[] }>("/metal-rates/current")
      .then((res) => setRates(res.rates))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category && category !== "all") params.set("category", category);
    if (metalType) params.set("metal_type", metalType);
    if (purity) params.set("purity", purity);
    if (occasion) params.set("occasion", occasion);
    if (gemstone) params.set("gemstone", gemstone);
    if (maxPrice !== null) params.set("max_price", String(maxPrice));
    if (search) params.set("search", search);
    if (sort) params.set("sort", sort);

    apiFetch<{ items: CatalogProduct[]; priceRange?: { min: number; max: number } }>(
      `/products?${params.toString()}`
    )
      .then((res) => {
        setProducts(res.items);
        if (typeof res.priceRange?.max === "number") {
          setCatalogMaxPrice(res.priceRange.max);
        }
      })
      .finally(() => setLoading(false));
  }, [category, metalType, purity, occasion, gemstone, maxPrice, search, sort]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ items: Array<{ productId: string }> }>("/wishlist")
      .then((res) => setWishlistIds(new Set(res.items.map((i) => i.productId))))
      .catch(() => {});
  }, [user]);

  const toggleWishlist = async (e: React.MouseEvent, productId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      router.push("/login");
      return;
    }
    if (wishlistIds.has(productId)) {
      await apiFetch(`/wishlist/${productId}`, { method: "DELETE" });
      setWishlistIds((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
    } else {
      await apiFetch("/wishlist", {
        method: "POST",
        body: JSON.stringify({ productId }),
      });
      setWishlistIds((prev) => new Set(prev).add(productId));
    }
    await refreshUser();
  };

  const hasActiveFilters =
    category !== "all" ||
    Boolean(metalType) ||
    Boolean(purity) ||
    Boolean(occasion) ||
    Boolean(gemstone) ||
    maxPrice !== null ||
    Boolean(search);

  const resetFilters = () => {
    setCategory("all");
    setMetalType("");
    setPurity("");
    setOccasion("");
    setGemstone("");
    setSliderMaxPrice(null);
    setMaxPrice(null);
    setSearch("");
  };

  return (
    <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8">
      {/* Craft & Plating Finish Rates Ticker */}
      <div className="devi-soft-card px-4 py-2.5 mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#8B6D38]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>TODAY&apos;S IMITATION CRAFT &amp; PLATING RATES:</span>
        </span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#3A3127]">
          {rates.slice(0, 5).map((r) => (
            <span key={`${r.metalType}-${r.purity}`}>
              <strong className="capitalize">{r.purity}:</strong>{" "}
              {formatINR(r.ratePerGram)}/g
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
        {/* Mobile/Tablet Filter Toggle */}
        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          className="lg:hidden w-full devi-card px-4 py-3 flex items-center justify-between text-sm font-semibold text-[#1F1A14] cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#8B6D38]" />
            <span>Filter Creations</span>
            {hasActiveFilters && (
              <span className="px-2 py-0.5 rounded-full bg-[#F5EAD4] border border-[#DED4BE] text-[10px] font-semibold text-[#8B6D38]">
                Active
              </span>
            )}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[#8B6D38] transition-transform ${
              filtersOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {/* Faceted Filters Sidebar (PRD §3.1) */}
        <aside
          className={`${
            filtersOpen ? "block" : "hidden"
          } lg:block lg:w-64 shrink-0 space-y-5 devi-card p-5 h-fit lg:sticky lg:top-24`}
        >
          <div className="flex items-center justify-between border-b border-[#EDE6D6] pb-3">
            <span className="inline-flex items-center gap-2 font-semibold text-sm">
              <SlidersHorizontal className="w-4 h-4 text-[#8B6D38]" />
              <span>Filter Creations</span>
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-[#8B6D38] hover:underline cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#6E6356]">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
            >
              <option value="all">All Jewellery</option>
              {categoriesList.length > 0 ? (
                categoriesList.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))
              ) : (
                <>
                  <option value="necklaces">Necklaces &amp; Chokers</option>
                  <option value="earrings">Earrings &amp; Jhumkas</option>
                  <option value="rings">Rings &amp; Bands</option>
                  <option value="bangles">Bangles &amp; Kadas</option>
                  <option value="bracelets">Bracelets</option>
                  <option value="anklets">Anklets &amp; Payals</option>
                  <option value="mangalsutras">Mangalsutras</option>
                </>
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#6E6356]">
              Finish / Base Alloy
            </label>
            <select
              value={metalType}
              onChange={(e) => setMetalType(e.target.value)}
              className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
            >
              <option value="">All Finishes</option>
              <option value="gold-plated">Micro Gold-Plated</option>
              <option value="rhodium">Rhodium Plated</option>
              <option value="oxidised">Oxidised Silver-Tone</option>
              <option value="brass">Antique Matte Brass</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#6E6356]">
              Plating Grade
            </label>
            <div className="flex flex-wrap gap-1.5">
              {["", "1g Gold-Plated", "22K Plated", "18K Rose-Plated", "AD Rhodium", "Oxidised", "Temple Matte"].map((p) => (
                <button
                  key={p || "all"}
                  type="button"
                  onClick={() => setPurity(p)}
                  className={`px-2.5 py-1 rounded-md text-xs border cursor-pointer ${
                    purity === p
                      ? "bg-[#C5A059] text-[#1F1A14] border-[#B0893E] font-semibold"
                      : "bg-[#FAF7F0] border-[#DED4BE] text-[#4B4237]"
                  }`}
                >
                  {p || "All"}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#6E6356]">
              Occasion
            </label>
            <select
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
            >
              <option value="">All Occasions</option>
              <option value="Bridal">Bridal</option>
              <option value="Festive">Festive</option>
              <option value="Everyday Luxury">Everyday Luxury</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#6E6356]">
              Stone Style
            </label>
            <select
              value={gemstone}
              onChange={(e) => setGemstone(e.target.value)}
              className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
            >
              <option value="">All Stone Styles</option>
              <option value="Kundan">Faux Kundan</option>
              <option value="Polki">Faux Polki</option>
              <option value="American Diamond">American Diamond (CZ)</option>
              <option value="Ruby">Faux Ruby</option>
              <option value="Pearl">Shell &amp; Faux Pearl</option>
            </select>
          </div>

          {(() => {
            const maxSliderLimit = catalogMaxPrice ?? 0;
            const currentSliderValue =
              catalogMaxPrice !== null
                ? Math.min(sliderMaxPrice ?? catalogMaxPrice, catalogMaxPrice)
                : 0;
            const sliderPercent =
              maxSliderLimit > 0
                ? Math.min(100, Math.max(0, (currentSliderValue / maxSliderLimit) * 100))
                : 100;

            return (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="price-range-slider"
                    className="text-xs font-semibold uppercase tracking-wider text-[#6E6356]"
                  >
                    Price Range
                  </label>
                  <span className="text-xs font-semibold text-[#8B6D38]">
                    {catalogMaxPrice !== null
                      ? `${formatINR(0)} – ${formatINR(currentSliderValue)}`
                      : "Loading..."}
                  </span>
                </div>
                <input
                  id="price-range-slider"
                  type="range"
                  min={0}
                  max={maxSliderLimit}
                  step={1}
                  value={currentSliderValue}
                  disabled={catalogMaxPrice === null || catalogMaxPrice <= 0}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value);
                    if (catalogMaxPrice !== null && nextVal >= catalogMaxPrice) {
                      setSliderMaxPrice(null);
                    } else {
                      setSliderMaxPrice(nextVal);
                    }
                  }}
                  style={{
                    background: `linear-gradient(to right, #C5A059 0%, #C5A059 ${sliderPercent}%, #DED4BE ${sliderPercent}%, #DED4BE 100%)`,
                  }}
                  className="devi-range-slider"
                />
                <div className="flex items-center justify-between text-[11px] text-[#6E6356]">
                  <span>{formatINR(0)}</span>
                  <span>{catalogMaxPrice !== null ? formatINR(catalogMaxPrice) : "—"}</span>
                </div>
              </div>
            );
          })()}
        </aside>

        {/* Product Grid */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-6">
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-medium">
                {occasion || (category !== "all" ? category.toUpperCase() : settings.sections.collectionTitle)}
              </h1>
              <p className="text-xs text-[#6E6356] mt-0.5">
                {products.length} handcrafted anti-tarnish imitation creations
              </p>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by keyword..."
                className="flex-1 sm:flex-initial sm:w-44 min-w-0 bg-white border border-[#DED4BE] rounded-lg px-3 py-2 sm:py-1.5 text-xs focus:outline-none focus:border-[#B59149]"
              />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="bg-white border border-[#DED4BE] rounded-lg px-2.5 sm:px-3 py-2 sm:py-1.5 text-xs shrink-0"
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-60 sm:h-80 rounded-xl bg-[#EFE8DA] animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="devi-card p-10 text-center space-y-3">
              <p className="font-serif text-xl">No creations match your filters</p>
              <p className="text-xs text-[#6E6356]">
                Try clearing a filter to browse all DEVI heritage designs.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
              {products.map((item, idx) => {
                const saved = wishlistIds.has(item.id);
                const gallery =
                  item.variants?.[0]?.mediaUrls && item.variants[0].mediaUrls.length > 0
                    ? item.variants[0].mediaUrls
                    : [item.primaryImage];
                return (
                  <Link
                    key={item.id}
                    href={`/products/${item.slug}`}
                    className="group devi-card p-3 hover:border-[#C5A059] transition-all"
                  >
                    <div className="relative aspect-square rounded-lg bg-[#F5F0E6] overflow-hidden">
                      <ProductImageSlider
                        images={gallery}
                        alt={item.name}
                        initialDelayMs={(idx % 3) * 450}
                      />
                      <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full bg-white/90 border border-[#E6DEC8] text-[10px] font-semibold text-[#8B6D38]">
                        {item.purity}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => toggleWishlist(e, item.id)}
                        aria-label="Save to wishlist"
                        className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center border border-[#E6DEC8] cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            saved
                              ? "fill-[#8B6D38] text-[#8B6D38]"
                              : "text-[#6E6356]"
                          }`}
                        />
                      </button>
                    </div>
                    <div className="mt-3 px-1 space-y-1">
                      <p className="text-[11px] uppercase tracking-wider text-[#8B6D38] font-medium">
                        {item.category.name} • {item.grossWeightG}g
                      </p>
                      <h3 className="text-[14px] font-medium text-[#1F1A14] line-clamp-1">
                        {item.name}
                      </h3>
                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-[15px] font-bold text-[#1F1A14]">
                          {formatINR(item.displayPrice)}
                        </span>
                        <span className="text-[11px] text-[#6E6356]">
                          {item.inStock ? "In Stock" : "Made to Order"}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function ShopPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader />
      <Suspense fallback={<div className="p-12 text-center text-sm">Loading Atelier Catalog...</div>}>
        <ShopContent />
      </Suspense>
      <StorefrontFooter />
    </div>
  );
}
