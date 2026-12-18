"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, MailCheck, MailX } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState<"loading" | "form" | "done" | "error">(
    token ? "loading" : "form"
  );
  const [emailInput, setEmailInput] = useState("");
  const [email, setEmail] = useState("");
  const [physicalAddress, setPhysicalAddress] = useState(
    "KK Jewellery Enterprise, 14 Rope Walk Lane, Kala Ghoda, Mumbai 400001, India"
  );
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token && user?.email && !emailInput) {
      setEmailInput(user.email);
    }
  }, [token, user?.email, emailInput]);

  useEffect(() => {
    if (!token) return;
    apiFetch<{
      unsubscribed: boolean;
      email?: string;
      physicalAddress?: string;
    }>("/unsubscribe", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        setEmail(res.email || "");
        if (res.physicalAddress) setPhysicalAddress(res.physicalAddress);
        setStatus("done");
      })
      .catch((err) => {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not process unsubscribe request."
        );
        setStatus("error");
      });
  }, [token]);

  const handleManualUnsubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = emailInput.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        unsubscribed: boolean;
        email?: string;
        physicalAddress?: string;
      }>("/unsubscribe", {
        method: "POST",
        body: JSON.stringify({ email: cleaned }),
      });
      setEmail(res.email || cleaned);
      if (res.physicalAddress) setPhysicalAddress(res.physicalAddress);
      setStatus("done");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not process unsubscribe request."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-12">
      <div className="devi-card max-w-md w-full p-8 text-center space-y-4">
        {status === "loading" ? (
          <>
            <p className="font-serif text-2xl text-[#1F1A14]">Updating Preferences...</p>
            <p className="text-xs text-[#6E6356]">
              Processing your one-click CAN-SPAM unsubscribe request.
            </p>
          </>
        ) : status === "form" ? (
          <>
            <div className="w-12 h-12 rounded-full bg-[#FAF5EA] border border-[#DFD2B7] flex items-center justify-center mx-auto text-[#8B6D38]">
              <MailCheck className="w-6 h-6" />
            </div>
            <h1 className="font-serif text-2xl font-medium text-[#1F1A14]">
              Unsubscribe from Drop Emails
            </h1>
            <p className="text-xs text-[#5B5044] leading-relaxed">
              Enter your email address below to opt out of promotional drop alerts and newsletters. Order tracking and security emails remain active.
            </p>
            <form onSubmit={handleManualUnsubscribe} className="space-y-3 pt-1 text-left">
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email address to unsubscribe"
                data-private="true"
                className="ph-no-capture w-full rounded-xl border border-[#DFD2B7] bg-white px-4 py-2.5 text-sm text-[#1F1A14] placeholder:text-[#8C8072] focus:outline-none focus:border-[#8B6D38]"
              />
              {errorMsg && (
                <p className="text-xs text-[#8A1C24]">{errorMsg}</p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full devi-gold-btn px-5 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <span>{submitting ? "Updating..." : "Confirm Unsubscribe"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
            <div className="pt-2 border-t border-[#EFE7D6] flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
              <Link
                href={user ? "/account/settings" : "/login?next=/account/settings"}
                className="text-[#8B6D38] hover:underline font-medium"
              >
                Manage in Account Settings
              </Link>
              <Link href="/shop" className="text-[#5B5044] hover:text-[#1F1A14]">
                Return to Shop
              </Link>
            </div>
          </>
        ) : status === "done" ? (
          <>
            <CheckCircle2 className="w-12 h-12 text-[#216B42] mx-auto" />
            <h1 className="font-serif text-2xl font-medium text-[#1F1A14]">
              You Have Been Unsubscribed
            </h1>
            <p className="text-sm text-[#5B5044] leading-relaxed">
              {email ? (
                <>
                  <strong>{email}</strong> has been opted out of all promotional
                  and marketing emails from DEVI.
                </>
              ) : (
                "You have been opted out of all promotional emails from DEVI."
              )}{" "}
              Essential order, shipping, and security notices will continue unaffected.
            </p>
            <p className="text-[11px] text-[#6E6356] border-t border-[#E6DEC8] pt-3">
              {physicalAddress}
            </p>
            <Link
              href="/shop"
              className="inline-block devi-gold-btn px-5 py-2.5 rounded-lg text-xs font-semibold"
            >
              Return to Storefront
            </Link>
          </>
        ) : (
          <>
            <MailX className="w-12 h-12 text-red-700 mx-auto" />
            <h1 className="font-serif text-2xl font-medium text-[#1F1A14]">
              Unsubscribe Link Invalid
            </h1>
            <p className="text-xs text-red-700">{errorMsg}</p>
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setStatus("form");
              }}
              className="inline-block devi-gold-btn px-5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Unsubscribe Using Email Instead
            </button>
            <div>
              <Link
                href={user ? "/account/settings" : "/login?next=/account/settings"}
                className="inline-block px-5 py-2 rounded-lg border border-[#D4C3A3] text-xs font-semibold"
              >
                Manage Preferences in Account Settings
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

export default function UnsubscribePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader />
      <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
        <UnsubscribeContent />
      </Suspense>
      <StorefrontFooter />
    </div>
  );
}
