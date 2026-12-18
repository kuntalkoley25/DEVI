"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { AccountSidebar } from "@/components/AccountSidebar";
import { apiFetch, formatINR } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

interface OrderRecord {
  id: string;
  orderNumber: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  items: Array<{
    name: string;
    imageUrl: string;
    quantity: number;
  }>;
  shipment: {
    status: string;
    courierName: string | null;
    estimatedDelivery: string | null;
  } | null;
}

export default function AccountDashboardPage() {
  const { user, loading: authLoading, firebaseUser, emailVerified, resendVerificationEmail } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [verifySent, setVerifySent] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState("");

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login?next=/account");
      return;
    }
    if (user) {
      apiFetch<{ orders: OrderRecord[] }>("/orders")
        .then((res) => setOrders(res.orders))
        .catch(() => {});
    }
  }, [user, authLoading, router]);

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

  const activeOrder =
    orders.find((o) => ["shipped", "paid", "pending"].includes(o.status)) ||
    orders[0];

  const firstName = user.name.split(" ")[0];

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
          <span className="text-[#1F1A14] font-medium">Dashboard</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left Account Sidebar */}
          <div className="lg:col-span-3">
            <AccountSidebar />
          </div>

          {/* Right Dashboard Content matching Screenshot 3 */}
          <div className="lg:col-span-9 space-y-6">
            <div>
              <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1F1A14]">
                My Account Dashboard
              </h1>
              <p className="text-sm text-[#5B5044] mt-1">
                Welcome back, {firstName}. Review your orders, appointments, and exclusive tier benefits.
              </p>
            </div>

            {(firebaseUser && !emailVerified) ||
            user.phone.startsWith("g-") ||
            user.addresses.length === 0 ||
            user.addresses.some((a) => !a.line2 || a.line2.trim().length < 2) ? (
              <div className="devi-card p-4 bg-[#FDF9F0] border-[#D4B475]/50 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#4B4237] space-y-1">
                  {firebaseUser && !emailVerified && (
                    <p>
                      <strong className="text-[#1F1A14]">Verify your email address:</strong>{" "}
                      {verifyMsg ||
                        "Click the Firebase verification link sent to your inbox to secure password recovery."}
                    </p>
                  )}
                  {user.phone.startsWith("g-") && (
                    <p>
                      <strong className="text-[#1F1A14]">Complete your mobile profile:</strong>{" "}
                      Add your 10-digit Indian mobile number in{" "}
                      <Link href="/account/settings" className="font-semibold text-[#8B6D38] underline">
                        Account Settings
                      </Link>{" "}
                      for delivery alerts.
                    </p>
                  )}
                  {(user.addresses.length === 0 ||
                    user.addresses.some((a) => !a.line2 || a.line2.trim().length < 2)) && (
                    <p>
                      <strong className="text-[#1F1A14]">Save your delivery address:</strong>{" "}
                      {user.addresses.length === 0
                        ? "Add your delivery address with your nearest landmark in "
                        : "Add your nearest landmark to your saved address in "}
                      <Link href="/account/addresses" className="font-semibold text-[#8B6D38] underline">
                        Addresses &amp; Billing
                      </Link>
                      .
                    </p>
                  )}
                </div>
                {firebaseUser && !emailVerified && (
                  <button
                    type="button"
                    disabled={verifySent}
                    onClick={async () => {
                      try {
                        await resendVerificationEmail();
                        setVerifySent(true);
                        setVerifyMsg("Verification email sent. Please check your inbox.");
                      } catch (err) {
                        setVerifyMsg(
                          err instanceof Error ? err.message : "Could not send verification email."
                        );
                      }
                    }}
                    className="devi-gold-outline px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {verifySent ? "Verification Sent ✓" : "Resend Verification Email"}
                  </button>
                )}
              </div>
            ) : null}

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="devi-card p-4">
                <p className="text-xs text-[#6E6356]">Total Orders:</p>
                <p className="mt-1 text-2xl font-bold text-[#1F1A14]">
                  {user.stats.totalOrders}
                </p>
              </div>
              <div className="devi-card p-4">
                <p className="text-xs text-[#6E6356]">Active Orders:</p>
                <p className="mt-1 text-2xl font-bold text-[#1F1A14]">
                  {user.stats.activeOrders} In Transit
                </p>
              </div>
              <div className="devi-card p-4">
                <p className="text-xs text-[#6E6356]">Rewards:</p>
                <p className="mt-1 text-2xl font-bold text-[#1F1A14]">
                  {user.rewardPoints.toLocaleString("en-IN")} pts
                </p>
              </div>
              <div className="devi-card p-4">
                <p className="text-xs text-[#6E6356]">Tier:</p>
                <p className="mt-1 text-2xl font-bold text-[#1F1A14]">
                  {user.tier}
                </p>
              </div>
            </div>

            {/* Active Order Card */}
            {activeOrder && (
              <div className="devi-card p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[17px] font-bold text-[#1F1A14]">
                      Active Order — {activeOrder.orderNumber}
                    </h2>
                    <p className="text-xs text-[#6E6356] mt-0.5">
                      Placed{" "}
                      {new Date(activeOrder.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <p className="text-xs font-medium text-[#3A3127]">
                    Delivery Est: {activeOrder.shipment?.estimatedDelivery || "Dec 16"}
                  </p>
                </div>

                {activeOrder.items[0] && (
                  <div className="flex items-center gap-4">
                    <img
                      src={activeOrder.items[0].imageUrl}
                      alt={activeOrder.items[0].name}
                      className="w-16 h-16 rounded-lg object-cover border border-[#E6DEC8]"
                    />
                    <div>
                      <p className="font-semibold text-[15px] text-[#1F1A14]">
                        {activeOrder.items[0].name}
                      </p>
                      <p className="text-xs text-[#6E6356] mt-0.5">
                        {activeOrder.items.length} item • {formatINR(activeOrder.totalAmount)}
                      </p>
                    </div>
                  </div>
                )}

                {/* 5-step horizontal tracker */}
                <div className="pt-2 overflow-x-auto">
                  <div className="min-w-[440px] flex items-center justify-between">
                    {[
                      { label: "Order Confirmed", done: true, active: false },
                      { label: "Shipped (BlueDart)", done: true, active: false },
                      { label: "In Transit", done: false, active: true },
                      { label: "Out for Delivery", done: false, active: false },
                      { label: "Delivered", done: false, active: false },
                    ].map((st, idx, arr) => (
                      <React.Fragment key={st.label}>
                        <div className="flex flex-col items-center text-center min-w-[72px]">
                          <span
                            className={`w-3.5 h-3.5 rounded-full flex items-center justify-center ${
                              st.done || st.active
                                ? "bg-[#B59149]"
                                : "bg-[#D8D0C2]"
                            }`}
                          />
                          <span
                            className={`mt-2 text-[11px] inline-flex items-center gap-0.5 ${
                              st.active
                                ? "font-bold text-[#8B6D38]"
                                : "text-[#4B4237]"
                            }`}
                          >
                            {st.label}
                            {st.done && <Check className="w-3 h-3 text-[#8B6D38]" />}
                          </span>
                        </div>
                        {idx < arr.length - 1 && (
                          <div
                            className={`flex-1 h-[2px] -mt-5 ${
                              st.done ? "bg-[#C5A059]" : "bg-[#E2D8C3]"
                            }`}
                          />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <Link
                  href="/account/orders"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#C5A059] text-xs font-semibold text-[#6E5629] hover:bg-[#FAF6EC]"
                >
                  <span>Track Shipment</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {/* Recent Orders Table */}
            <div className="devi-card overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EDE6D6]">
                <h2 className="text-[16px] font-bold text-[#1F1A14]">
                  Recent Orders
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-[#EDE6D6] text-xs text-[#4B4237] font-semibold">
                    <tr>
                      <th className="px-6 py-3">Order ID</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-6 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E9D8]">
                    {orders.slice(0, 3).map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#FAF7F0]">
                        <td className="px-6 py-3.5 font-medium">{ord.orderNumber}</td>
                        <td className="px-4 py-3.5 text-[#5B5044]">
                          {new Date(ord.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "2-digit",
                            year: "numeric",
                          })}
                        </td>
                        <td className="px-4 py-3.5">
                          {ord.items[0]?.name || "DEVI Creation"}
                        </td>
                        <td className="px-4 py-3.5 font-medium">
                          {formatINR(ord.totalAmount)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold ${
                              ord.status === "shipped"
                                ? "bg-[#F5EAD4] text-[#8B6D38]"
                                : "bg-[#EDE6D6] text-[#4B4237]"
                            }`}
                          >
                            {ord.status === "shipped"
                              ? "In Transit"
                              : ord.status === "delivered"
                                ? "Delivered"
                                : ord.status}
                          </span>
                        </td>
                        <td className="px-6 py-3.5">
                          <Link
                            href="/account/orders"
                            className="text-xs font-semibold text-[#8B6D38] hover:underline"
                          >
                            {ord.status === "delivered" ? "View Invoice" : "View"}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Elite Gold Benefit Banner */}
            <div className="bg-[#FAF2E1] border border-[#E6D4AC] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[#3A3127]">
                <Sparkles className="w-4 h-4 text-[#B59149]" />
                <span>
                  <strong>Elite Gold Benefit:</strong> Complimentary annual jewelry cleaning and certified appraisal.
                </span>
              </div>
              <Link
                href="/legal?tab=contact"
                className="font-semibold text-[#8B6D38] hover:underline inline-flex items-center gap-1"
              >
                <span>Contact Client Concierge</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </main>

      <StorefrontFooter />
    </div>
  );
}
