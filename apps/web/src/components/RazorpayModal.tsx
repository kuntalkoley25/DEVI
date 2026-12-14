"use client";

import React, { useState } from "react";
import { ShieldCheck, CreditCard, Smartphone, Landmark, X } from "lucide-react";
import { formatINR } from "@/lib/api";

export function RazorpaySandboxModal({
  open,
  orderNumber,
  razorpayOrderId,
  amount,
  onSuccess,
  onClose,
}: {
  open: boolean;
  orderNumber: string;
  razorpayOrderId: string;
  amount: number;
  onSuccess: (paymentId: string) => Promise<void>;
  onClose: () => void;
}) {
  const [method, setMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [processing, setProcessing] = useState(false);

  if (!open) return null;

  const handlePay = async () => {
    setProcessing(true);
    try {
      const paymentId = `pay_devi_${Date.now().toString(36)}`;
      await onSuccess(paymentId);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#E6DEC8]">
        {/* Razorpay-inspired luxury header */}
        <div className="bg-[#1F1A14] text-[#FAF7F0] px-6 py-5 flex items-center justify-between">
          <div>
            <p className="text-[10px] tracking-[0.2em] text-[#D3B26E] uppercase font-semibold">
              RAZORPAY SECURE CHECKOUT
            </p>
            <h3 className="font-serif text-xl mt-0.5">DEVI Imitation Atelier</h3>
            <p className="text-xs text-[#C7BDB0] mt-0.5">
              Order {orderNumber} • Price Locked for 15 mins
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#C7BDB0] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-xl px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-medium text-[#6E6356]">
              Payable Total (Incl. 3% GST)
            </span>
            <span className="text-xl font-bold text-[#1F1A14]">
              {formatINR(amount)}
            </span>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6356]">
              Select Payment Method
            </p>
            {[
              { id: "upi" as const, label: "UPI (GPay, PhonePe, Paytm)", icon: Smartphone },
              { id: "card" as const, label: "Credit / Debit Card & No-Cost EMI", icon: CreditCard },
              { id: "netbanking" as const, label: "NetBanking (HDFC, ICICI, SBI, Axis)", icon: Landmark },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = method === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMethod(opt.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left text-sm transition-colors cursor-pointer ${
                    active
                      ? "bg-[#FAF6EC] border-[#C5A059] text-[#1F1A14] font-semibold"
                      : "bg-white border-[#E6DEC8] text-[#4B4237] hover:bg-[#FAF7F0]"
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#8B6D38]" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="text-[11px] text-[#6E6356] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              256-bit TLS Encrypted • HMAC-SHA256 Verified ({razorpayOrderId})
            </span>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={handlePay}
            className="w-full devi-gold-btn py-3 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {processing
              ? "Verifying Payment & Locking Inventory..."
              : `Pay ${formatINR(amount)} Securely →`}
          </button>
        </div>
      </div>
    </div>
  );
}
