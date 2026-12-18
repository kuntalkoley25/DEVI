"use client";

import React, { useState } from "react";
import { MapPin, Trash2, ShieldCheck, Pencil } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { AccountSidebar } from "@/components/AccountSidebar";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const EMPTY_FORM = {
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  pincode: "",
  isDefault: false,
};

export default function AccountAddressesPage() {
  const { user, refreshUser } = useAuth();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [addrError, setAddrError] = useState("");
  const [addrMsg, setAddrMsg] = useState("");
  const [savingAddr, setSavingAddr] = useState(false);
  const [pan, setPan] = useState("");
  const [msg, setMsg] = useState("");

  const saveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrError("");
    setAddrMsg("");

    if (!form.line2.trim() || form.line2.trim().length < 2) {
      setAddrError("Please enter your nearest landmark (at least 2 characters).");
      return;
    }

    setSavingAddr(true);
    try {
      await apiFetch("/users/me/addresses", {
        method: "PUT",
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          line1: form.line1.trim(),
          line2: form.line2.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
          isDefault: form.isDefault || !user?.addresses?.length,
        }),
      });
      setForm(EMPTY_FORM);
      setEditingId(null);
      setAddrMsg(editingId ? "Delivery address updated." : "Delivery address saved to your account.");
      await refreshUser();
    } catch (err) {
      setAddrError(err instanceof Error ? err.message : "Could not save delivery address.");
    } finally {
      setSavingAddr(false);
    }
  };

  const startEditAddress = (addr: {
    id: string;
    fullName: string;
    phone: string;
    line1: string;
    line2?: string | null;
    city: string;
    state: string;
    pincode: string;
    isDefault: boolean;
  }) => {
    setAddrError("");
    setAddrMsg("");
    setEditingId(addr.id);
    setForm({
      fullName: addr.fullName,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 || "",
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
      isDefault: addr.isDefault,
    });
  };

  const removeAddress = async (id: string) => {
    await apiFetch(`/users/me/addresses/${id}`, { method: "DELETE" });
    if (editingId === id) {
      setEditingId(null);
      setForm(EMPTY_FORM);
    }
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

            {user && user.addresses.length === 0 && (
              <div className="devi-soft-card p-4 text-xs text-[#4B4237]">
                <strong className="text-[#1F1A14]">Delivery address required:</strong> Save your
                delivery address with your nearest landmark here or during checkout before placing
                an order.
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {user?.addresses.map((addr) => {
                const missingLandmark = !addr.line2 || addr.line2.trim().length < 2;
                return (
                  <div key={addr.id} className="devi-card p-5 space-y-1.5 relative">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                        <MapPin className="w-4 h-4 text-[#8B6D38]" /> {addr.fullName}
                        {addr.isDefault && (
                          <span className="px-2 py-0.5 rounded-full bg-[#F5EAD4] border border-[#E6D4AC] text-[10px] font-semibold text-[#8B6D38]">
                            Default
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditAddress(addr)}
                          title="Edit address"
                          className="text-[#6E6356] hover:text-[#8B6D38] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAddress(addr.id)}
                          title="Delete address"
                          className="text-[#6E6356] hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-[#4B4237]">{addr.line1}</p>
                    {missingLandmark ? (
                      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                        Nearest landmark missing —{" "}
                        <button
                          type="button"
                          onClick={() => startEditAddress(addr)}
                          className="font-semibold underline cursor-pointer"
                        >
                          add landmark
                        </button>
                      </p>
                    ) : (
                      <p className="text-xs text-[#4B4237]">
                        <span className="font-medium text-[#1F1A14]">Nearest Landmark:</span>{" "}
                        {addr.line2}
                      </p>
                    )}
                    <p className="text-xs text-[#4B4237]">{addr.city}, {addr.state} — {addr.pincode}</p>
                    <p className="text-xs text-[#6E6356]">Phone: {addr.phone}</p>
                  </div>
                );
              })}
            </div>

            <form onSubmit={saveAddress} className="devi-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-medium">
                  {editingId ? "Update Delivery Address" : "Add New Delivery Address"}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setForm(EMPTY_FORM);
                      setAddrError("");
                    }}
                    className="text-xs text-[#8B6D38] underline cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              {addrError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-lg">
                  {addrError}
                </div>
              )}
              {addrMsg && (
                <div className="bg-[#E6F3EA] border border-[#BFE0CA] text-[#216B42] text-xs px-3 py-2 rounded-lg">
                  {addrMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Full Name *" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <input required placeholder="Mobile Number (10 digits) *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <input required placeholder="House / Flat / Street Address *" value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} className="sm:col-span-2 bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <input required minLength={2} placeholder="Nearest Landmark (e.g. Near City Mall, Opp. Metro Gate) *" value={form.line2} onChange={(e) => setForm({ ...form, line2: e.target.value })} className="sm:col-span-2 bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <input required placeholder="City *" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <input required placeholder="State *" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <input required maxLength={6} placeholder="6-digit PIN Code *" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs" />
                <label className="inline-flex items-center gap-2 text-xs text-[#4B4237] px-1">
                  <input
                    type="checkbox"
                    checked={form.isDefault}
                    onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                    className="accent-[#B59149]"
                  />
                  <span>Set as default delivery address</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={savingAddr}
                className="devi-gold-btn px-5 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingAddr ? "Saving..." : editingId ? "Update Address" : "Save Address"}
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
