"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  Package,
  Search,
  Truck,
} from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { apiFetch } from "@/lib/api";

interface TrackingEventItem {
  id: string;
  status: string;
  location: string;
  remarks: string | null;
  eventTime: string;
}

interface TrackingResponse {
  orderNumber: string;
  orderStatus: string;
  shippingStatus: string;
  paymentMethod: string;
  paymentStatus: string;
  awbNumber: string | null;
  courierName: string | null;
  estimatedDeliveryDate: string | null;
  pickupScheduledAt: string | null;
  deliveredAt: string | null;
  lastSyncedAt: string | null;
  rtoFlagged: boolean;
  destination: {
    city: string;
    state: string;
    pincode: string;
  };
  items: Array<{
    name: string;
    size: string;
    quantity: number;
  }>;
  events: TrackingEventItem[];
}

const PROGRESS_STAGES = [
  { key: "ORDERED", label: "Ordered" },
  { key: "PACKED", label: "Packed" },
  { key: "SHIPPED", label: "Shipped" },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { key: "DELIVERED", label: "Delivered" },
];

function getStageIndex(shippingStatus: string, orderStatus: string): number {
  const s = (shippingStatus || "").toUpperCase();
  if (s === "DELIVERED" || orderStatus === "delivered") return 4;
  if (s === "OUT_FOR_DELIVERY") return 3;
  if (s === "PICKED_UP" || s === "IN_TRANSIT" || s === "RTO_INITIATED" || s === "RTO_DELIVERED") {
    return 2;
  }
  if (s === "PACKED" || s === "AWB_GENERATED" || s === "PICKUP_SCHEDULED") return 1;
  return 0;
}

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("query") || "";

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [tracking, setTracking] = useState<TrackingResponse | null>(null);
  const [toastMsg, setToastMsg] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2800);
  };

  const runTrackLookup = useCallback(async (raw: string) => {
    const clean = raw.trim();
    if (!clean) {
      setErrorMsg("Enter your Order ID (e.g. #DJ-994120) or AWB number.");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await apiFetch<TrackingResponse>(
        `/shipping/track?query=${encodeURIComponent(clean)}`
      );
      setTracking(res);
    } catch (err) {
      setTracking(null);
      setErrorMsg(
        err instanceof Error ? err.message : "Could not locate shipment details."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQuery.trim()) {
      setQueryInput(initialQuery);
      void runTrackLookup(initialQuery);
    }
  }, [initialQuery, runTrackLookup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runTrackLookup(queryInput);
  };

  const copyAwb = async (awb: string) => {
    try {
      await navigator.clipboard.writeText(awb);
      showToast(`Copied AWB ${awb}`);
    } catch {
      showToast("Copy failed");
    }
  };

  const activeStageIdx = tracking
    ? getStageIndex(tracking.shippingStatus, tracking.orderStatus)
    : 0;

  return (
    <main className="flex-1 max-w-[1040px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#1F1A14] text-[#FAF7F0] border border-[#C5A059] px-4 py-2.5 rounded-xl shadow-lg text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#C5A059]" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8B6D38]">
          KK Jewellery Enterprise Logistics
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-medium text-[#1F1A14]">
          Track Your DEVI Shipment
        </h1>
        <p className="text-sm text-[#5B5044]">
          Enter your Order Number (for example <span className="font-mono font-semibold">#DJ-984512</span>) or Courier AWB Number to inspect live parcel milestones.
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSubmit}
        className="devi-card p-4 sm:p-6 max-w-2xl mx-auto flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8B6D38] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Order ID (#DJ-...) or AWB Number (BD... / DLV...)"
            className="w-full bg-white border border-[#DED4BE] rounded-xl pl-10 pr-4 py-3 text-sm text-[#1F1A14] placeholder:text-[#8C8072] focus:outline-none focus:border-[#9E7E43]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="devi-gold-btn px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2 shrink-0"
        >
          <Truck className="w-4 h-4" />
          <span>{loading ? "Tracking..." : "Track Order"}</span>
        </button>
      </form>

      {errorMsg && (
        <div className="max-w-2xl mx-auto bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm px-4 py-3 rounded-xl text-center">
          {errorMsg}
        </div>
      )}

      {tracking && (
        <div className="space-y-6">
          {/* RTO or Cancelled Alert Banner */}
          {tracking.rtoFlagged && (
            <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-xl px-4 py-3 flex items-start gap-3 text-xs sm:text-sm">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  {tracking.shippingStatus === "RTO_DELIVERED"
                    ? "Return-to-Origin (RTO) Completed"
                    : "Return-to-Origin (RTO) Initiated"}
                </p>
                <p className="text-amber-800/90 mt-0.5">
                  Delivery could not be completed and the courier is returning this parcel to our warehouse. Please reach out to concierge for re-dispatch or refund assistance.
                </p>
              </div>
            </div>
          )}

          {/* Header Summary + Horizontal Progress Bar */}
          <div className="devi-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE6D6] pb-5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-serif text-2xl font-semibold text-[#1F1A14]">
                    Order {tracking.orderNumber}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EFE4CE] text-[#7E6330] text-[11px] font-bold uppercase tracking-wider">
                    {formatStatusLabel(tracking.shippingStatus)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5B5044]">
                  <span>
                    Courier:{" "}
                    <strong className="text-[#1F1A14]">
                      {tracking.courierName || "Pending Courier Allocation"}
                    </strong>
                  </span>
                  {tracking.awbNumber && (
                    <span className="inline-flex items-center gap-1.5">
                      AWB:{" "}
                      <strong className="font-mono text-[#1F1A14]">
                        {tracking.awbNumber}
                      </strong>
                      <button
                        type="button"
                        onClick={() => void copyAwb(tracking.awbNumber!)}
                        className="p-1 rounded hover:bg-[#EFE8D8] text-[#8B6D38] cursor-pointer"
                        title="Copy AWB Number"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  )}
                  <span>
                    Payment: <strong>{tracking.paymentMethod}</strong> (
                    {tracking.paymentStatus})
                  </span>
                </div>
              </div>

              <div className="text-left sm:text-right text-xs space-y-1">
                <p className="text-[#6E6356]">
                  Destination:{" "}
                  <strong className="text-[#1F1A14]">
                    {[tracking.destination.city, tracking.destination.state]
                      .filter(Boolean)
                      .join(", ")}{" "}
                    {tracking.destination.pincode
                      ? `(${tracking.destination.pincode})`
                      : ""}
                  </strong>
                </p>
                {tracking.deliveredAt ? (
                  <p className="text-[#216B42] font-semibold">
                    Delivered on{" "}
                    {new Date(tracking.deliveredAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                ) : tracking.estimatedDeliveryDate ? (
                  <p className="text-[#8B6D38] font-semibold">
                    Expected Delivery:{" "}
                    {new Date(tracking.estimatedDeliveryDate).toString() !== "Invalid Date"
                      ? new Date(tracking.estimatedDeliveryDate).toLocaleDateString("en-IN", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })
                      : tracking.estimatedDeliveryDate}
                  </p>
                ) : null}
              </div>
            </div>

            {/* 5-step horizontal progress bar */}
            {tracking.orderStatus !== "cancelled" &&
              tracking.shippingStatus !== "CANCELLED" && (
                <div className="overflow-x-auto pt-2 pb-1">
                  <div className="min-w-[540px] flex items-start justify-between">
                    {PROGRESS_STAGES.map((stage, idx) => {
                      const completed =
                        idx < activeStageIdx ||
                        tracking.shippingStatus === "DELIVERED";
                      const active =
                        idx === activeStageIdx &&
                        tracking.shippingStatus !== "DELIVERED";
                      return (
                        <React.Fragment key={stage.key}>
                          <div className="flex flex-col items-center text-center w-24 shrink-0">
                            <span
                              className={`w-7 h-7 rounded-full flex items-center justify-center border transition-colors ${
                                completed
                                  ? "bg-[#B59149] border-[#B59149] text-white"
                                  : active
                                    ? "bg-[#FAF6EC] border-2 border-[#B59149]"
                                    : "bg-white border-[#D4CBB8]"
                              }`}
                            >
                              {completed && <Check className="w-4 h-4" />}
                              {active && (
                                <span className="w-2.5 h-2.5 rounded-full bg-[#B59149]" />
                              )}
                            </span>
                            <span
                              className={`mt-2 text-xs leading-tight ${
                                active || completed
                                  ? "font-semibold text-[#1F1A14]"
                                  : "text-[#7C7163]"
                              }`}
                            >
                              {stage.label}
                            </span>
                          </div>
                          {idx < PROGRESS_STAGES.length - 1 && (
                            <div
                              className={`flex-1 h-[2px] mt-3.5 ${
                                idx < activeStageIdx
                                  ? "bg-[#C5A059]"
                                  : "bg-[#E2D8C3]"
                              }`}
                            />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              )}

            {/* Items Snapshot */}
            <div className="bg-[#FAF7F0] border border-[#EDE6D6] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[#4B4237]">
                <Package className="w-4 h-4 text-[#8B6D38]" />
                <span>
                  {tracking.items
                    .map((it) => `${it.name} (${it.size}) × ${it.quantity}`)
                    .join(" • ")}
                </span>
              </div>
              <Link
                href="/account/orders"
                className="text-[#8B6D38] font-semibold hover:underline"
              >
                Manage Order &amp; Returns →
              </Link>
            </div>
          </div>

          {/* Vertical Timestamped Location Timeline */}
          <div className="devi-card p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#1F1A14]">
                Shipment Scan History
              </h2>
              {tracking.lastSyncedAt && (
                <span className="text-[11px] text-[#6E6356]">
                  Last synced{" "}
                  {new Date(tracking.lastSyncedAt).toLocaleString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              )}
            </div>

            <div className="relative pl-6 space-y-6 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[#E2D8C3]">
              {[...tracking.events].reverse().map((ev, index) => {
                const isLatest = index === 0;
                const isRto = ev.status.includes("RTO");
                return (
                  <div key={ev.id} className="relative">
                    <span
                      className={`absolute -left-6 top-1 w-5 h-5 rounded-full flex items-center justify-center border-2 ${
                        isRto
                          ? "bg-amber-100 border-amber-600"
                          : isLatest
                            ? "bg-[#C5A059] border-[#C5A059]"
                            : "bg-white border-[#C5A059]"
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isRto
                            ? "bg-amber-700"
                            : isLatest
                              ? "bg-white"
                              : "bg-[#C5A059]"
                        }`}
                      />
                    </span>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                      <p className="text-sm font-semibold text-[#1F1A14]">
                        {formatStatusLabel(ev.status)}
                      </p>
                      <span className="text-[11.5px] text-[#6E6356] font-mono">
                        {new Date(ev.eventTime).toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <p className="text-xs text-[#8B6D38] font-medium flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{ev.location}</span>
                    </p>
                    {ev.remarks && (
                      <p className="text-xs text-[#4B4237] mt-1">{ev.remarks}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function TrackOrderPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader />
      <Suspense
        fallback={
          <main className="flex-1 max-w-[1040px] w-full mx-auto px-4 py-12">
            <div className="devi-card p-8 text-center text-sm text-[#6E6356]">
              Loading live shipment tracker...
            </div>
          </main>
        }
      >
        <TrackOrderContent />
      </Suspense>
      <StorefrontFooter />
    </div>
  );
}
