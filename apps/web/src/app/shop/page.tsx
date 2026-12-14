"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Heart, SlidersHorizontal, Sparkles, MapPin, Navigation, Loader2, ChevronDown } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { ProductImageSlider } from "@/components/ProductImageSlider";
import { apiFetch, formatINR } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import {
  DetectedLocation,
  detectExactLocation,
  haversineKm,
  loadSavedLocation,
} from "@/lib/location";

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
  const [userLocation, setUserLocation] = useState<DetectedLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setUserLocation(loadSavedLocation());
    apiFetch<{ categories: Array<{ id: string; name: string; slug: string }> }>("/categories")
      .then((res) => setCategoriesList(res.categories || []))
      .catch(() => {});
  }, []);

  const handleDetectAtelierLocation = async () => {
    setLocationError("");
    setLocating(true);
    try {
      const loc = await detectExactLocation();
      setUserLocation(loc);
    } catch (err) {
      setLocationError(
        err instanceof Error ? err.message : "Could not detect your exact location."
      );
    } finally {
      setLocating(false);
    }
  };

  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [metalType, setMetalType] = useState(searchParams.get("metal_type") || "");
  const [purity, setPurity] = useState(searchParams.get("purity") || "");
  const [occasion, setOccasion] = useState(searchParams.get("occasion") || "");
  const [gemstone, setGemstone] = useState(searchParams.get("gemstone") || "");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("featured");
  const [search, setSearch] = useState(searchParams.get("search") || "");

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
    if (maxPrice) params.set("max_price", maxPrice);
    if (search) params.set("search", search);
    if (sort) params.set("sort", sort);

    apiFetch<{ items: CatalogProduct[] }>(`/products?${params.toString()}`)
      .then((res) => setProducts(res.items))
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

  return (
    <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8">
      {/* Craft & Plating Finish Rates Ticker */}
      <div className="devi-soft-card px-4 py-2.5 mb-6 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#8B6D38]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>TODAY&apos;S IMITATION CRAFT &amp; PLATING RATES:</span>
        </span>
        <div className="flex flex-wrap items-center gap-4 text-[#3A3127]">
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
          } lg:block lg:w-64 shrink-0 space-y-5 devi-card p-5 h-fit`}
        >
          <div className="flex items-center justify-between border-b border-[#EDE6D6] pb-3">
            <span className="inline-flex items-center gap-2 font-semibold text-sm">
              <SlidersHorizontal className="w-4 h-4 text-[#8B6D38]" />
              <span>Filter Creations</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setCategory("all");
                setMetalType("");
                setPurity("");
                setOccasion("");
                setGemstone("");
                setMaxPrice("");
                setSearch("");
              }}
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

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#6E6356]">
              Budget Ceiling
            </label>
            <select
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
            >
              <option value="">Any Budget</option>
              <option value="1000">Under ₹1,000</option>
              <option value="2500">Under ₹2,500</option>
              <option value="5000">Under ₹5,000</option>
            </select>
          </div>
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
            <div className="devi-card p-10 text-center space-y-2">
              <p className="font-serif text-xl">No creations match your filters</p>
              <p className="text-xs text-[#6E6356]">
                Try clearing a filter to browse all DEVI heritage designs.
              </p>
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
                        className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center border border-[#E6DEC8] cursor-pointer"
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

          {/* Atelier Locator Anchor */}
          <section id="ateliers" className="mt-14 devi-soft-card p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-medium">
                  {settings.sections.ateliersHeading}
                </h2>
                {userLocation && (
                  <p className="text-xs text-[#6E6356] mt-1">
                    Showing distances from:{" "}
                    <span className="font-medium text-[#1F1A14]">
                      {userLocation.fullAddress}
                    </span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleDetectAtelierLocation}
                disabled={locating}
                className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer disabled:opacity-60"
              >
                {locating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Navigation className="w-3.5 h-3.5" />
                )}
                <span>
                  {locating ? "Detecting Location..." : "Detect My Exact Location"}
                </span>
              </button>
            </div>
            {locationError && (
              <p className="mt-2 text-xs text-[#7A2E2E]">{locationError}</p>
            )}
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#4B4237]">
              {settings.ateliers.map((atelier) => ({
                ...atelier,
                distanceKm: userLocation
                  ? haversineKm(
                      userLocation.latitude,
                      userLocation.longitude,
                      atelier.latitude,
                      atelier.longitude
                    )
                  : null,
              }))
                .sort((a, b) =>
                  a.distanceKm !== null && b.distanceKm !== null
                    ? a.distanceKm - b.distanceKm
                    : 0
                )
                .map((atelier, idx) => (
                  <div
                    key={atelier.id}
                    className={`bg-white border rounded-lg p-4 space-y-1 ${
                      idx === 0 && atelier.distanceKm !== null
                        ? "border-[#C5A059]"
                        : "border-[#E6DEC8]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-[#8B6D38] inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" /> {atelier.name}
                      </p>
                      {atelier.distanceKm !== null && (
                        <span className="text-[11px] font-semibold text-[#1F1A14]">
                          {atelier.distanceKm < 1
                            ? `${Math.round(atelier.distanceKm * 1000)} m`
                            : `${atelier.distanceKm.toFixed(1)} km`}
                        </span>
                      )}
                    </div>
                    <p>{atelier.address}</p>
                  </div>
                ))}
            </div>
          </section>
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
