"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ZoomIn,
  RotateCw,
  RotateCcw,
  RefreshCw,
  Ban,
  PackageX,
  Lock,
  MapPin,
  Loader2,
  Star,
  Heart,
  ArrowRight,
  Plus,
  Minus,
  ShieldCheck,
  Truck,
  X,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { BespokeModal } from "@/components/BespokeModal";
import { apiFetch, formatINR } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { loadSavedLocation } from "@/lib/location";

interface VariantPricing {
  ratePerGram: number;
  netWeightG: number;
  grossWeightG: number;
  metalValue: number;
  makingCharges: number;
  makingChargeType: string;
  makingChargeValue: number;
  stoneCharge: number;
  subtotal: number;
  gstAmount: number;
  totalWithGst: number;
}

interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string;
  metalType: string;
  purity: string;
  hallmarkCertNo: string;
  hallmarkCenter: string;
  collectionTag: string;
  rating: number;
  reviewCount: number;
  category: { name: string; slug: string };
  highlights: string[];
  specs: Record<string, string>;
  variants: Array<{
    id: string;
    sku: string;
    size: string;
    stockQty: number;
    mediaUrls: string[];
    pricing: VariantPricing;
  }>;
  related: Array<{
    id: string;
    name: string;
    slug: string;
    primaryImage: string;
    displayPrice: number;
  }>;
}

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const { settings } = useStoreSettings();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [openAccordion, setOpenAccordion] = useState<number | null>(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [spinOpen, setSpinOpen] = useState(false);
  const [spinAngle, setSpinAngle] = useState(0);
  const [galleryPaused, setGalleryPaused] = useState(false);
  const [bespokeOpen, setBespokeOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addedBanner, setAddedBanner] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const [pincode, setPincode] = useState("");
  const [checkingPin, setCheckingPin] = useState(false);
  const [serviceInfo, setServiceInfo] = useState<{
    pincode: string;
    serviceable: boolean;
    panIndia?: boolean;
    city: string;
    state: string;
    courierName: string;
    estimatedDeliveryDate: string;
  } | null>(null);
  const [pinError, setPinError] = useState("");

  const runPincodeCheck = async (pinValue: string) => {
    const clean = pinValue.trim();
    if (!/^[1-9][0-9]{5}$/.test(clean)) {
      setServiceInfo(null);
      setPinError("Please enter a valid 6-digit Indian PIN code.");
      return;
    }
    setPinError("");
    setCheckingPin(true);
    try {
      const res = await apiFetch<{
        pincode: string;
        serviceable: boolean;
        panIndia?: boolean;
        city: string;
        state: string;
        courierName: string;
        estimatedDeliveryDate: string;
      }>(`/shipping/serviceability?pincode=${encodeURIComponent(clean)}`);
      setServiceInfo(res);
    } catch (err) {
      setServiceInfo(null);
      setPinError(err instanceof Error ? err.message : "Invalid PIN code");
    } finally {
      setCheckingPin(false);
    }
  };

  useEffect(() => {
    const saved = loadSavedLocation();
    let pin = saved?.postcode?.trim() || "";
    if (!pin && saved?.fullAddress) {
      const m = saved.fullAddress.match(/\b\d{6}\b/);
      if (m) pin = m[0];
    }
    if (/^[1-9][0-9]{5}$/.test(pin)) {
      setPincode(pin);
      void runPincodeCheck(pin);
    }
  }, []);

  useEffect(() => {
    if (!params.slug) return;
    apiFetch<ProductDetail>(`/products/${params.slug}`)
      .then((res) => {
        setProduct(res);
        setActiveImageIdx(0);
      })
      .catch(() => {});
  }, [params.slug]);

  useEffect(() => {
    if (!user || !product) return;
    apiFetch<{ items: Array<{ productId: string }> }>("/wishlist")
      .then((res) => setIsSaved(res.items.some((w) => w.productId === product.id)))
      .catch(() => {});
  }, [user, product]);

  const variant = product?.variants[selectedVariantIdx];
  const images = variant?.mediaUrls.length
    ? variant.mediaUrls
    : ["/images/adora-choker-1.jpg"];

  useEffect(() => {
    if (images.length <= 1 || galleryPaused || zoomOpen || spinOpen) return;
    const id = setInterval(() => {
      setActiveImageIdx((prev) => (prev + 1) % images.length);
    }, 3400);
    return () => clearInterval(id);
  }, [images.length, galleryPaused, zoomOpen, spinOpen]);

  const handleAddToBag = async () => {
    if (!variant) return;
    if (!user) {
      router.push(`/login?next=/products/${params.slug}`);
      return;
    }
    setAdding(true);
    try {
      await apiFetch("/cart/items", {
        method: "POST",
        body: JSON.stringify({ variantId: variant.id, quantity }),
      });
      await refreshUser();
      setAddedBanner(true);
      setTimeout(() => setAddedBanner(false), 3500);
    } finally {
      setAdding(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!product) return;
    if (!user) {
      router.push(`/login?next=/products/${params.slug}`);
      return;
    }
    if (isSaved) {
      await apiFetch(`/wishlist/${product.id}`, { method: "DELETE" });
      setIsSaved(false);
    } else {
      await apiFetch("/wishlist", {
        method: "POST",
        body: JSON.stringify({ productId: product.id }),
      });
      setIsSaved(true);
    }
    await refreshUser();
  };

  const handleCheckPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    await runPincodeCheck(pincode);
  };

  if (!product || !variant) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
        <StorefrontHeader />
        <div className="flex-1 max-w-[1280px] mx-auto px-6 py-16 w-full">
          <div className="h-[460px] rounded-2xl bg-[#EFE8DA] animate-pulse" />
        </div>
        <StorefrontFooter />
      </div>
    );
  }

  const p = variant.pricing;
  const emiMonthly = Math.round(p.subtotal / 12);

  // Derive per-product return / replacement mode from Admin-editable specs or category defaults
  const rawPolicy = (product.specs?.["Return Policy"] || "").toLowerCase();
  const isEarringOrHygiene =
    product.category?.slug === "earrings" ||
    product.slug.toLowerCase().includes("earring");
  const returnMode: "returnable" | "replacement" | "non-returnable" =
    rawPolicy.includes("non-return") || rawPolicy.includes("no return")
      ? rawPolicy.includes("replace")
        ? "replacement"
        : "non-returnable"
      : rawPolicy.includes("replace")
        ? "replacement"
        : rawPolicy.includes("returnable")
          ? "returnable"
          : isEarringOrHygiene
            ? "replacement"
            : "returnable";

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader onOpenBespoke={() => setBespokeOpen(true)} />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-7">
        {/* Breadcrumb */}
        <nav className="text-xs text-[#6E6356] flex flex-wrap items-center gap-2 mb-6">
          <Link href="/" className="hover:text-[#8B6D38]">Home</Link>
          <span>/</span>
          <Link href="/shop" className="hover:text-[#8B6D38]">Collections</Link>
          <span>/</span>
          <Link href="/shop?occasion=Bridal" className="hover:text-[#8B6D38]">
            The Bridal Edit
          </Link>
          <span>/</span>
          <span className="text-[#1F1A14] font-medium">{product.name}</span>
        </nav>

        {/* Main 2-Column Showcase matching Screenshot 5 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-9 items-start">
          {/* Left Gallery */}
          <div
            className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-4"
            onMouseEnter={() => setGalleryPaused(true)}
            onMouseLeave={() => setGalleryPaused(false)}
          >
            {/* Thumbnails */}
            <div className="flex sm:flex-col gap-2.5 sm:gap-3 shrink-0 overflow-x-auto pb-1 sm:pb-0">
              {images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 bg-[#4A141C] ${
                    activeImageIdx === idx
                      ? "border-[#B59149] shadow-sm"
                      : "border-[#E6DEC8] opacity-80 hover:opacity-100"
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${product.name} view ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>

            {/* Main Showcase Image (auto-sliding) */}
            <div className="relative flex-1 aspect-square rounded-2xl overflow-hidden bg-[#4A141C] border border-[#D8CCB4] shadow-sm">
              <div
                className="flex w-full h-full transition-transform duration-700 ease-in-out"
                style={{ transform: `translateX(-${activeImageIdx * 100}%)` }}
              >
                {images.map((imgUrl, idx) => (
                  <img
                    key={`${imgUrl}-main-${idx}`}
                    src={imgUrl}
                    alt={`${product.name} view ${idx + 1}`}
                    className="w-full h-full object-cover shrink-0"
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF7F0]/95 text-[#1F1A14] text-xs font-medium border border-[#DED4BE] shadow-xs hover:bg-white cursor-pointer"
              >
                <span>Zoom</span>
                <ZoomIn className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setSpinOpen(true)}
                className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF7F0]/95 text-[#1F1A14] text-xs font-medium border border-[#DED4BE] shadow-xs hover:bg-white cursor-pointer"
              >
                <span>360° View</span>
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Right Product Info */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.18em] text-[#8B6D38] uppercase">
                <Sparkles className="w-3 h-3" />
                <span>{product.collectionTag}</span>
                <Sparkles className="w-3 h-3" />
              </p>
              <h1 className="mt-2 font-serif text-3xl sm:text-[36px] font-medium leading-[1.12] text-[#1F1A14]">
                {product.name}
              </h1>

              <div className="mt-2.5 flex items-center gap-2 text-xs">
                <div className="flex items-center gap-0.5 text-[#C5A059]">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-[#C5A059]" />
                  ))}
                </div>
                <span className="font-bold text-[#1F1A14]">{product.rating.toFixed(1)}</span>
                <span className="text-[#6E6356]">({product.reviewCount} Reviews)</span>
              </div>
            </div>

            <div>
              <p className="text-3xl font-bold text-[#1F1A14] tracking-tight">
                {formatINR(p.subtotal)}
              </p>
              <p className="mt-1 text-xs text-[#6E6356]">
                Inclusive of all taxes. EMI available from {formatINR(emiMonthly)}/mo.
              </p>
            </div>

            <p className="text-[13.5px] leading-relaxed text-[#3A3127]">
              {product.description}
            </p>

            {/* 2x2 Bullet Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-4 text-[13px] text-[#2A231B]">
              {product.highlights.map((hl) => (
                <div key={hl} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#8B6D38]" />
                  <span>{hl}</span>
                </div>
              ))}
            </div>

            {/* Variant Size selector if multiple */}
            {product.variants.length > 1 && (
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#6E6356]">Select Size:</span>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v, idx) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantIdx(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs border cursor-pointer ${
                        idx === selectedVariantIdx
                          ? "border-[#B59149] bg-[#F5EAD4] font-semibold"
                          : "border-[#DED4BE] bg-white"
                      }`}
                    >
                      {v.size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity Stepper + Add to Bag */}
            <div className="space-y-3 pt-1">
              <div className="inline-flex items-center border border-[#DED4BE] bg-white rounded-lg h-10">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3.5 h-full text-[#4B4237] hover:text-[#1F1A14] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-4 text-sm font-semibold">{quantity}</span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(Math.max(1, variant.stockQty), q + 1))
                  }
                  className="px-3.5 h-full text-[#4B4237] hover:text-[#1F1A14] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={adding || variant.stockQty < 1}
                onClick={handleAddToBag}
                className="w-full devi-gold-btn py-3 rounded-lg text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <span>
                  {variant.stockQty < 1
                    ? "Currently Out of Stock"
                    : adding
                      ? "Adding to Bag..."
                      : "Add to Bag"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {addedBanner && (
                <div className="flex items-center justify-between bg-[#E6F3EA] border border-[#B8DEC5] text-[#216B42] px-3.5 py-2.5 rounded-lg text-xs font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Added to your Shopping Bag
                  </span>
                  <Link href="/bag" className="underline font-semibold">
                    View Bag →
                  </Link>
                </div>
              )}

              <button
                type="button"
                onClick={() => setBespokeOpen(true)}
                className="w-full bg-white border border-[#D4C3A3] hover:border-[#9A7B3E] text-[#1F1A14] py-2.5 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer"
              >
                Bespoke Bridal Inquiry / Customization
              </button>

              <button
                type="button"
                onClick={handleToggleWishlist}
                className="w-full inline-flex items-center justify-center gap-2 py-2 text-[13px] text-[#3A3127] hover:text-[#8B6D38] cursor-pointer"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isSaved ? "fill-[#8B6D38] text-[#8B6D38]" : ""
                  }`}
                />
                <span>{isSaved ? "Saved in Wishlist" : "Save to Wishlist"}</span>
              </button>
            </div>

            {/* Product Assurances Grid (Returnability, 7-Day Policy, Free Delivery, Secure Transaction) */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="flex items-start gap-2.5 rounded-xl bg-white border border-[#E6DEC8] p-3">
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    returnMode === "returnable"
                      ? "bg-[#E6F3EA] text-[#216B42]"
                      : "bg-[#F6EFE2] text-[#8B6D38]"
                  }`}
                >
                  {returnMode === "returnable" ? (
                    <RotateCcw className="w-4 h-4" />
                  ) : (
                    <Ban className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#1F1A14] leading-tight">
                    {returnMode === "returnable"
                      ? "Returnable Product"
                      : "Non-Returnable"}
                  </p>
                  <p className="text-[11px] text-[#6E6356] mt-0.5 leading-snug">
                    {returnMode === "returnable"
                      ? "Easy doorstep pickup"
                      : returnMode === "replacement"
                        ? "Hygiene-sealed piece"
                        : "Final handcrafted piece"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl bg-white border border-[#E6DEC8] p-3">
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    returnMode === "non-returnable"
                      ? "bg-[#F4ECEA] text-[#8B4338]"
                      : "bg-[#F6EFE2] text-[#8B6D38]"
                  }`}
                >
                  {returnMode === "returnable" ? (
                    <RotateCcw className="w-4 h-4" />
                  ) : returnMode === "replacement" ? (
                    <RefreshCw className="w-4 h-4" />
                  ) : (
                    <PackageX className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#1F1A14] leading-tight">
                    {returnMode === "returnable"
                      ? "7 Days Returnable"
                      : returnMode === "replacement"
                        ? "7 Days Replacement"
                        : "No Return / Swap"}
                  </p>
                  <p className="text-[11px] text-[#6E6356] mt-0.5 leading-snug">
                    {returnMode === "returnable"
                      ? "Unused with intact tag"
                      : returnMode === "replacement"
                        ? "Free replacement if damaged"
                        : "Made-to-order policy"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl bg-white border border-[#E6DEC8] p-3">
                <span className="w-8 h-8 rounded-lg bg-[#E6F3EA] text-[#216B42] flex items-center justify-center shrink-0">
                  <Truck className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#1F1A14] leading-tight">
                    Free Delivery
                  </p>
                  <p className="text-[11px] text-[#6E6356] mt-0.5 leading-snug">
                    Pan-India insured shipping
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl bg-white border border-[#E6DEC8] p-3">
                <span className="w-8 h-8 rounded-lg bg-[#F6EFE2] text-[#8B6D38] flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#1F1A14] leading-tight">
                    Secure Transaction
                  </p>
                  <p className="text-[11px] text-[#6E6356] mt-0.5 leading-snug">
                    Encrypted UPI &amp; Cards
                  </p>
                </div>
              </div>
            </div>

            {/* Always-Visible Pan-India PIN Code Availability Checker */}
            <div className="rounded-xl bg-[#F6F1E6] border border-[#E6DEC8] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1F1A14]">
                  <MapPin className="w-4 h-4 text-[#8B6D38] shrink-0" />
                  <span>Check Delivery &amp; Availability</span>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white border border-[#DED4BE] text-[#8B6D38]">
                  Pan India Delivery
                </span>
              </div>

              <form onSubmit={handleCheckPincode} className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter 6-digit PIN code (e.g. 712201)"
                  aria-label="Enter 6-digit Indian PIN code"
                  className="flex-1 min-w-0 bg-white border border-[#DED4BE] rounded-lg px-3 py-2 text-xs text-[#1F1A14] focus:outline-none focus:border-[#B59149]"
                />
                <button
                  type="submit"
                  disabled={checkingPin}
                  className="px-4 py-2 rounded-lg bg-white border border-[#C5A059] text-[#8B6D38] text-xs font-semibold hover:bg-[#FAF6EC] cursor-pointer shrink-0 inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {checkingPin && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{checkingPin ? "Checking..." : "Check"}</span>
                </button>
              </form>

              {pinError && <p className="text-xs text-red-700">{pinError}</p>}

              {serviceInfo && serviceInfo.serviceable && (
                <div className="bg-[#E6F3EA] border border-[#B8DEC5] text-[#216B42] px-3 py-2.5 rounded-lg text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {variant.stockQty > 0
                        ? `Available for Delivery to ${serviceInfo.city}, ${serviceInfo.state} (${serviceInfo.pincode})`
                        : `Deliverable to ${serviceInfo.city}, ${serviceInfo.state} (${serviceInfo.pincode}) — Currently Out of Stock`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#216B42]/90 pl-5.5">
                    Free Pan-India delivery by{" "}
                    <strong>{serviceInfo.estimatedDeliveryDate}</strong> via{" "}
                    {serviceInfo.courierName}.
                  </p>
                </div>
              )}
            </div>

            {/* 3 Expandable Accordions matching Screenshot 5 & PRD §3.1 */}
            <div className="border-t border-[#E2D8C3] divide-y divide-[#E2D8C3]">
              {/* Accordion 1: Product Specifications + Dynamic Price Breakdown */}
              <div>
                <button
                  type="button"
                  onClick={() => setOpenAccordion(openAccordion === 0 ? null : 0)}
                  className="w-full py-3.5 flex items-center justify-between text-[13.5px] font-medium text-[#1F1A14] cursor-pointer"
                >
                  <span>Product Specifications &amp; Dynamic Price Breakdown</span>
                  {openAccordion === 0 ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </button>
                {openAccordion === 0 && (
                  <div className="pb-4 space-y-3 text-xs text-[#4B4237]">
                    <div className="bg-[#F6F1E6] border border-[#E6DEC8] rounded-lg p-3.5 space-y-1.5">
                      <p className="font-semibold text-[#8B6D38] uppercase tracking-wider text-[11px]">
                        Transparent Dynamic Price Breakdown
                      </p>
                      <div className="flex justify-between">
                        <span>
                          Alloy &amp; Plating ({p.netWeightG}g {product.purity} ×{" "}
                          {formatINR(p.ratePerGram)}/g)
                        </span>
                        <span className="font-medium">{formatINR(p.metalValue)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>
                          Craftsmanship &amp; Making (
                          {p.makingChargeType === "percent"
                            ? `${p.makingChargeValue}%`
                            : "Flat Artisan"}
                          )
                        </span>
                        <span className="font-medium">{formatINR(p.makingCharges)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Faux Stone &amp; Bead Setting</span>
                        <span className="font-medium">{formatINR(p.stoneCharge)}</span>
                      </div>
                      <div className="flex justify-between border-t border-[#DFD4BC] pt-1.5 font-semibold text-[#1F1A14]">
                        <span>Subtotal (Taxable Base)</span>
                        <span>{formatINR(p.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-[#6E6356]">
                        <span>
                          Statutory GST ({settings.commerce.gstRatePercent}% HSN{" "}
                          {settings.commerce.hsnCode})
                        </span>
                        <span>{formatINR(p.gstAmount)}</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <p>
                        <strong>SKU:</strong> {variant.sku} &nbsp;|&nbsp;{" "}
                        <strong>Gross Wt:</strong> {p.grossWeightG}g &nbsp;|&nbsp;{" "}
                        <strong>Net Wt:</strong> {p.netWeightG}g
                      </p>
                      {Object.entries(product.specs).map(([k, v]) => (
                        <p key={k}>
                          <strong>{k}:</strong> {v}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Accordion 2: Quality & Anti-Tarnish Guarantee */}
              <div>
                <button
                  type="button"
                  onClick={() => setOpenAccordion(openAccordion === 1 ? null : 1)}
                  className="w-full py-3.5 flex items-center justify-between text-[13.5px] font-medium text-[#1F1A14] cursor-pointer"
                >
                  <span>Anti-Tarnish &amp; Quality Guarantee</span>
                  {openAccordion === 1 ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </button>
                {openAccordion === 1 && (
                  <div className="pb-4 text-xs text-[#4B4237] space-y-2">
                    <div className="flex items-start gap-2.5 bg-[#F6F1E6] border border-[#E6DEC8] rounded-lg p-3">
                      <ShieldCheck className="w-5 h-5 text-[#8B6D38] shrink-0" />
                      <div>
                        <p className="font-semibold text-[#1F1A14]">
                          DEVI Quality Seal ({product.purity}) • Code: {product.hallmarkCertNo}
                        </p>
                        <p className="mt-0.5 text-[#6E6356]">
                          Checked at {product.hallmarkCenter}. {settings.commerce.warrantyText}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Accordion 3: Shipping, Returns & Insurance + PIN Code Lookup */}
              <div>
                <button
                  type="button"
                  onClick={() => setOpenAccordion(openAccordion === 2 ? null : 2)}
                  className="w-full py-3.5 flex items-center justify-between text-[13.5px] font-medium text-[#1F1A14] cursor-pointer"
                >
                  <span>Shipping, Returns &amp; Insurance</span>
                  {openAccordion === 2 ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </button>
                {openAccordion === 2 && (
                  <div className="pb-4 space-y-2 text-xs text-[#4B4237]">
                    <p>
                      <strong>Pan-India Free Delivery:</strong> 100% insured nationwide dispatch via BlueDart Air / Shiprocket to all serviceable Indian PIN codes at ₹0 delivery charge.
                    </p>
                    <p>
                      <strong>Return &amp; Replacement Policy:</strong>{" "}
                      {returnMode === "returnable"
                        ? "This creation is eligible for a 7-day return or size exchange when unworn with intact DEVI security seal."
                        : returnMode === "replacement"
                          ? "Due to hygiene standards, this piece is non-returnable for refund, but covered by a free 7-day replacement for transit damage or manufacturing defects."
                          : "This custom-crafted creation is non-returnable (final sale)."}
                    </p>
                    <div className="flex flex-wrap gap-3 pt-1">
                      <Link href="/legal?tab=shipping" className="text-[#8B6D38] font-semibold hover:underline">
                        View Shipping Policy →
                      </Link>
                      <Link href="/legal?tab=refund" className="text-[#8B6D38] font-semibold hover:underline">
                        View Return Policy →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Complete the Bridal Look */}
        <section className="mt-12 sm:mt-14 pt-8 border-t border-[#E2D8C3]">
          <h2 className="font-serif text-2xl font-medium text-[#1F1A14] mb-6">
            Complete the Bridal Look
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {product.related.slice(0, 3).map((rel) => (
              <Link key={rel.id} href={`/products/${rel.slug}`} className="group block">
                <div className="relative aspect-[4/3] rounded-xl bg-[#F5F0E6] border border-[#EAE1CE] overflow-hidden">
                  <img
                    src={rel.primaryImage}
                    alt={rel.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/85 flex items-center justify-center border border-[#E6DEC8]">
                    <Heart className="w-3.5 h-3.5 text-[#6E6356]" />
                  </span>
                </div>
                <p className="mt-2.5 text-[13.5px] font-medium text-[#1F1A14] group-hover:text-[#8B6D38]">
                  {rel.name}
                </p>
                <p className="text-[13.5px] font-semibold text-[#5B5044]">
                  {formatINR(rel.displayPrice)}
                </p>
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* High-Res Zoom Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative max-w-2xl w-full bg-[#4A141C] rounded-2xl overflow-hidden border border-[#C5A059]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={images[activeImageIdx] || images[0]}
              alt="Zoomed Jewel"
              className="w-full h-full object-contain hover:scale-125 transition-transform duration-300"
            />
          </div>
        </div>
      )}

      {/* Interactive 360-Degree Rotation Modal (PRD §3.1) */}
      {spinOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setSpinOpen(false)}
        >
          <div
            className="bg-[#FAF7F0] rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-4 border border-[#D4B980]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold">
                360° Interactive Atelier View
              </h3>
              <button
                type="button"
                onClick={() => setSpinOpen(false)}
                className="cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-square rounded-xl bg-[#4A141C] flex items-center justify-center overflow-hidden">
              <img
                src={images[Math.abs(Math.round(spinAngle / 90)) % images.length]}
                alt="360 view"
                style={{
                  transform: `perspective(900px) rotateY(${spinAngle}deg)`,
                  transition: "transform 0.15s ease-out",
                }}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-[#6E6356]">
                <span>Drag slider to inspect facets</span>
                <span>{spinAngle}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={spinAngle}
                onChange={(e) => setSpinAngle(Number(e.target.value))}
                className="w-full accent-[#C5A059]"
              />
            </div>
          </div>
        </div>
      )}

      <StorefrontFooter />
      <BespokeModal
        open={bespokeOpen}
        onClose={() => setBespokeOpen(false)}
        productId={product.id}
        productName={product.name}
      />
    </div>
  );
}
