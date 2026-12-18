"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  ArrowRight,
  UserPlus,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { useAuth, UserProfile } from "@/context/AuthContext";

type AuthMode = "signin" | "register";

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function LoginFormContent() {
  const {
    loginWithPassword,
    loginWithGoogle,
    registerAccount,
    sendPasswordReset,
  } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "";

  const initialMode: AuthMode =
    searchParams.get("mode") === "register" ? "register" : "signin";

  const [mode, setMode] = useState<AuthMode>(initialMode);

  // Sign In state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Create Account state
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regDob, setRegDob] = useState("");
  const [regGuardianEmail, setRegGuardianEmail] = useState("");
  const [regMarketingOptIn, setRegMarketingOptIn] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isSafeInternalPath = (url: string) =>
    url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\");

  const redirectAfterAuth = (profile: UserProfile) => {
    if (profile.role === "admin") {
      router.push("/admin");
    } else if (nextUrl && isSafeInternalPath(nextUrl) && nextUrl !== "/admin") {
      router.push(nextUrl);
    } else {
      router.push("/account");
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const profile = await loginWithPassword(identifier, password);
      redirectAfterAuth(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setNotice("");
    setGoogleLoading(true);
    try {
      const profile = await loginWithGoogle();
      redirectAfterAuth(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError("");
    setNotice("");
    if (!identifier.trim() || !identifier.includes("@")) {
      setError(
        "Enter your registered email address above, then click Forgot Password."
      );
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(identifier);
      setNotice(
        `Password reset email sent to ${identifier.trim().toLowerCase()}. Please check your inbox and spam folder.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to send password reset email."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!regEmail.trim() || !regEmail.includes("@")) {
      setError("Please enter a valid email address for account verification.");
      return;
    }
    if (!regDob) {
      setError("Please enter your date of birth to confirm eligibility under DPDP Act 2023.");
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const profile = await registerAccount({
        name: regName,
        phone: regPhone,
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        dateOfBirth: regDob,
        guardianEmail: regGuardianEmail.trim() || undefined,
        marketingOptIn: regMarketingOptIn,
      });
      redirectAfterAuth(profile);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create account."
      );
    } finally {
      setLoading(false);
    }
  };

  const regAgeYears = (() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(regDob)) return null;
    const [y, m, d] = regDob.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (Number.isNaN(dt.getTime())) return null;
    const now = new Date();
    let age = now.getUTCFullYear() - dt.getUTCFullYear();
    const md = now.getUTCMonth() - dt.getUTCMonth();
    if (md < 0 || (md === 0 && now.getUTCDate() < dt.getUTCDate())) age--;
    return age;
  })();
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <main className="flex-1 flex items-center justify-center px-3 sm:px-4 py-8 sm:py-12">
      <div className="devi-card max-w-md w-full p-5 sm:p-7 space-y-5">
        <div className="text-center space-y-2">
          <div className="flex justify-center pb-1">
            <img
              src="/images/devi-logo-full.png"
              alt="DEVI"
              className="h-20 w-auto object-contain"
            />
          </div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-[#8B6D38] uppercase">
            <Sparkles className="w-3 h-3" />
            <span>DEVI ATELIER ACCESS</span>
            <Sparkles className="w-3 h-3" />
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#231A15]">
            {mode === "register"
              ? "Create Your Account"
              : "Sign In to Your Account"}
          </h1>
          <p className="text-xs text-[#6E6356]">
            {mode === "register"
              ? "Every new user creates a verified DEVI account synced across Web & Android."
              : "Sign in to your DEVI account with email, mobile number, or Google."}
          </p>
        </div>

        {/* Mode Switcher: Sign In vs Create Account */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F4EDE0] border border-[#E6DEC8] rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError("");
              setNotice("");
            }}
            className={`py-2 rounded-md transition-colors cursor-pointer ${
              mode === "signin"
                ? "bg-white text-[#1F1A14] shadow-xs"
                : "text-[#6E6356] hover:text-[#1F1A14]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
              setNotice("");
            }}
            className={`py-2 rounded-md transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === "register"
                ? "bg-white text-[#8B6D38] shadow-xs"
                : "text-[#6E6356] hover:text-[#1F1A14]"
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Create Account</span>
          </button>
        </div>

        {notice && (
          <div className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2.5 rounded-lg flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p>{notice}</p>
          </div>
        )}

        {error && (
          <div className="text-xs bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-lg space-y-1">
            <p>{error}</p>
            {mode === "signin" &&
              error.toLowerCase().includes("create a new account") && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError("");
                    if (identifier.includes("@")) {
                      setRegEmail(identifier);
                    } else {
                      setRegPhone(identifier);
                    }
                  }}
                  className="font-semibold underline text-[#8B6D38] cursor-pointer"
                >
                  Create New Account Now →
                </button>
              )}
          </div>
        )}

        {/* Continue with Google (Firebase Auth OAuth) */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading || googleLoading}
          className="w-full bg-white hover:bg-[#FAF7F0] border border-[#DED4BE] text-[#1F1A14] py-2.5 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
        >
          <GoogleIcon />
          <span>
            {googleLoading
              ? "Connecting with Google..."
              : mode === "register"
                ? "Sign up with Google"
                : "Continue with Google"}
          </span>
        </button>

        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t border-[#E6DEC8]" />
          <span className="shrink mx-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8C8072]">
            or with credentials
          </span>
          <div className="flex-grow border-t border-[#E6DEC8]" />
        </div>

        {mode === "signin" ? (
          <div className="space-y-4">
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#4B4237]">
                  Email or Mobile Number
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  data-private="true"
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter email or 10-digit mobile number"
                  autoComplete="username"
                  className="ph-no-capture w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59149]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#4B4237]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={loading}
                    className="text-[11px] font-medium text-[#8B6D38] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    data-private="true"
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="ph-no-capture w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:border-[#B59149]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E6356] hover:text-[#1F1A14] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full devi-gold-btn py-2.5 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <span>{loading ? "Authenticating..." : "Sign In"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <p className="text-center text-xs text-[#6E6356] pt-1">
              New to DEVI?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                  setNotice("");
                }}
                className="font-semibold text-[#8B6D38] hover:underline cursor-pointer"
              >
                Create Account →
              </button>
            </p>
          </div>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#4B4237]">
                Full Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Enter your full name"
                autoComplete="name"
                className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#B59149]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#4B4237]">
                10-Digit Mobile Number *
              </label>
              <input
                type="tel"
                required
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="Enter 10-digit mobile number"
                autoComplete="tel"
                className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#B59149]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#4B4237]">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={regEmail}
                data-private="true"
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="Enter your email address"
                autoComplete="email"
                className="ph-no-capture w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#B59149]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#4B4237]">
                Date of Birth * <span className="font-normal text-[#6E6356]">(18+ / DPDP Act)</span>
              </label>
              <input
                type="date"
                required
                max={todayIso}
                value={regDob}
                data-private="true"
                onChange={(e) => setRegDob(e.target.value)}
                className="ph-no-capture w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#B59149]"
              />
            </div>

            {regAgeYears !== null && regAgeYears < 18 && (
              <div className="space-y-1.5 bg-[#FAF2E1] border border-[#E6D4AC] p-3 rounded-lg">
                <p className="text-[11px] font-semibold text-[#6E521C]">
                  Under-18 accounts are blocked when 18+ mode is active or require verifiable parental email consent under India DPDP Act 2023 Section 9.
                </p>
                <input
                  type="email"
                  value={regGuardianEmail}
                  data-private="true"
                  onChange={(e) => setRegGuardianEmail(e.target.value)}
                  placeholder="Parent / Legal Guardian Email (if minor signups enabled)"
                  className="ph-no-capture w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-1.5 text-xs"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#4B4237]">
                Create Password *
              </label>
              <div className="relative">
                <input
                  type={showRegPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete="new-password"
                  className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg pl-3.5 pr-10 py-2 text-sm focus:outline-none focus:border-[#B59149]"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword((v) => !v)}
                  aria-label={showRegPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E6356] hover:text-[#1F1A14] cursor-pointer"
                >
                  {showRegPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#4B4237]">
                Confirm Password *
              </label>
              <input
                type={showRegPassword ? "text" : "password"}
                required
                minLength={6}
                value={regConfirmPassword}
                onChange={(e) => setRegConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                autoComplete="new-password"
                className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#B59149]"
              />
            </div>

            <label className="flex items-start gap-2.5 text-[11.5px] text-[#5B5044] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={regMarketingOptIn}
                onChange={(e) => setRegMarketingOptIn(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#8B6D38]"
              />
              <span>
                Email me new DEVI collection drops and festive offers (optional; you can unsubscribe in one click anytime).
              </span>
            </label>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full devi-gold-btn py-2.5 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>{loading ? "Creating Account..." : "Create Account"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-center text-xs text-[#6E6356]">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError("");
                  setNotice("");
                }}
                className="font-semibold text-[#8B6D38] hover:underline cursor-pointer"
              >
                Sign In
              </button>
            </p>
          </form>
        )}

        <div className="pt-2 border-t border-[#EFE8DA] flex items-center justify-center gap-1.5 text-[11px] text-[#7C7163]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#9A7B3E]" />
          <span>Protected by Firebase Authentication</span>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader />
      <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
        <LoginFormContent />
      </Suspense>
      <StorefrontFooter />
    </div>
  );
}
