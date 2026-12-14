"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Sparkles, ArrowRight, UserPlus, Eye, EyeOff } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

type AuthMode = "signin" | "register";

function LoginFormContent() {
  const { loginWithOtp, loginWithPassword, registerAccount } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "";

  const initialMode: AuthMode =
    searchParams.get("mode") === "register" ? "register" : "signin";

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [signInMethod, setSignInMethod] = useState<"password" | "otp">("password");

  // Sign In state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpHint, setOtpHint] = useState("");

  // Create Account state
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const profile = await loginWithPassword(identifier, password);
      if (profile.role === "admin") {
        router.push("/admin");
      } else if (nextUrl && nextUrl !== "/admin") {
        router.push(nextUrl);
      } else {
        router.push("/account");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<{ devOtpHint?: string }>("/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({ identifier }),
      });
      setOtpHint(res.devOtpHint || "");
      setOtpSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const profile = await loginWithOtp(identifier, otp);
      if (profile.role === "admin") {
        router.push("/admin");
      } else if (nextUrl && nextUrl !== "/admin") {
        router.push(nextUrl);
      } else {
        router.push("/account");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (regPassword !== regConfirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await registerAccount({
        name: regName,
        phone: regPhone,
        email: regEmail.trim() || undefined,
        password: regPassword,
      });
      router.push(nextUrl && nextUrl !== "/admin" ? nextUrl : "/account");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create account."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center px-3 sm:px-4 py-8 sm:py-12">
      <div className="devi-card max-w-md w-full p-5 sm:p-7 space-y-6">
        <div className="text-center space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-[#8B6D38] uppercase">
            <Sparkles className="w-3 h-3" />
            <span>DEVI ATELIER ACCESS</span>
            <Sparkles className="w-3 h-3" />
          </p>
          <h1 className="font-serif text-3xl font-medium">
            {mode === "register" ? "Create Your Account" : "Welcome to DEVI"}
          </h1>
          <p className="text-xs text-[#6E6356]">
            {mode === "register"
              ? "Every new user creates a personal DEVI account synced across Web & Android."
              : "Sign in to your DEVI account. New users must create a new account first."}
          </p>
        </div>

        {/* Mode Switcher: Sign In vs Create Account */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F4EDE0] border border-[#E6DEC8] rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError("");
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

        {mode === "signin" ? (
          <div className="space-y-4">
            <form
              onSubmit={
                signInMethod === "password"
                  ? handlePasswordLogin
                  : otpSent
                    ? handleVerifyOtp
                    : handleSendOtp
              }
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#4B4237]">
                  Mobile Number or Email
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    setOtpSent(false);
                  }}
                  placeholder="Enter mobile number or email"
                  className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59149]"
                />
              </div>

              {signInMethod === "password" ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#4B4237]">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:border-[#B59149]"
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
              ) : (
                otpSent && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#4B4237]">
                      Verification OTP
                    </label>
                    <input
                      type="text"
                      required
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="Enter 6-digit OTP"
                      className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3.5 py-2.5 text-sm tracking-widest focus:outline-none focus:border-[#B59149]"
                    />
                    {otpHint && (
                      <p className="text-[11px] text-[#6E6356]">
                        OTP sent to {identifier} (Local dev code: {otpHint})
                      </p>
                    )}
                  </div>
                )
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full devi-gold-btn py-2.5 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {loading
                    ? "Authenticating..."
                    : signInMethod === "password"
                      ? "Sign In"
                      : otpSent
                        ? "Verify & Sign In"
                        : "Send Verification OTP"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setSignInMethod((m) => (m === "password" ? "otp" : "password"));
                  setOtpSent(false);
                  setError("");
                }}
                className="text-[#8B6D38] hover:underline cursor-pointer"
              >
                {signInMethod === "password"
                  ? "Sign in with OTP instead"
                  : "Sign in with Password instead"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
                className="font-semibold text-[#1F1A14] hover:text-[#8B6D38] cursor-pointer"
              >
                New user? Create Account →
              </button>
            </div>

            <p className="text-[11px] text-[#6E6356] flex items-center justify-center gap-1.5 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#8B6D38]" />
              <span>15-min JWT + HTTP-Only Refresh Token Rotation</span>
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
                Email Address (Optional)
              </label>
              <input
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="Enter email address"
                autoComplete="email"
                className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#B59149]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#4B4237]">
                Create Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                autoComplete="new-password"
                className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#B59149]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#4B4237]">
                Confirm Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={regConfirmPassword}
                onChange={(e) => setRegConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                autoComplete="new-password"
                className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#B59149]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full devi-gold-btn py-2.5 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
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
                }}
                className="font-semibold text-[#8B6D38] hover:underline cursor-pointer"
              >
                Sign In
              </button>
            </p>
          </form>
        )}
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
