"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Truck,
  MapPin,
  Package,
  MessageSquare,
  Search,
  User,
  Heart,
  ShoppingBag,
  Menu,
  X,
  Loader2,
} from "lucide-react";
import { DeviLogo } from "./DeviLogo";
import { useAuth } from "@/context/AuthContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import {
  DetectedLocation,
  detectExactLocation,
  formatLocationLabel,
  loadSavedLocation,
} from "@/lib/location";

export function StorefrontHeader({
  onOpenBespoke,
}: {
  onOpenBespoke?: () => void;
}) {
  const { user, cartCount } = useAuth();
  const { settings } = useStoreSettings();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [detectedLocation, setDetectedLocation] = useState<DetectedLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");

  useEffect(() => {
    setDetectedLocation(loadSavedLocation());
  }, []);

  const handleLocationClick = async () => {
    setLocationError("");
    setLocating(true);
    try {
      const loc = await detectExactLocation();
      setDetectedLocation(loc);
    } catch (err) {
      setLocationError(
        err instanceof Error ? err.message : "Could not detect your exact location."
      );
    } finally {
      setLocating(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/shop?search=${encodeURIComponent(q)}` : "/shop");
  };

  const firstName = user?.name?.split(" ")[0];

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F0]/95 backdrop-blur-sm border-b border-[#E6DEC8]">
      {/* Top Utility Bar */}
      <div className="bg-[#F6F1E6] border-b border-[#EAE2D0] text-[11px] sm:text-[11.5px] text-[#5B5044]">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 min-h-8 py-1 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Truck className="w-3.5 h-3.5 text-[#9A7B3E] shrink-0" />
              <span className="truncate">{settings.header.topBarAnnouncement}</span>
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {settings.header.showLocationButton && (
              <button
                type="button"
                onClick={handleLocationClick}
                title={
                  locationError ||
                  detectedLocation?.fullAddress ||
                  "Detect your exact location"
                }
                className="hidden md:inline-flex items-center gap-1 hover:text-[#8B6D38] transition-colors cursor-pointer max-w-[300px]"
              >
                {locating ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#9A7B3E] animate-spin shrink-0" />
                ) : (
                  <MapPin className="w-3.5 h-3.5 text-[#9A7B3E] shrink-0" />
                )}
                <span className="truncate">
                  {locating
                    ? "Detecting location..."
                    : locationError
                      ? "Location unavailable"
                      : detectedLocation
                        ? formatLocationLabel(detectedLocation)
                        : "Atelier Locator"}
                </span>
              </button>
            )}
            {settings.header.showLocationButton && settings.header.showTrackOrder && (
              <span className="hidden md:inline text-[#D5C9B2]">|</span>
            )}
            {settings.header.showTrackOrder && (
              <Link
                href={user ? "/account/orders" : "/login"}
                className="inline-flex items-center gap-1 hover:text-[#8B6D38] transition-colors"
              >
                <Package className="w-3.5 h-3.5 text-[#9A7B3E]" />
                <span>Track Order</span>
              </Link>
            )}
            {settings.header.showBespokeButton && (
              <>
                <span className="hidden sm:inline text-[#D5C9B2]">|</span>
                {onOpenBespoke ? (
                  <button
                    type="button"
                    onClick={onOpenBespoke}
                    className="hidden sm:inline-flex items-center gap-1 hover:text-[#8B6D38] transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#9A7B3E]" />
                    <span>Bespoke Consultation</span>
                  </button>
                ) : (
                  <Link
                    href="/account/appointments"
                    className="hidden sm:inline-flex items-center gap-1 hover:text-[#8B6D38] transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#9A7B3E]" />
                    <span>Bespoke Consultation</span>
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Nav Bar */}
      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 -ml-1 text-[#3A3127] rounded-lg hover:bg-[#EFE7D6] cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <Link href="/" className="shrink-0">
            <DeviLogo compact />
          </Link>
        </div>

        <nav className="hidden lg:flex items-center gap-6 xl:gap-7 text-[12.5px] font-medium tracking-[0.08em] text-[#2A231B]">
          {settings.header.navLinks.map((nav, idx) => (
            <Link
              key={`${nav.href}-${idx}`}
              href={nav.href}
              className="hover:text-[#8B6D38] transition-colors whitespace-nowrap"
            >
              {nav.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3 sm:gap-4 pr-1 sm:pr-0 shrink-0">
          <form
            onSubmit={handleSearch}
            className="hidden md:flex items-center border-b border-[#CFC3AB] focus-within:border-[#8B6D38] pb-1 w-48 lg:w-56"
          >
            <Search className="w-4 h-4 text-[#7C7163] mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="w-full bg-transparent text-[13px] text-[#1F1A14] placeholder:text-[#8C8072] focus:outline-none"
            />
          </form>

          <Link
            href={user ? "/account" : "/login"}
            className="inline-flex items-center gap-1.5 text-[13px] text-[#2A231B] hover:text-[#8B6D38] transition-colors"
          >
            <User className="w-[19px] h-[19px] stroke-[1.6]" />
            {firstName && <span className="hidden sm:inline font-medium">Hi, {firstName}</span>}
          </Link>

          <Link
            href={user ? "/account/wishlist" : "/login"}
            aria-label="Wishlist"
            className="text-[#2A231B] hover:text-[#8B6D38] transition-colors"
          >
            <Heart className="w-[19px] h-[19px] stroke-[1.6]" />
          </Link>

          <Link
            href="/bag"
            aria-label="Shopping Bag"
            className="relative text-[#2A231B] hover:text-[#8B6D38] transition-colors"
          >
            <ShoppingBag className="w-[19px] h-[19px] stroke-[1.6]" />
            <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C5A059] text-[#1F1A14] text-[10px] font-bold flex items-center justify-center">
              {cartCount}
            </span>
          </Link>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E6DEC8] bg-[#FAF7F0] px-4 py-4 space-y-3 shadow-lg max-h-[80vh] overflow-y-auto">
          <form
            onSubmit={(e) => {
              handleSearch(e);
              setMobileOpen(false);
            }}
            className="flex items-center bg-white border border-[#E6DEC8] rounded-lg px-3 py-2"
          >
            <Search className="w-4 h-4 text-[#7C7163] mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search necklaces, kundan, rings..."
              className="w-full min-w-0 bg-transparent text-sm focus:outline-none"
            />
          </form>
          <div className="flex flex-col divide-y divide-[#EDE6D6] text-sm font-medium text-[#2A231B]">
            {settings.header.navLinks.map((nav, idx) => (
              <Link
                key={`mob-${nav.href}-${idx}`}
                href={nav.href}
                onClick={() => setMobileOpen(false)}
                className="py-2.5 hover:text-[#8B6D38]"
              >
                {nav.label}
              </Link>
            ))}
            <Link
              href={user ? "/account" : "/login"}
              onClick={() => setMobileOpen(false)}
              className="py-2.5 hover:text-[#8B6D38]"
            >
              {user ? "MY ACCOUNT" : "SIGN IN / REGISTER"}
            </Link>
            <Link
              href={user ? "/account/orders" : "/login"}
              onClick={() => setMobileOpen(false)}
              className="py-2.5 hover:text-[#8B6D38]"
            >
              ORDERS &amp; TRACKING
            </Link>
            {settings.header.showBespokeButton && (
              onOpenBespoke ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenBespoke();
                  }}
                  className="py-2.5 text-left inline-flex items-center gap-2 text-[#2A231B] hover:text-[#8B6D38] cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-[#9A7B3E]" />
                  <span>BESPOKE CONSULTATION</span>
                </button>
              ) : (
                <Link
                  href="/account/appointments"
                  onClick={() => setMobileOpen(false)}
                  className="py-2.5 inline-flex items-center gap-2 hover:text-[#8B6D38]"
                >
                  <MessageSquare className="w-4 h-4 text-[#9A7B3E]" />
                  <span>BESPOKE CONSULTATION</span>
                </Link>
              )
            )}
            {settings.header.showLocationButton && (
              <button
                type="button"
                onClick={() => {
                  void handleLocationClick();
                }}
                className="py-2.5 inline-flex items-center gap-1.5 text-left text-[#8B6D38] cursor-pointer"
              >
                {locating ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <MapPin className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {locating
                    ? "Detecting location..."
                    : locationError
                      ? "Location unavailable (tap to retry)"
                      : detectedLocation
                        ? formatLocationLabel(detectedLocation)
                        : "Atelier Locator (Detect Location)"}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
