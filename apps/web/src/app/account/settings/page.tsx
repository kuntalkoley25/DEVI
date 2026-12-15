"use client";

import React, { useEffect, useState } from "react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { AccountSidebar } from "@/components/AccountSidebar";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function AccountSettingsPage() {
  const { user, refreshUser, emailVerified, firebaseUser, resendVerificationEmail } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [verifyNotice, setVerifyNotice] = useState("");

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setPhone(user.phone?.startsWith("g-") ? "" : user.phone || "");
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaved(false);
    try {
      await apiFetch("/users/me", {
        method: "PATCH",
        body: JSON.stringify({
          name,
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
        }),
      });
      await refreshUser();
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile changes.");
    }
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
              {error && (
                <div className="text-xs bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg">
                  {error}
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5B5044]">Full Name</label>
                <input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setSaved(false);
                  }}
                  className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5B5044]">
                  10-Digit Mobile Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setSaved(false);
                  }}
                  placeholder="Enter 10-digit Indian mobile number"
                  className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#5B5044]">
                    Email Address
                  </label>
                  {firebaseUser && (
                    <span
                      className={`text-[11px] font-semibold ${
                        emailVerified ? "text-emerald-700" : "text-amber-700"
                      }`}
                    >
                      {emailVerified ? "Firebase Verified ✓" : "Unverified"}
                    </span>
                  )}
                </div>
                <input
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setSaved(false);
                  }}
                  className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-sm"
                />
                {firebaseUser && !emailVerified && (
                  <div className="pt-1 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#6E6356]">
                      {verifyNotice || "Verify your email via Firebase for password recovery."}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await resendVerificationEmail();
                          setVerifyNotice("Verification email sent.");
                        } catch (err) {
                          setVerifyNotice(
                            err instanceof Error ? err.message : "Failed to send email."
                          );
                        }
                      }}
                      className="font-semibold text-[#8B6D38] hover:underline shrink-0 cursor-pointer"
                    >
                      Send Link
                    </button>
                  </div>
                )}
              </div>
              <button
                type="submit"
                className="devi-gold-btn px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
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
