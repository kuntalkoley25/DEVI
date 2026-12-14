"use client";

import React, { useState } from "react";
import { X, Calendar, CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export function BespokeModal({
  open,
  onClose,
  productId,
  productName,
}: {
  open: boolean;
  onClose: () => void;
  productId?: string;
  productName?: string;
}) {
  const { user } = useAuth();
  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone || "");
  const [customerEmail, setCustomerEmail] = useState(user?.email || "");
  const [atelierCity, setAtelierCity] = useState("Mumbai Flagship Atelier");
  const [preferredDate, setPreferredDate] = useState("2026-12-20 03:00 PM");
  const [notes, setNotes] = useState(
    productName ? `Customization inquiry for ${productName}` : ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiFetch("/appointments", {
        method: "POST",
        body: JSON.stringify({
          customerName: customerName || user?.name || "Guest",
          customerPhone: customerPhone || user?.phone || "",
          customerEmail,
          productId,
          preferredDate,
          atelierCity,
          notes,
        }),
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not book consultation.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-xl relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-[#6E6356] hover:text-[#1F1A14] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-[#8B6D38] mx-auto" />
            <h3 className="font-serif text-2xl font-semibold">
              Private Atelier Confirmed
            </h3>
            <p className="text-sm text-[#6E6356]">
              Our master bridal stylist at <strong>{atelierCity}</strong> will
              host you on <strong>{preferredDate}</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                onClose();
              }}
              className="devi-gold-btn px-6 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <p className="text-[11px] font-bold tracking-[0.16em] text-[#8B6D38] uppercase">
                ✦ BESPOKE BRIDAL CONCIERGE ✦
              </p>
              <h3 className="font-serif text-2xl font-semibold mt-1">
                Book Private Consultation
              </h3>
              {productName && (
                <p className="text-xs text-[#6E6356] mt-0.5">
                  Regarding: {productName}
                </p>
              )}
            </div>

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                {error}
              </p>
            )}

            <div className="space-y-3">
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Full Name"
                className="w-full bg-white border border-[#DED4BE] rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59149]"
              />
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="10-digit Mobile Number"
                className="w-full bg-white border border-[#DED4BE] rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59149]"
              />
              <select
                value={atelierCity}
                onChange={(e) => setAtelierCity(e.target.value)}
                className="w-full bg-white border border-[#DED4BE] rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59149]"
              >
                <option>Mumbai Flagship Atelier (Kala Ghoda)</option>
                <option>New Delhi Atelier (Mehrauli)</option>
                <option>Jaipur Heritage Salon (Johari Bazar)</option>
                <option>Virtual Video Bridal Styling</option>
              </select>
              <div className="flex items-center gap-2 bg-white border border-[#DED4BE] rounded-lg px-3.5 py-2.5">
                <Calendar className="w-4 h-4 text-[#8B6D38]" />
                <input
                  type="text"
                  required
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  placeholder="Preferred Date & Time"
                  className="w-full text-sm focus:outline-none"
                />
              </div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Sizing, gemstone preference, or customization notes..."
                className="w-full bg-white border border-[#DED4BE] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#B59149]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full devi-gold-btn py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Reserving Salon..." : "Confirm Private Appointment →"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
