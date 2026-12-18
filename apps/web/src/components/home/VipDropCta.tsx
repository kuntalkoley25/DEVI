"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";

export function VipDropCta({
  title,
  subtitle,
}: {
  title?: string;
  subtitle?: string;
}) {
  const prefersReduced = useReducedMotion();
  const [contact, setContact] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submittedValue, setSubmittedValue] = useState<string | null>(null);

  const btnX = useMotionValue(0);
  const btnY = useMotionValue(0);
  const springX = useSpring(btnX, { stiffness: 260, damping: 18 });
  const springY = useSpring(btnY, { stiffness: 260, damping: 18 });

  const handleMagneticMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReduced || e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    btnX.set(Math.max(-8, Math.min(8, dx * 0.2)));
    btnY.set(Math.max(-6, Math.min(6, dy * 0.2)));
  };

  const resetMagnetic = () => {
    btnX.set(0);
    btnY.set(0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = contact.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    const digitsOnly = trimmed.replace(/\D/g, "");
    const isWhatsApp = digitsOnly.length >= 10 && digitsOnly.length <= 13;

    if (!isEmail && !isWhatsApp) {
      setError("Enter a valid email address or 10-digit WhatsApp number.");
      return;
    }

    setError(null);
    setSubmittedValue(trimmed);
    setContact("");
  };

  return (
    <section
      aria-labelledby="vip-drop-heading"
      className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 sm:pb-20"
    >
      <div
        className="relative rounded-[28px] overflow-hidden border border-[#C5A059]/55 px-6 py-10 sm:px-12 sm:py-14 shadow-[0_24px_60px_rgba(139,109,56,0.14)]"
        style={{
          background:
            "radial-gradient(circle at 12% 20%, rgba(255,255,255,0.72), transparent 46%), radial-gradient(circle at 88% 82%, rgba(197,160,89,0.28), transparent 48%), linear-gradient(135deg, #FBF6EA 0%, #F4E8CD 55%, #ECD8AE 100%)",
        }}
      >
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 text-[#1F1A14]">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/75 border border-[#C5A059]/50 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#8B6D38] mb-4">
              <Sparkles className="w-3.5 h-3.5 text-[#9A7B3E]" />
              PRIVATE ATELIER LIST &bull; KK JEWELLERY ENTERPRISE
            </span>

            <h2
              id="vip-drop-heading"
              className="font-serif text-3xl sm:text-4xl lg:text-[42px] leading-[1.12] tracking-tight text-[#1F1A14]"
            >
              {title || (
                <>
                  Get early access to{" "}
                  <em className="italic font-normal text-[#8B6D38]">
                    limited drops.
                  </em>
                </>
              )}
            </h2>

            <p className="text-[14px] text-[#5B5044] mt-3 max-w-xl leading-relaxed">
              {subtitle ||
                "Receive priority festive lookbooks, bridal trunk invitations, and private pre-order alerts before public release."}
            </p>
          </div>

          <div className="lg:col-span-5">
            {submittedValue ? (
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl bg-white/85 backdrop-blur-md border border-[#C5A059]/60 p-5 text-[#1F1A14] shadow-xs"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#8B6D38] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[14px] font-semibold">
                      Private Drop Access Confirmed
                    </p>
                    <p className="text-[12.5px] text-[#5B5044] mt-1">
                      Registered <span className="font-medium text-[#1F1A14]">{submittedValue}</span> for upcoming bridal &amp; festive previews.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmittedValue(null)}
                  className="mt-3 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#8B6D38] hover:underline cursor-pointer"
                >
                  Add another contact
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-1.5 rounded-2xl sm:rounded-full bg-white/95 backdrop-blur-md border border-[#D4B77C] focus-within:border-[#8B6D38] shadow-xs transition-colors">
                  <input
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="Email or WhatsApp number..."
                    aria-label="Email address or WhatsApp number for private drops"
                    data-private="true"
                    className="ph-no-capture flex-1 bg-transparent rounded-xl sm:rounded-full px-4 py-2.5 text-[13.5px] text-[#1F1A14] placeholder:text-[#8C8072] focus:outline-none min-w-0 [&:-webkit-autofill]:rounded-full [&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#ffffff] [&:-webkit-autofill]:[-webkit-text-fill-color:#1F1A14]"
                  />
                  <motion.button
                    type="submit"
                    style={prefersReduced ? undefined : { x: springX, y: springY }}
                    onPointerMove={handleMagneticMove}
                    onPointerLeave={resetMagnetic}
                    className="devi-gold-btn px-6 py-3 rounded-full text-[12px] font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                  >
                    <span>Join List</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </motion.button>
                </div>

                {error && (
                  <p className="text-[12px] font-medium text-[#8A1C24] px-2">{error}</p>
                )}

                <p className="text-[11px] text-[#5B5044] px-2 leading-relaxed">
                  By joining, you opt in to promotional drop previews from DEVI. You can{" "}
                  <Link href="/unsubscribe" className="underline font-medium text-[#8B6D38] hover:text-[#1F1A14]">
                    unsubscribe
                  </Link>{" "}
                  anytime in one click.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
