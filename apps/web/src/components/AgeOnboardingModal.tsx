"use client";

import React, { useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";

function getAgeFromIso(dobIso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dobIso)) return null;
  const [y, m, d] = dobIso.split("-").map(Number);
  const dob = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const md = now.getUTCMonth() - dob.getUTCMonth();
  if (md < 0 || (md === 0 && now.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

export function AgeOnboardingModal() {
  const { user, refreshUser, logout } = useAuth();
  const [dob, setDob] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const computedAge = useMemo(() => getAgeFromIso(dob), [dob]);
  const isMinor = computedAge !== null && computedAge < 18;

  const needsAgeOnboarding = Boolean(
    user &&
      user.role === "customer" &&
      !user.dateOfBirth &&
      !user.isAgeVerified
  );

  const awaitingParentalApproval = Boolean(
    user &&
      user.role === "customer" &&
      user.parentalConsentStatus === "PENDING"
  );

  if (!needsAgeOnboarding && !awaitingParentalApproval) {
    return null;
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        isAgeVerified: boolean;
        parentalConsentStatus: string;
        parentalVerificationSent?: boolean;
      }>("/users/me/age-verification", {
        method: "POST",
        body: JSON.stringify({
          dateOfBirth: dob,
          ...(isMinor && guardianEmail.trim()
            ? { guardianEmail: guardianEmail.trim() }
            : {}),
        }),
      });
      await refreshUser();
      if (res.parentalConsentStatus === "PENDING") {
        setNotice(
          "A verifiable parental consent link was sent to your parent/guardian email address."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not complete DPDP age verification."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Age verification required"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
        <div className="flex items-center gap-2 text-[#8B6D38]">
          <ShieldCheck className="w-5 h-5" />
          <p className="text-xs font-bold uppercase tracking-wider">
            India DPDP Act 2023 Compliance
          </p>
        </div>

        <h2 className="font-serif text-2xl font-medium text-[#1F1A14]">
          {awaitingParentalApproval
            ? "Parental Consent Pending"
            : "Confirm Your Date of Birth"}
        </h2>

        {awaitingParentalApproval ? (
          <div className="space-y-4 text-xs text-[#4B4237] leading-relaxed">
            <p>
              Under Section 9 of the Digital Personal Data Protection Act, 2023, accounts for users under 18 require verifiable parental/guardian consent before data processing or purchases are enabled.
            </p>
            <p className="bg-[#FAF2E1] border border-[#E6D4AC] rounded-lg p-3 text-[#6E521C]">
              Please ask your parent or guardian ({user?.guardianEmail || "on file"}) to click the verification link sent to their inbox, then refresh below.
            </p>
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => void logout()}
                className="px-4 py-2 rounded-lg border border-[#DED4BE] bg-white text-xs font-semibold cursor-pointer"
              >
                Sign Out
              </button>
              <button
                type="button"
                onClick={() => void refreshUser()}
                className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Check Consent Status
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <p className="text-xs text-[#5B5044] leading-relaxed">
              Before completing onboarding for your Google / DEVI account, please verify your date of birth under India DPDP Act 2023 (Section 9).
            </p>

            {error && (
              <div className="text-xs bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg">
                {error}
              </div>
            )}
            {notice && (
              <div className="text-xs bg-[#E6F3EA] border border-[#B8DEC5] text-[#216B42] px-3 py-2 rounded-lg">
                {notice}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#4B4237]">
                Date of Birth *
              </label>
              <input
                type="date"
                required
                max={todayIso}
                value={dob}
                data-private="true"
                onChange={(e) => setDob(e.target.value)}
                className="ph-no-capture w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2 text-sm"
              />
            </div>

            {isMinor && (
              <div className="space-y-2 bg-[#FAF2E1] border border-[#E6D4AC] p-3 rounded-xl">
                <p className="text-[11px] font-semibold text-[#6E521C]">
                  You appear to be under 18. Depending on store policy, registration is either restricted to 18+ or requires verifiable guardian consent:
                </p>
                <input
                  type="email"
                  value={guardianEmail}
                  data-private="true"
                  onChange={(e) => setGuardianEmail(e.target.value)}
                  placeholder="Parent / Legal Guardian Email"
                  className="ph-no-capture w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => void logout()}
                className="px-4 py-2 rounded-lg border border-[#DED4BE] bg-white text-xs font-semibold cursor-pointer"
              >
                Cancel &amp; Sign Out
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="devi-gold-btn px-5 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting ? "Verifying..." : "Confirm Age"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
