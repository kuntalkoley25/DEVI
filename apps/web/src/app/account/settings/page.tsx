"use client";

import React, { useState } from "react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { AccountSidebar } from "@/components/AccountSidebar";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function AccountSettingsPage() {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/users/me", {
      method: "PATCH",
      body: JSON.stringify({ name, email }),
    });
    await refreshUser();
    setSaved(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader />
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-3">
            <AccountSidebar />
          </div>
          <div className="lg:col-span-9 space-y-5">
            <h1 className="font-serif text-3xl font-medium">Account Settings</h1>
            <form onSubmit={handleSave} className="devi-card p-6 max-w-lg space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5B5044]">Full Name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-sm" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5B5044]">Email Address</label>
                <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-sm" />
              </div>
              <button type="submit" className="devi-gold-btn px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer">
                {saved ? "Saved ✓" : "Save Profile Changes"}
              </button>
            </form>
          </div>
        </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
