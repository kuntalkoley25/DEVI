"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bell, Menu, Plus, Search } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

export interface TopNavTab<K extends string> {
  key: K;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

interface TopNavProps<K extends string> {
  tabs: TopNavTab<K>[];
  activeSection: K;
  onSelectSection: (key: K) => void;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  unreadCount: number;
  notifOpen: boolean;
  onToggleNotif: () => void;
  notifContainerRef: React.RefObject<HTMLDivElement | null>;
  notifDropdown: React.ReactNode;
  dark: boolean;
  onToggleDark: () => void;
  userName?: string | null;
  userAvatarUrl?: string | null;
  onOpenProfile: () => void;
  onPrimaryAction: () => void;
  onOpenMobileDrawer: () => void;
}

function getInitials(name?: string | null): string {
  if (!name) return "KK";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function TopNav<K extends string>({
  tabs,
  activeSection,
  onSelectSection,
  searchTerm,
  onSearchChange,
  unreadCount,
  onToggleNotif,
  notifContainerRef,
  notifDropdown,
  dark,
  onToggleDark,
  userName,
  userAvatarUrl,
  onOpenProfile,
  onPrimaryAction,
  onOpenMobileDrawer,
}: TopNavProps<K>) {
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors ${
        dark
          ? "bg-[#0D0D0D]/90 border-[#262626]"
          : "bg-[#FAF7F0]/90 border-[#E6DEC8]"
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2.5">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileDrawer}
            aria-label="Open menu"
            className={`xl:hidden p-2 -ml-1 rounded-full transition-colors cursor-pointer ${
              dark ? "hover:bg-[#1E1E1E] text-white" : "hover:bg-[#EFE7D6] text-[#1F1A14]"
            }`}
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link href="/" className="flex items-center gap-2 group">
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-serif text-lg font-bold tracking-tight border transition-colors ${
                dark
                  ? "bg-[#171717] border-[#2E2E2E] text-[#C5A059]"
                  : "bg-[#1F1A14] border-[#1F1A14] text-[#C5A059]"
              }`}
            >
              D
            </span>
            <div className="leading-tight hidden sm:block">
              <span className="font-serif text-[15px] font-semibold tracking-wide block">
                DEVI
              </span>
              <span
                className={`text-[10px] font-medium hidden 2xl:block ${
                  dark ? "text-[#A3A3A3]" : "text-[#6E6356]"
                }`}
              >
                KK Jewellery Admin
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Floating Pill Nav Container */}
        <nav
          aria-label="Admin sections"
          className={`hidden xl:flex items-center gap-0.5 p-1 rounded-full border min-w-0 max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            dark
              ? "bg-[#171717] border-[#262626]"
              : "bg-[#F5EFE2] border-[#E6DEC8]"
          }`}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onSelectSection(tab.key)}
                className={`relative px-2.5 2xl:px-3 py-1.5 rounded-full text-[11.5px] 2xl:text-xs font-medium inline-flex items-center gap-1 2xl:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? dark
                      ? "text-[#0D0D0D]"
                      : "text-[#FAF7F0]"
                    : dark
                      ? "text-[#A3A3A3] hover:text-white"
                      : "text-[#4B4237] hover:text-[#1F1A14]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="admin-topnav-active-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className={`absolute inset-0 rounded-full ${
                      dark ? "bg-white" : "bg-[#1F1A14]"
                    }`}
                  />
                )}
                <Icon
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    isActive
                      ? dark
                        ? "text-[#0D0D0D]"
                        : "text-[#C5A059]"
                      : dark
                        ? "text-[#A3A3A3]"
                        : "text-[#8B6D38]"
                  }`}
                />
                <span className="relative z-10">{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`relative z-10 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums ${
                      isActive
                        ? dark
                          ? "bg-[#171717] text-white"
                          : "bg-[#C5A059] text-[#1F1A14]"
                        : dark
                          ? "bg-[#262626] text-[#E6C783]"
                          : "bg-[#E6DAC2] text-[#6E5629]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Search (⌘K), Bell, ThemeToggle, Avatar, + New */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            className={`hidden md:flex items-center rounded-full border px-2.5 py-1.5 w-32 xl:w-36 2xl:w-52 transition-colors ${
              dark
                ? "bg-[#171717] border-[#262626] focus-within:border-[#525252]"
                : "bg-white border-[#E6DEC8] focus-within:border-[#C5A059]"
            }`}
          >
            <Search
              className={`w-3.5 h-3.5 mr-1.5 shrink-0 ${
                dark ? "text-[#737373]" : "text-[#8C8072]"
              }`}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search..."
              aria-label="Search admin workspace"
              className="w-full min-w-0 text-xs bg-transparent focus:outline-none"
            />
            <kbd
              className={`hidden 2xl:inline-block ml-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold shrink-0 ${
                dark
                  ? "bg-[#242424] text-[#A3A3A3]"
                  : "bg-[#F5EFE2] text-[#6E6356]"
              }`}
            >
              ⌘K
            </kbd>
          </div>

          <div className="relative" ref={notifContainerRef}>
            <button
              type="button"
              onClick={onToggleNotif}
              aria-label="Notifications"
              className={`relative w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                dark
                  ? "bg-[#171717] border-[#262626] text-white hover:bg-[#242424]"
                  : "bg-white border-[#E6DEC8] text-[#1F1A14] hover:bg-[#F5EFE2]"
              }`}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#C5A059] text-[#1F1A14] text-[9.5px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
            {notifDropdown}
          </div>

          <ThemeToggle dark={dark} onToggle={onToggleDark} />

          <button
            type="button"
            onClick={onOpenProfile}
            title={`Admin profile (${userName || "Manager"})`}
            className={`w-9 h-9 rounded-full border flex items-center justify-center overflow-hidden text-xs font-bold transition-colors cursor-pointer ${
              dark
                ? "bg-[#171717] border-[#333333] text-white hover:border-[#C5A059]"
                : "bg-[#EFE4CE] border-[#D4B980] text-[#1F1A14] hover:border-[#8B6D38]"
            }`}
          >
            {userAvatarUrl ? (
              <img
                src={userAvatarUrl}
                alt={userName || "Admin"}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{getInitials(userName)}</span>
            )}
          </button>

          <button
            type="button"
            onClick={onPrimaryAction}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
              dark
                ? "bg-white text-[#0D0D0D] hover:bg-[#E5E5E5]"
                : "bg-[#1F1A14] text-[#FAF7F0] hover:bg-[#332A20]"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>
      </div>

      {/* Tablet / Mobile Pill Strip */}
      <div
        className={`xl:hidden flex gap-1.5 overflow-x-auto px-3 sm:px-6 py-2 border-t ${
          dark
            ? "bg-[#121212] border-[#262626]"
            : "bg-[#F5EFE2] border-[#E6DEC8]"
        }`}
      >
        {tabs.map((tab) => {
          const isActive = activeSection === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onSelectSection(tab.key)}
              className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                isActive
                  ? dark
                    ? "bg-white text-[#0D0D0D]"
                    : "bg-[#1F1A14] text-[#FAF7F0]"
                  : dark
                    ? "bg-[#171717] border border-[#262626] text-[#A3A3A3]"
                    : "bg-white border border-[#DED4BE] text-[#4B4237]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#C5A059] text-[#1F1A14] text-[10px] font-bold">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
}
