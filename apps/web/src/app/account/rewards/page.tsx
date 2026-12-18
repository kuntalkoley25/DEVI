"use client";

import React from "react";
import { Sparkles, Gift } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { AccountSidebar } from "@/components/AccountSidebar";
import { useAuth } from "@/context/AuthContext";

export default function AccountRewardsPage() {
  const { user } = useAuth();
  const pts = user?.rewardPoints ?? 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader />
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-3">
            <AccountSidebar />
          </div>
          <div className="lg:col-span-9 space-y-5">
            <h1 className="font-serif text-3xl font-medium">Devi Elite Rewards</h1>
            <div className="devi-soft-card p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#8B6D38] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> {user?.tier || "DEVI Member"}
                </p>
                <p className="font-serif text-4xl font-semibold mt-1">
                  {pts.toLocaleString("en-IN")} Points
                </p>
                <p className="text-xs text-[#6E6356] mt-1">
                  Redeemable on craftsmanship charges &amp; signature collections (1 pt = ₹1 value).
                </p>
              </div>
              <Gift className="w-12 h-12 text-[#B59149]" />
            </div>
          </div>
        </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
