"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Package,
  Heart,
  MapPin,
  Gift,
  Calendar,
  Settings,
  LogOut,
  Sparkles,
  User,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function AccountSidebar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const navItems = [
    { href: "/account", label: "Dashboard", icon: Home },
    {
      href: "/account/orders",
      label: `Orders & Tracking`,
      icon: Package,
    },
    {
      href: "/account/wishlist",
      label: `Saved Wishlist (${user?.stats.wishlistCount ?? 0} items)`,
      icon: Heart,
    },
    { href: "/account/addresses", label: "Addresses & Billing", icon: MapPin },
    {
      href: "/account/rewards",
      label: `Devi Rewards (${(user?.rewardPoints ?? 2450).toLocaleString("en-IN")} pts)`,
      icon: Gift,
    },
    {
      href: "/account/appointments",
      label: "Bespoke Appointments",
      icon: Calendar,
    },
    { href: "/account/settings", label: "Account Settings", icon: Settings },
  ];

  return (
    <aside className="devi-card p-4 sm:p-5 space-y-4 sm:space-y-5">
      {/* Compact Member Row on Mobile/Tablet (< lg), Full Avatar Card on Desktop (lg+) */}
      <div className="flex lg:flex-col items-center justify-between lg:justify-center lg:text-center gap-3 pt-0.5 lg:pt-1">
        <div className="flex lg:flex-col items-center gap-3 lg:gap-0 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 lg:w-20 lg:h-20 rounded-full overflow-hidden border-2 border-[#D4B980] shadow-sm bg-[#F5EAD4] flex items-center justify-center shrink-0">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-6 h-6 lg:w-8 lg:h-8 text-[#8B6D38]" />
            )}
          </div>
          <div className="min-w-0 lg:flex lg:flex-col lg:items-center">
            <h2 className="lg:mt-3 font-serif text-lg sm:text-xl font-semibold text-[#1F1A14] truncate">
              {user?.name || "DEVI Member"}
            </h2>
            <div className="mt-0.5 lg:mt-1.5 inline-flex items-center gap-1 px-2.5 lg:px-3 py-0.5 rounded-full bg-[#F5EAD4] border border-[#E6D4AC] text-[9.5px] lg:text-[10px] font-bold tracking-[0.08em] text-[#8B6D38] uppercase">
              <Sparkles className="w-2.5 h-2.5 shrink-0" />
              <span>DEVI MEMBER</span>
              <Sparkles className="w-2.5 h-2.5 shrink-0" />
            </div>
            <p className="mt-1 lg:mt-1.5 text-[11px] lg:text-[11.5px] text-[#6E6356] truncate">
              {user?.tier || "Member"} • Since {user?.memberSince || new Date().getFullYear()}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6DEC8] text-xs font-medium text-[#5B5044] hover:bg-[#FAF6EC] shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-[#6E6356]" />
          <span>Log Out</span>
        </button>
      </div>

      {/* Horizontal Pill Navigation on Mobile/Tablet (< lg) */}
      <nav className="flex lg:hidden gap-2 overflow-x-auto pb-1 border-t border-[#EDE6D6] pt-3 -mx-1 px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={`mob-${item.href}`}
              href={item.href}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-full text-xs whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? "bg-[#C5A059] text-[#1F1A14] font-semibold"
                  : "bg-[#FAF6EC] text-[#3A3127] border border-[#E7DAC0]"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Desktop Vertical Sidebar Navigation (lg+) */}
      <div className="hidden lg:block border-t border-[#EDE6D6] pt-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13px] transition-colors ${
                active
                  ? "bg-[#F5EFE2] text-[#8B6D38] font-semibold border border-[#E7DAC0]"
                  : "text-[#3A3127] hover:bg-[#FAF6EC]"
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active ? "text-[#9A7B3E]" : "text-[#6E6356]"
                }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13px] text-[#5B5044] hover:bg-[#FAF6EC] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-[#6E6356]" />
          <span>Log Out</span>
        </button>
      </div>
    </aside>
  );
}
