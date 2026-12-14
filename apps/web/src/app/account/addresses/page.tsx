"use client";

import React, { useState } from "react";
import { MapPin, Trash2, ShieldCheck } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { AccountSidebar } from "@/components/AccountSidebar";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function AccountAddressesPage() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
  });
  const [pan, setPan] = useState("");
  const [msg, setMsg] = useState("");

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/users/me/addresses", {
      method: "PUT",
      body: JSON.stringify({ ...form, isDefault: false }),
    });
    setForm({ fullName: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" });
    await refreshUser();
  };

  const removeAddress = async (id: string) => {
    await apiFetch(`/users/me/addresses/${id}`, { method: "DELETE" });
    await refreshUser();
  };

  const savePan = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    await apiFetch("/users/me/kyc", {
      method: "PATCH",
      body: JSON.stringify({ panNumber: pan }),
    });
    setPan("");
    setMsg("PAN verified & encrypted (AES-256) on your profile.");
    await refreshUser();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader />
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-3">
            <AccountSidebar />
          </div>
          <div className="lg:col-span-9 space-y-6">
            <h1 className="font-serif text-3xl font-medium">Addresses &amp; Billing KYC</h1>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {user?.addresses.map((addr) => (
                <div key={addr.id} className="devi-card p-5 space-y-1.5 relative">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                      <MapPin className="w-4 h-4 text-[#8B6D38]" /> {addr.fullName}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeAddress(addr.id)}
                      className="text-[#6E6356] hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#4B4237]">{addr.line1} {addr.line2}</p>
                  <p className="text-xs text-[#4B4237]">{addr.city}, {addr.state} — {addr.pincode}</p>
                  <p className="text-xs text-[#6E6356]">Phone: {addr.phone}</p>
                </div>
              ))}
            </div>

            <form onSubmit={addAddress} className="devi-card p-6 space-y-4">
              <h2 className="font-serif text-xl font-medium">Add New Delivery Address</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <input required placeholder="Mobile Number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <input required placeholder="Address Line 1" value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} className="sm:col-span-2 bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <input required maxLength={6} placeholder="6-digit PIN" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
              </div>
              <button type="submit" className="devi-gold-btn px-5 py-2 rounded-lg text-xs font-semibold cursor-pointer">
                Save Address
              </button>
            </form>

            <form onSubmit={savePan} className="devi-card p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="w-4 h-4 text-[#8B6D38]" />
                <span>Statutory PAN KYC (Orders ≥ ₹2,00,000)</span>
              </div>
              {user?.panVerified && (
                <p className="text-xs text-[#216B42]">
                  Verified PAN ending in {user.panLast4} (AES-256 encrypted)
                </p>
              )}
              {msg && <p className="text-xs text-[#216B42]">{msg}</p>}
              <div className="flex flex-col sm:flex-row gap-2 max-w-sm">
                <input required maxLength={10} placeholder="ABCDE1234F" value={pan} onChange={(e) => setPan(e.target.value.toUpperCase())} className="flex-1 min-w-0 bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs uppercase" />
                <button type="submit" className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer shrink-0">
                  Update PAN
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
