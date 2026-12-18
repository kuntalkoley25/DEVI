"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Search,
  ArrowRight,
  X,
  RefreshCw,
} from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { AccountSidebar } from "@/components/AccountSidebar";
import { apiFetch, API_BASE, formatINR, getStoredToken } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

interface OrderItem {
  id: string;
  variantId: string;
  slug: string;
  name: string;
  sku: string;
  quantity: number;
  imageUrl: string;
  lineTotal: number;
}

interface OrderRecord {
  id: string;
  orderNumber: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  items: OrderItem[];
  shipment: {
    awbCode: string | null;
    courierName: string | null;
    status: string;
    statusDetail: string | null;
    estimatedDelivery: string | null;
    checkpoints: Array<{
      step: string;
      date?: string;
      sub?: string;
      completed: boolean;
      active?: boolean;
    }>;
  } | null;
}

export default function OrdersTrackingPage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [counts, setCounts] = useState({
    all: 0,
    inTransit: 0,
    delivered: 0,
    cancelled: 0,
  });
  const [tab, setTab] = useState<"all" | "in_transit" | "delivered" | "cancelled">("all");
  const [search, setSearch] = useState("");

  const [trackingModalOrder, setTrackingModalOrder] = useState<OrderRecord | null>(null);
  const [returnModalOrder, setReturnModalOrder] = useState<OrderRecord | null>(null);
  const [returnType, setReturnType] = useState<
    "return" | "exchange" | "buyback" | "repair"
  >("return");
  const [returnReason, setReturnReason] = useState("");
  const [returnSuccess, setReturnSuccess] = useState(false);
  const [returnError, setReturnError] = useState("");
  const [returnSubmitting, setReturnSubmitting] = useState(false);

  const fetchOrders = useCallback(async () => {
    if (!user) return;
    const qs = new URLSearchParams({
      status: tab,
      ...(search.trim() ? { search: search.trim() } : {}),
    });
    const res = await apiFetch<{
      orders: OrderRecord[];
      counts: { all: number; inTransit: number; delivered: number; cancelled: number };
    }>(`/orders?${qs.toString()}`);
    setOrders(res.orders);
    setCounts(res.counts);
  }, [user, tab, search]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login?next=/account/orders");
      return;
    }
    fetchOrders();
  }, [authLoading, user, fetchOrders, router]);

  const downloadInvoice = async (orderId: string, orderNumber: string) => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/orders/${orderId}/invoice`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DEVI-Invoice-${orderNumber.replace("#", "")}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBuyAgain = async (item: OrderItem) => {
    await apiFetch("/cart/items", {
      method: "POST",
      body: JSON.stringify({ variantId: item.variantId, quantity: 1 }),
    });
    await refreshUser();
    router.push("/bag");
  };

  const submitReturnRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnModalOrder) return;
    setReturnError("");
    setReturnSubmitting(true);
    try {
      await apiFetch(`/orders/${returnModalOrder.id}/return-request`, {
        method: "POST",
        body: JSON.stringify({ type: returnType, reason: returnReason }),
      });
      setReturnSuccess(true);
      await fetchOrders();
    } catch (err) {
      setReturnError(
        err instanceof Error ? err.message : "Could not submit return request."
      );
    } finally {
      setReturnSubmitting(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
        <StorefrontHeader />
        <div className="flex-1 max-w-[1280px] mx-auto px-6 py-12 w-full">
          <div className="h-96 rounded-2xl bg-[#EFE8DA] animate-pulse" />
        </div>
        <StorefrontFooter />
      </div>
    );
  }

  const featuredTransit =
    orders.find((o) => ["shipped", "paid", "pending"].includes(o.status)) || null;
  const pastOrders = featuredTransit
    ? orders.filter((o) => o.id !== featuredTransit.id)
    : orders;

  const defaultCheckpoints = [
    { step: "Order Placed", date: "Dec 12", completed: true },
    { step: "Handcrafted & Verified", date: "Dec 13", completed: true },
    { step: "Dispatched from Atelier", date: "Dec 13", completed: true },
    { step: "In Transit", sub: "(Mumbai Hub)", completed: false, active: true },
    { step: "Out for Delivery", date: "", completed: false },
    { step: "Delivered", date: "", completed: false },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-7">
        {/* Breadcrumb */}
        <nav className="text-xs text-[#6E6356] flex items-center gap-2 mb-6">
          <Link href="/" className="hover:text-[#8B6D38]">Home</Link>
          <span>/</span>
          <Link href="/account" className="hover:text-[#8B6D38]">My Account</Link>
          <span>/</span>
          <span className="text-[#1F1A14] font-medium">Orders &amp; Tracking</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-3">
            <AccountSidebar />
          </div>

          <div className="lg:col-span-9 space-y-6">
            <div>
              <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1F1A14]">
                Orders &amp; Tracking
              </h1>
              <p className="text-sm text-[#5B5044] mt-1">
                Track your active shipments, view past purchases, and manage invoices.
              </p>
            </div>

            {/* Featured Active Shipment Card matching Screenshot 1 */}
            {featuredTransit && (
              <div className="devi-card p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[14px] font-bold tracking-wide text-[#1F1A14] uppercase">
                      IN TRANSIT — ORDER {featuredTransit.orderNumber}
                    </h2>
                    <p className="text-xs text-[#6E6356] mt-0.5">
                      {featuredTransit.shipment?.courierName || "BlueDart Air"} • AWB:{" "}
                      {featuredTransit.shipment?.awbCode || "BD904812231IN"} • Fully Insured
                    </p>
                  </div>
                  <p className="text-xs font-semibold text-[#1F1A14]">
                    Estimated Delivery:{" "}
                    {featuredTransit.shipment?.estimatedDelivery || "Dec 16, 2026"}
                  </p>
                </div>

                {featuredTransit.items[0] && (
                  <div className="flex items-center gap-4">
                    <img
                      src={featuredTransit.items[0].imageUrl}
                      alt={featuredTransit.items[0].name}
                      className="w-16 h-16 rounded-lg object-cover border border-[#E6DEC8]"
                    />
                    <div>
                      <p className="font-semibold text-[15px] text-[#1F1A14]">
                        {featuredTransit.items[0].name}
                      </p>
                      <p className="text-xs text-[#6E6356] mt-0.5">
                        {featuredTransit.items.length} Item •{" "}
                        {formatINR(featuredTransit.totalAmount)}
                      </p>
                    </div>
                  </div>
                )}

                {/* 6-step milestone stepper */}
                <div className="pt-2 overflow-x-auto">
                  <div className="min-w-[560px] flex items-start justify-between">
                    {(featuredTransit.shipment?.checkpoints?.length
                      ? featuredTransit.shipment.checkpoints
                      : defaultCheckpoints
                    ).map((cp, idx, arr) => (
                      <React.Fragment key={cp.step}>
                        <div className="flex flex-col items-center text-center w-24 shrink-0">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                              cp.completed
                                ? "bg-[#B59149] border-[#B59149] text-white"
                                : cp.active
                                  ? "bg-[#FAF6EC] border-2 border-[#B59149]"
                                  : "bg-white border-[#D4CBB8]"
                            }`}
                          >
                            {cp.completed && <Check className="w-3.5 h-3.5" />}
                            {cp.active && (
                              <span className="w-2.5 h-2.5 rounded-full bg-[#B59149]" />
                            )}
                          </span>
                          <span
                            className={`mt-2 text-[11.5px] leading-tight ${
                              cp.active
                                ? "font-bold text-[#1F1A14]"
                                : "text-[#3A3127]"
                            }`}
                          >
                            {cp.step}
                          </span>
                          {(cp.sub || cp.date) && (
                            <span className="text-[10.5px] text-[#6E6356] mt-0.5">
                              {cp.sub || cp.date}
                            </span>
                          )}
                        </div>
                        {idx < arr.length - 1 && (
                          <div
                            className={`flex-1 h-[2px] mt-3 ${
                              cp.completed ? "bg-[#C5A059]" : "bg-[#E2D8C3]"
                            }`}
                          />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* Current Status Banner */}
                <div className="bg-[#FAF2E1] border border-[#E6D4AC] rounded-lg px-4 py-2.5 text-xs text-[#3A3127] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#B59149] shrink-0" />
                  <span>
                    <strong>Current Status:</strong>{" "}
                    {featuredTransit.shipment?.statusDetail ||
                      "Shipment left Mumbai Hub, en route to Delhi Gateway (Dec 14, 08:30 AM)"}
                  </span>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setTrackingModalOrder(featuredTransit)}
                    className="devi-gold-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <span>Track Live Shipment</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadInvoice(
                        featuredTransit.id,
                        featuredTransit.orderNumber
                      )
                    }
                    className="px-4 py-2 rounded-lg bg-white border border-[#D4C3A3] text-xs font-semibold text-[#1F1A14] hover:bg-[#FAF6EC] cursor-pointer"
                  >
                    Download Invoice
                  </button>
                  <Link
                    href="/legal?tab=contact"
                    className="text-xs font-medium text-[#8B6D38] hover:underline ml-1"
                  >
                    Need Assistance?
                  </Link>
                </div>
              </div>
            )}

            {/* Tabs & Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-[#E2D8C3] pb-2">
              <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-[13px] overflow-x-auto whitespace-nowrap pb-1 sm:pb-0">
                {[
                  { key: "all" as const, label: `All Orders (${counts.all})` },
                  {
                    key: "in_transit" as const,
                    label: `In Transit (${counts.inTransit})`,
                  },
                  {
                    key: "delivered" as const,
                    label: `Delivered (${counts.delivered})`,
                  },
                  {
                    key: "cancelled" as const,
                    label: `Cancelled (${counts.cancelled})`,
                  },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={`pb-2 -mb-[9px] border-b-2 transition-colors cursor-pointer ${
                      tab === t.key
                        ? "border-[#8B6D38] text-[#1F1A14] font-semibold"
                        : "border-transparent text-[#6E6356] hover:text-[#1F1A14]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center bg-white border border-[#DED4BE] rounded-lg px-3 py-1.5 w-full sm:w-60">
                <Search className="w-3.5 h-3.5 text-[#7C7163] mr-2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by Order ID or item..."
                  className="w-full text-xs bg-transparent focus:outline-none"
                />
              </div>
            </div>

            {/* Historical Orders List */}
            <div className="space-y-4">
              {pastOrders.map((ord) => (
                <div key={ord.id} className="devi-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0E9D8] pb-3">
                    <p className="text-[13.5px] font-bold text-[#1F1A14]">
                      Order {ord.orderNumber} &nbsp;•&nbsp;{" "}
                      <span className="font-normal text-[#4B4237]">
                        {new Date(ord.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "2-digit",
                          year: "numeric",
                        })}
                      </span>{" "}
                      &nbsp;•&nbsp; {formatINR(ord.totalAmount)}
                    </p>
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F1E8D6] text-[#6E5629] text-[11px] font-semibold">
                      <Check className="w-3 h-3" />
                      <span>
                        {ord.shipment?.statusDetail ||
                          (ord.status === "delivered"
                            ? `Delivered`
                            : ord.status)}
                      </span>
                    </span>
                  </div>

                  {ord.items[0] && (
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <img
                          src={ord.items[0].imageUrl}
                          alt={ord.items[0].name}
                          className="w-14 h-14 rounded-lg object-cover border border-[#E6DEC8]"
                        />
                        <div>
                          <p className="font-semibold text-[14px] text-[#1F1A14]">
                            {ord.items[0].name}
                          </p>
                          <p className="text-xs text-[#6E6356]">
                            {ord.items[0].quantity} item
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/track-order?query=${encodeURIComponent(ord.shipment?.awbCode || ord.orderNumber)}`}
                          className="px-3.5 py-1.5 rounded-lg bg-[#FAF7F0] border border-[#D4C3A3] text-xs font-semibold text-[#8B6D38] hover:bg-[#F3E9D2]"
                        >
                          Track Shipment →
                        </Link>
                        <button
                          type="button"
                          onClick={() => setTrackingModalOrder(ord)}
                          className="px-3.5 py-1.5 rounded-lg bg-white border border-[#DED4BE] text-xs font-medium hover:bg-[#FAF6EC] cursor-pointer"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadInvoice(ord.id, ord.orderNumber)}
                          className="px-3.5 py-1.5 rounded-lg bg-white border border-[#DED4BE] text-xs font-medium hover:bg-[#FAF6EC] cursor-pointer"
                        >
                          Download Invoice
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBuyAgain(ord.items[0])}
                          className="px-3.5 py-1.5 rounded-lg bg-white border border-[#DED4BE] text-xs font-medium hover:bg-[#FAF6EC] cursor-pointer"
                        >
                          Buy Again
                        </button>
                        {ord.status === "delivered" && (
                          <button
                            type="button"
                            onClick={() => {
                              setReturnModalOrder(ord);
                              setReturnSuccess(false);
                              setReturnError("");
                              setReturnType("return");
                              setReturnReason("");
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs text-[#8B6D38] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" /> Return / Reverse Pickup
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Tracking / Details Modal */}
      {trackingModalOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setTrackingModalOrder(null)}
        >
          <div
            className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-medium">
                Order {trackingModalOrder.orderNumber}
              </h3>
              <button
                type="button"
                onClick={() => setTrackingModalOrder(null)}
                className="cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-white border border-[#E6DEC8] rounded-xl p-4 text-xs space-y-1.5">
              <p>
                <strong>Courier:</strong>{" "}
                {trackingModalOrder.shipment?.courierName || "BlueDart Air"}
              </p>
              <p>
                <strong>AWB Code:</strong>{" "}
                {trackingModalOrder.shipment?.awbCode || "Pending Assignment"}
              </p>
              <p>
                <strong>Status:</strong>{" "}
                {trackingModalOrder.shipment?.statusDetail || trackingModalOrder.status}
              </p>
              <p>
                <strong>Total Paid (Incl. GST):</strong>{" "}
                {formatINR(trackingModalOrder.totalAmount)}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadInvoice(
                    trackingModalOrder.id,
                    trackingModalOrder.orderNumber
                  )
                }
                className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Download GST Tax Invoice (PDF)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Self-service Exchange / Buyback / Repair Modal (PRD §3.1) */}
      {returnModalOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setReturnModalOrder(null)}
        >
          <div
            className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-medium">
                Exchange / Buyback / Repair
              </h3>
              <button
                type="button"
                onClick={() => setReturnModalOrder(null)}
                className="cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {returnSuccess ? (
              <p className="text-sm text-[#216B42] bg-[#E6F3EA] p-4 rounded-xl">
                Request logged for {returnModalOrder.orderNumber}. Our insured BlueDart reverse concierge will contact you within 24 hours.
              </p>
            ) : (
              <form onSubmit={submitReturnRequest} className="space-y-3">
                {returnError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                    {returnError}
                  </p>
                )}
                <select
                  value={returnType}
                  onChange={(e) =>
                    setReturnType(
                      e.target.value as "return" | "exchange" | "buyback" | "repair"
                    )
                  }
                  className="w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                >
                  <option value="return">7-Day Return &amp; Reverse Pickup</option>
                  <option value="exchange">7-Day Size / Design Exchange</option>
                  <option value="buyback">Buyback Request</option>
                  <option value="repair">Polishing / Clasp Repair</option>
                </select>
                <textarea
                  required
                  rows={3}
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="Describe size adjustment or service notes..."
                  className="w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="w-full devi-gold-btn py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Submit Atelier Request
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      <StorefrontFooter />
    </div>
  );
}
