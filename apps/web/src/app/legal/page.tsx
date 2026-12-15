"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  FileBadge,
  KeyRound,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Minus,
  PackageCheck,
  PhoneCall,
  Plus,
  Printer,
  RotateCcw,
  Scale,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { BespokeModal } from "@/components/BespokeModal";
import { useStoreSettings } from "@/context/StoreSettingsContext";

type LegalPageKey = "contact" | "privacy" | "terms" | "refund" | "shipping";

interface BrandConfig {
  legalEntity: string;
  website: string;
  email: string;
  phone: string;
  gstin: string;
  cityState: string;
  address: string;
  grievanceName: string;
  grievanceEmail: string;
  hours: string;
}

const DEFAULT_BRAND: BrandConfig = {
  legalEntity: "DEVI Imitation Jewels Private Limited",
  website: "www.devijewels.in",
  email: "concierge@devijewels.in",
  phone: "+91 33 4000 0000",
  gstin: "19AABCD1234E1Z5",
  cityState: "Kolkata, West Bengal, India",
  address:
    "Atelier House, 14 Rope Walk Lane, Kala Ghoda, Fort, Mumbai 400001 & Kolkata Craft Studio, India",
  grievanceName: "Kuntal Koley",
  grievanceEmail: "grievance@devijewels.in",
  hours: "Monday to Saturday, 10:00 AM – 7:00 PM IST",
};

const PAGE_META: Record<
  LegalPageKey,
  { eyebrow: string; title: string; subtitle: string; badge: string }
> = {
  contact: {
    eyebrow: "Atelier & Client Concierge",
    title: "Contact Us",
    subtitle:
      "Connect with our jewellery specialists for order assistance, private bridal styling, quality verification, or formal grievance redressal.",
    badge: "Response Within 24 Business Hours",
  },
  privacy: {
    eyebrow: "Data Protection & Trust",
    title: "Privacy Policy",
    subtitle:
      "How DEVI collects, safeguards, and uses your personal data in accordance with the Digital Personal Data Protection Act, 2023 and Indian IT Rules.",
    badge: "DPDP Act 2023 Aligned",
  },
  terms: {
    eyebrow: "Website & Purchase Governance",
    title: "Terms & Conditions",
    subtitle:
      "The terms governing your use of the DEVI website, plating & craft disclosures, bespoke orders, KYC compliance, and intellectual property.",
    badge: "Indian Contract Act & E-Commerce Rules",
  },
  refund: {
    eyebrow: "Returns, Exchanges & Re-Plating",
    title: "Refund & Cancellation Policy",
    subtitle:
      "Transparent rules for cancelling orders, returning or exchanging eligible ready-to-ship imitation jewellery within 15 days, and complimentary care.",
    badge: "15-Day Insured Returns",
  },
  shipping: {
    eyebrow: "Secure Logistics & Insurance",
    title: "Shipping & Delivery Policy",
    subtitle:
      "Every DEVI parcel travels in tamper-evident packaging with 100% transit insurance and OTP handover verification.",
    badge: "100% Insured Transit",
  },
};

const FAQS = [
  {
    q: "Are DEVI pieces hypoallergenic and anti-tarnish?",
    a: "Yes. Every DEVI imitation piece is crafted on lead-free, nickel-free brass or alloy bases finished with 1g micro gold plating, 22K/18K rose gold plating, AD rhodium, or oxidised lacquer coating for lasting tarnish resistance.",
  },
  {
    q: "Is my jewellery insured during shipping?",
    a: "Completely. DEVI insures every domestic parcel for 100% of its invoice value from dispatch until OTP-verified handover to you.",
  },
  {
    q: "Can I book a private bridal or bespoke consultation?",
    a: "Yes. Select Bespoke / Bridal Consultation in the concierge form or click Book Private Visit from the storefront to schedule an in-atelier or video appointment.",
  },
  {
    q: "What payment methods are accepted on DEVI?",
    a: "DEVI accepts prepaid checkout via UPI (GPay, PhonePe, Paytm), domestic & international Credit/Debit Cards, and NetBanking through our encrypted Razorpay gateway.",
  },
];

interface PolicySection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: Array<{ label?: string; text: string }>;
  note?: string;
  table?: {
    headers: string[];
    rows: string[][];
  };
}

interface HighlightCard {
  icon:
    | "lock"
    | "user-check"
    | "file-badge"
    | "award"
    | "scale"
    | "landmark"
    | "clock"
    | "rotate-ccw"
    | "sparkles"
    | "shield"
    | "package-check"
    | "key-round";
  title: string;
  text: string;
}

function renderHighlightIcon(name: HighlightCard["icon"]) {
  const cls = "w-4 h-4";
  switch (name) {
    case "lock":
      return <Lock className={cls} />;
    case "user-check":
      return <UserCheck className={cls} />;
    case "file-badge":
      return <FileBadge className={cls} />;
    case "award":
      return <Award className={cls} />;
    case "scale":
      return <Scale className={cls} />;
    case "landmark":
      return <Landmark className={cls} />;
    case "clock":
      return <Clock className={cls} />;
    case "rotate-ccw":
      return <RotateCcw className={cls} />;
    case "sparkles":
      return <Sparkles className={cls} />;
    case "shield":
      return <Shield className={cls} />;
    case "package-check":
      return <PackageCheck className={cls} />;
    case "key-round":
      return <KeyRound className={cls} />;
  }
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (q.length < 2) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        regex.test(part) ? (
          <mark
            key={idx}
            className="bg-amber-200/80 text-[#1F1A14] rounded px-0.5"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

function LegalCentreContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { settings } = useStoreSettings();

  const paramTab = searchParams.get("tab") as LegalPageKey | null;
  const activePage: LegalPageKey =
    paramTab && PAGE_META[paramTab] ? paramTab : "contact";

  const [searchQuery, setSearchQuery] = useState("");
  const [brand, setBrand] = useState<BrandConfig>(DEFAULT_BRAND);
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [brandDraft, setBrandDraft] = useState<BrandConfig>(DEFAULT_BRAND);
  const [bespokeOpen, setBespokeOpen] = useState(false);

  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [toast, setToast] = useState("");

  // Contact form state
  const [cfName, setCfName] = useState("");
  const [cfEmail, setCfEmail] = useState("");
  const [cfPhone, setCfPhone] = useState("");
  const [cfOrder, setCfOrder] = useState("");
  const [cfTopic, setCfTopic] = useState("Order & Insured Shipping");
  const [cfMessage, setCfMessage] = useState("");
  const [cfError, setCfError] = useState("");
  const [submittedTickets, setSubmittedTickets] = useState<
    Array<{ id: string; topic: string; summary: string }>
  >([]);

  // Shipping timeline estimator
  const [shipType, setShipType] = useState<"ready" | "custom" | "bridal">("ready");
  const [shipRegion, setShipRegion] = useState<"metro" | "nonmetro" | "intl">(
    "metro"
  );

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("devi_brand_config_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        setBrand({ ...DEFAULT_BRAND, ...parsed });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  const switchTab = (tab: LegalPageKey) => {
    setSearchQuery("");
    router.push(`/legal?tab=${tab}`);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const policyMap = useMemo<
    Record<
      Exclude<LegalPageKey, "contact">,
      { highlights: HighlightCard[]; sections: PolicySection[] }
    >
  >(() => {
    const b = brand;
    const hsn = settings.commerce.hsnCode || "7117";
    const gstPct = settings.commerce.gstRatePercent ?? 3;

    return {
      privacy: {
        highlights: [
          {
            icon: "lock",
            title: "Zero Card Storage",
            text: "Payments are processed via PCI-DSS Level 1 gateways; DEVI never stores CVV or full card numbers.",
          },
          {
            icon: "user-check",
            title: "Data Principal Rights",
            text: "Request access, correction, consent withdrawal, or erasure of your data at any time.",
          },
          {
            icon: "file-badge",
            title: "Statutory KYC Privacy",
            text: "PAN details collected for high-value orders are AES-256 encrypted and used strictly for tax compliance.",
          },
        ],
        sections: [
          {
            id: "pp-scope",
            title: "1. Introduction & Scope",
            paragraphs: [
              `This Privacy Policy explains how ${b.legalEntity} (operating under the brand name "DEVI" through ${b.website}, our mobile apps, and ateliers) collects, uses, stores, shares, and protects your personal data.`,
              `Published in compliance with the Digital Personal Data Protection Act, 2023 (DPDP Act), the Information Technology Act, 2000, and the Information Technology (Reasonable Security Practices and Procedures) Rules, 2011. By accessing ${b.website} or placing an order, you consent to the practices described here.`,
            ],
          },
          {
            id: "pp-collect",
            title: "2. Information We Collect",
            paragraphs: [
              "We collect only the personal data necessary to craft, quality-check, insure, and deliver your imitation jewellery:",
            ],
            bullets: [
              {
                label: "Identity & Contact Information:",
                text: "Full name, billing and shipping addresses, email address, mobile number, and recipient details for gifted pieces.",
              },
              {
                label: "Statutory KYC Information:",
                text: "Permanent Account Number (PAN) where mandated under Income Tax rules, encrypted on file, and recipient verification at delivery.",
              },
              {
                label: "Transaction & Payment Metadata:",
                text: "Order history, ring/bangle size preferences, engraving/custom notes, GST invoice details, and Razorpay payment references. Full card numbers and UPI PINs are never stored on DEVI servers.",
              },
              {
                label: "Technical & Location Data:",
                text: "Session tokens, browser metadata, and optional browser geolocation (requested strictly when you tap Atelier Locator to compute distances to our ateliers).",
              },
            ],
          },
          {
            id: "pp-use",
            title: "3. How We Use Your Data",
            paragraphs: [],
            bullets: [
              {
                text: "To process, craft, quality-verify, insure, and deliver your imitation jewellery orders and bespoke bridal inquiries.",
              },
              {
                text: `To issue GST tax invoices (HSN ${hsn}) and DEVI Anti-Tarnish Quality Certificates.`,
              },
              {
                text: "To verify delivery via OTP and protect accounts against unauthorised access.",
              },
              {
                text: "To administer returns, exchanges, and complimentary polishing or re-plating service requests.",
              },
              {
                text: "To send transactional alerts (order confirmation, AWB tracking, OTP) and optional collection previews.",
              },
            ],
          },
          {
            id: "pp-cookies",
            title: "4. Cookies & Similar Technologies",
            paragraphs: [
              "DEVI uses essential cookies and encrypted session tokens to keep your shopping bag synchronised across web and mobile, secure checkout sessions, and preserve your location or UI preferences.",
            ],
          },
          {
            id: "pp-sharing",
            title: "5. Data Sharing & Third-Party Partners",
            paragraphs: [
              "We never sell or rent your personal data. Limited information is shared strictly on a need-to-know basis with:",
            ],
            bullets: [
              {
                label: "Insured Logistics Partners:",
                text: "BlueDart Air and Shiprocket couriers for insured parcel delivery and reverse pickups.",
              },
              {
                label: "Payment Gateways:",
                text: "RBI-authorised Razorpay infrastructure for encrypted UPI, Card, and NetBanking settlement.",
              },
              {
                label: "Statutory Authorities:",
                text: "Tax auditors or regulatory bodies where strictly required by Indian law.",
              },
            ],
          },
          {
            id: "pp-security",
            title: "6. Data Security & Retention",
            paragraphs: [
              "We employ 256-bit TLS/SSL encryption in transit, AES-256 encryption for sensitive KYC fields, bcrypt password hashing, and role-based access controls. Tax and invoice records are retained for 8 years under Indian GST regulations.",
            ],
          },
          {
            id: "pp-rights",
            title: "7. Your Rights Under Indian Law",
            paragraphs: ["As a Data Principal, you have the right to:"],
            bullets: [
              { text: "Request a summary of personal data held by DEVI." },
              { text: "Request correction or updating of inaccurate account details." },
              { text: "Withdraw consent for promotional communications at any time." },
              {
                text: "Request account erasure once statutory tax/warranty obligations expire.",
              },
            ],
          },
          {
            id: "pp-grievance",
            title: "8. Grievance Officer & Contact",
            paragraphs: [
              "For privacy inquiries, data-access requests, or complaints, contact our designated Grievance Officer:",
            ],
            bullets: [
              { label: "Name:", text: b.grievanceName },
              { label: "Email:", text: b.grievanceEmail },
              { label: "Address:", text: b.address },
              {
                label: "Resolution Timeline:",
                text: "Acknowledgement within 48 hours; resolution within 30 days.",
              },
            ],
          },
        ],
      },
      terms: {
        highlights: [
          {
            icon: "award",
            title: "Anti-Tarnish & Nickel-Free",
            text: "All DEVI imitation jewellery uses lead-free, skin-safe brass/alloy bases with micron plating and lacquer protection.",
          },
          {
            icon: "scale",
            title: "Handcrafted Tolerance",
            text: "Artisanal imitation pieces may vary ±3% in dimensions or stone setting; every item undergoes studio QC.",
          },
          {
            icon: "landmark",
            title: `HSN ${hsn} & ${gstPct}% GST`,
            text: "Transparent pricing breakdowns display base alloy/plating rates, craftsmanship charges, stones, and statutory GST.",
          },
        ],
        sections: [
          {
            id: "tc-acceptance",
            title: "1. Acceptance of Terms & Eligibility",
            paragraphs: [
              `These Terms & Conditions govern your access to ${b.website} and all purchases made from ${b.legalEntity} ("DEVI"). By creating an account or placing an order, you confirm that you are at least 18 years old and legally competent to contract under the Indian Contract Act, 1872.`,
            ],
          },
          {
            id: "tc-products",
            title: "2. Handcrafted Imitation Jewellery & Stones",
            paragraphs: [
              "DEVI specialises exclusively in handcrafted imitation & fashion jewellery. Accordingly:",
            ],
            bullets: [
              {
                label: "Base & Finish Transparency:",
                text: "Every piece is clearly labelled by finish (1g Gold-Plated, 22K Plated, 18K Rose-Plated, AD Rhodium, Oxidised, or Temple Matte Brass) and imitation stone type (Faux Kundan, Faux Polki, AAA+ Cubic Zirconia, Faux Ruby, or Shell Pearl).",
              },
              {
                label: "Handcrafted Variations:",
                text: "Minor artisan variations in hand-painted Meenakari enamel, bead stringing, or patina do not constitute defects.",
              },
              {
                label: "Care Instructions:",
                text: "Keep pieces away from direct perfume sprays, moisture, and harsh chemicals, and store in the velvet box provided.",
              },
            ],
          },
          {
            id: "tc-pricing",
            title: "3. Quality Certification & Dynamic Pricing",
            paragraphs: [],
            bullets: [
              {
                label: "Quality Assurance:",
                text: "Every creation carries a DEVI Quality Studio code and anti-tarnish inspection check prior to dispatch.",
              },
              {
                label: "Pricing & GST:",
                text: `Prices are listed in INR (₹) reflecting current finish/plating rates per gram, artisan craftsmanship charges, stone settings, and applicable ${gstPct}% GST (HSN ${hsn}). Total checkout price is locked for 15 minutes during payment.`,
              },
              {
                label: "Pricing Corrections:",
                text: "In the rare event of a system pricing discrepancy, DEVI reserves the right to cancel before dispatch and refund 100% immediately.",
              },
            ],
          },
          {
            id: "tc-orders",
            title: "4. Orders & Online Payment Methods",
            paragraphs: [
              "An order is confirmed upon successful prepaid settlement via Razorpay (UPI, Credit/Debit Cards, or NetBanking) and issuance of a GST invoice.",
            ],
            bullets: [
              {
                label: "Prepaid Checkout Only:",
                text: "All DEVI orders are fulfilled on a prepaid basis for fastest insured dispatch and OTP-verified delivery.",
              },
              {
                label: "GST Registration:",
                text: `Registered entity GSTIN: ${b.gstin}.`,
              },
            ],
          },
          {
            id: "tc-ip",
            title: "5. Intellectual Property Rights",
            paragraphs: [
              `All jewellery designs, imagery, the interlocking D monogram, DEVI ligature wordmark, and editorial copy on ${b.website} are the exclusive intellectual property of ${b.legalEntity}. No content may be copied or commercially exploited without written consent.`,
            ],
          },
          {
            id: "tc-law",
            title: "6. Governing Law & Dispute Resolution",
            paragraphs: [
              `These Terms are governed by Indian law. Unresolved disputes directed to ${b.grievanceEmail} shall fall under the competent courts in ${b.cityState}, without limiting your statutory rights under the Consumer Protection Act, 2019.`,
            ],
          },
        ],
      },
      refund: {
        highlights: [
          {
            icon: "clock",
            title: "24-Hour Free Cancellation",
            text: "Cancel ready-to-ship orders within 24 hours (or prior to AWB dispatch) for a 100% refund.",
          },
          {
            icon: "rotate-ccw",
            title: "15-Day Return & Exchange",
            text: "Complimentary insured reverse pick-up on unworn ready-to-ship imitation jewellery with intact tags.",
          },
          {
            icon: "sparkles",
            title: "Re-Plating & Studio Care",
            text: "Availing polishing, clasp repair, or 6-month anti-tarnish care directly from your Orders portal.",
          },
        ],
        sections: [
          {
            id: "rc-cancel",
            title: "1. Order Cancellation Policy",
            paragraphs: [],
            bullets: [
              {
                label: "Ready-to-Ship Orders:",
                text: `Cancel free of charge within 24 hours of placement or before courier handoff, whichever is earlier, via ${b.email} or ${b.phone}.`,
              },
              {
                label: "Made-to-Order & Bespoke Customizations:",
                text: "May be cancelled within 24 hours of confirmation before custom plating/sizing begins.",
              },
            ],
          },
          {
            id: "rc-return",
            title: "2. 15-Day Return & Exchange Eligibility",
            paragraphs: [
              "DEVI provides an effortless 15-day return or size/design exchange from delivery on eligible ready-to-ship pieces provided:",
            ],
            bullets: [
              {
                text: "The jewellery is unworn, unaltered, and free of perfume residue, scratches, or breakage.",
              },
              {
                text: "Original DEVI security tag, velvet box, GST invoice, and Quality Card are returned intact.",
              },
            ],
          },
          {
            id: "rc-nonreturn",
            title: "3. Non-Returnable Items",
            paragraphs: [],
            bullets: [
              { text: "Custom-sized or personalised bridal commissions." },
              {
                text: "Pierced earrings / ear studs or nose pins once the hygiene tamper seal is broken (unless defective on arrival).",
              },
              { text: "Pieces damaged by improper moisture/chemical exposure after delivery." },
            ],
          },
          {
            id: "rc-qc",
            title: "4. Quality Check & Refund Timelines",
            paragraphs: [
              `For transit damage or incorrect items, email ${b.email} within 48 hours of delivery with an unedited unboxing video. Approved refunds are processed back to the original UPI, Card, or NetBanking source within 5–7 business days of studio QC (3–4 business days after pickup), or immediately as DEVI Store Credit.`,
            ],
          },
          {
            id: "rc-care",
            title: "5. DEVI Care, Polishing & Re-Plating Assurance",
            paragraphs: [
              "Log in to My Account → Orders & Tracking to request studio services on delivered DEVI pieces:",
            ],
            table: {
              headers: ["Service Type", "Coverage Window", "Turnaround"],
              rows: [
                ["15-Day Creation Exchange", "Within 15 days of delivery", "5–7 business days"],
                ["Anti-Tarnish Lacquer Care & Clasp Check", "Within 6 months of purchase", "7–10 business days"],
                ["Micro Gold / Rhodium Re-Plating", "Lifetime paid studio refresh", "10–14 business days"],
              ],
            },
          },
        ],
      },
      shipping: {
        highlights: [
          {
            icon: "shield",
            title: "100% Transit Insurance",
            text: "Every shipment is insured by DEVI until signed handover at your doorstep.",
          },
          {
            icon: "package-check",
            title: "Tamper-Evident Velvet Box",
            text: "Discreet outer courier seal enclosing DEVI's signature velvet presentation box.",
          },
          {
            icon: "key-round",
            title: "OTP-Verified Handover",
            text: "Tracked live via BlueDart Air / Shiprocket with SMS OTP confirmation.",
          },
        ],
        sections: [
          {
            id: "sd-insurance",
            title: "1. Insured & Tamper-Evident Packaging",
            paragraphs: [
              `Every parcel ordered on ${b.website} ships in a discreet, sealed outer box protecting DEVI's velvet jewel box and GST invoice. Shipments remain 100% insured by ${b.legalEntity} throughout transit.`,
            ],
          },
          {
            id: "sd-processing",
            title: "2. Crafting & Dispatch Timelines",
            paragraphs: [],
            bullets: [
              {
                label: "Ready-to-Ship Pieces:",
                text: "Quality-checked and dispatched within 24–48 business hours of payment.",
              },
              {
                label: "Made-to-Order / Resized Pieces:",
                text: "Dispatched within 7–10 business days.",
              },
              {
                label: "Bridal & Custom Commissions:",
                text: "Dispatched within 14–21 business days with studio milestone updates.",
              },
            ],
          },
          {
            id: "sd-domestic",
            title: "3. Pan-India Delivery Windows",
            paragraphs: [
              "DEVI provides complimentary insured shipping across India via BlueDart Air and Shiprocket.",
            ],
            bullets: [
              {
                label: "Metro Cities (Mumbai, Delhi NCR, Kolkata, Bengaluru, Chennai, Hyderabad, Pune):",
                text: "2–4 business days after dispatch.",
              },
              {
                label: "Tier 2/3 & Rest of India:",
                text: "4–7 business days after dispatch (check your 6-digit PIN code directly on any product page).",
              },
            ],
          },
          {
            id: "sd-intl",
            title: "4. International Shipping",
            paragraphs: [
              "Select collections ship internationally via insured express air (7–14 business days). Destination customs duties or local import taxes, where applicable, are borne by the recipient.",
            ],
          },
          {
            id: "sd-tamper",
            title: "5. Inspecting Your Parcel Upon Delivery",
            paragraphs: [
              `Inspect the outer tamper-evident seal before sharing your delivery OTP. If damaged or torn, please refuse delivery and notify ${b.phone} or ${b.email} within 24 hours.`,
            ],
          },
        ],
      },
    };
  }, [brand, settings.commerce.gstRatePercent, settings.commerce.hsnCode]);

  const currentPolicy =
    activePage !== "contact" ? policyMap[activePage] : undefined;

  const filteredSections = useMemo(() => {
    if (!currentPolicy) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return currentPolicy.sections;
    return currentPolicy.sections.filter((sec) => {
      const hay = [
        sec.title,
        ...sec.paragraphs,
        ...(sec.bullets?.map((b) => `${b.label || ""} ${b.text}`) || []),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [currentPolicy, searchQuery]);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfName.trim() || !cfEmail.trim() || !cfEmail.includes("@") || !cfMessage.trim()) {
      setCfError(
        "Please complete your name, a valid email address, and your message before submitting."
      );
      return;
    }
    setCfError("");
    const ticketId = `DEVI-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    setSubmittedTickets((prev) => [
      {
        id: ticketId,
        topic: cfTopic,
        summary: `${cfName.trim()} (${cfEmail.trim()}) — ${cfMessage.trim().slice(0, 72)}${
          cfMessage.trim().length > 72 ? "..." : ""
        }`,
      },
      ...prev,
    ]);
    setCfMessage("");
    showToast(`Inquiry logged under ${ticketId}. Concierge will reply shortly.`);
  };

  const handleCopyPage = async () => {
    const meta = PAGE_META[activePage];
    const main = document.getElementById("legal-main-content");
    const text =
      `DEVI IMITATION JEWELLERY — ${meta.title.toUpperCase()}\nEffective Date: 15 December 2026\n\n` +
      (main?.innerText?.trim() || meta.subtitle);
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied "${meta.title}" text to clipboard.`);
    } catch {
      showToast("Copy unavailable in this browser.");
    }
  };

  const dispatchMap = {
    ready: {
      label: "1–2 business days",
      note: "In-stock anti-tarnish piece ready for studio QC & dispatch",
    },
    custom: {
      label: "7–10 business days",
      note: "Plated or sized to your specification",
    },
    bridal: {
      label: "14–21 business days",
      note: "Bridal imitation set with milestone updates",
    },
  };
  const transitMap = {
    metro: {
      label: "2–4 business days",
      fee: "Complimentary (100% Insured)",
      kyc: "OTP handover verification",
    },
    nonmetro: {
      label: "4–7 business days",
      fee: "Complimentary (100% Insured)",
      kyc: "OTP handover verification",
    },
    intl: {
      label: "7–14 business days",
      fee: "Calculated at checkout (Insured)",
      kyc: "Signature + local customs",
    },
  };

  const meta = PAGE_META[activePage];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0] text-[#1F1A14]">
      <StorefrontHeader onOpenBespoke={() => setBespokeOpen(true)} />

      {/* Legal Policy Sub-Nav Strip */}
      <div className="border-b border-[#E6DEC8] bg-white/80 backdrop-blur-xs">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 py-2.5">
          <nav
            aria-label="Legal and policy pages"
            className="flex items-center gap-2 sm:gap-5 overflow-x-auto whitespace-nowrap w-full lg:w-auto pb-1 lg:pb-0"
          >
            {(
              [
                { key: "contact", label: "Contact Us" },
                { key: "privacy", label: "Privacy Policy" },
                { key: "terms", label: "Terms & Conditions" },
                { key: "refund", label: "Refund & Cancellation" },
                { key: "shipping", label: "Shipping & Delivery" },
              ] as Array<{ key: LegalPageKey; label: string }>
            ).map((t) => {
              const active = activePage === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => switchTab(t.key)}
                  className={`px-2.5 sm:px-1 py-1.5 text-[11px] sm:text-xs uppercase tracking-[0.12em] border-b-2 transition-colors shrink-0 cursor-pointer ${
                    active
                      ? "border-[#A67C37] text-[#1F1A14] font-semibold"
                      : "border-transparent text-[#6E6356] hover:text-[#1F1A14]"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setBrandDraft(brand);
                setBrandModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#E2D8C8] rounded-lg hover:border-[#9E7638] cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#9E7638]" />
              <span>Brand Details</span>
            </button>
            <button
              type="button"
              onClick={handleCopyPage}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white border border-[#E2D8C8] rounded-lg hover:border-[#9E7638] cursor-pointer"
              title="Copy policy text"
            >
              <Copy className="w-3.5 h-3.5 text-[#9E7638]" />
              <span className="hidden sm:inline">Copy</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#251B14] rounded-lg hover:bg-[#7D5B26] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hero Banner */}
      <section className="border-b border-[#E6DEC8] bg-gradient-to-b from-[#F2EBD9]/75 to-[#FAF7F0]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-11 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#8B6D38] font-semibold mb-2.5">
              <span className="w-6 h-px bg-[#9E7638]" />
              <span>{meta.eyebrow}</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-medium text-[#1F1A14] leading-[1.1]">
              {meta.title}
            </h1>
            <p className="mt-2.5 text-sm sm:text-[15px] text-[#5E5248] leading-relaxed">
              {meta.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#5E5248]">
            <div className="bg-white border border-[#E2D8C8] rounded-lg px-3.5 py-2 flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[#9E7638]" />
              <span>
                Effective: <strong className="text-[#1F1A14]">15 Dec 2026</strong>
              </span>
            </div>
            <div className="bg-white border border-[#E2D8C8] rounded-lg px-3.5 py-2 flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#9E7638]" />
              <span>{meta.badge}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main
        id="legal-main-content"
        className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-11"
      >
        {activePage === "contact" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Atelier Card + Concierge Channels + Grievance Officer */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white border border-[#E2D8C8] rounded-2xl overflow-hidden shadow-xs">
                <div className="relative aspect-[16/10] overflow-hidden bg-[#F0EADC]">
                  <img
                    src="/images/hero-bridal.jpg"
                    alt="DEVI Imitation Jewellery Atelier"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#251B14]/75 via-[#251B14]/15 to-transparent" />
                  <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between text-white">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.2em] text-[#D3B26E]">
                        Flagship Atelier
                      </p>
                      <p className="font-serif text-xl font-medium">
                        {brand.cityState}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-xs text-[11px] font-medium">
                      Private Visits
                    </span>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-lg bg-[#F4EDE0] flex items-center justify-center shrink-0 text-[#8B6D38]">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs uppercase tracking-[0.14em] text-[#6E6356] font-semibold">
                        Registered Office &amp; Atelier
                      </h3>
                      <p className="text-sm text-[#1F1A14] mt-1 leading-relaxed">
                        {brand.address}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-lg bg-[#F4EDE0] flex items-center justify-center shrink-0 text-[#8B6D38]">
                      <PhoneCall className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs uppercase tracking-[0.14em] text-[#6E6356] font-semibold">
                        Concierge &amp; WhatsApp
                      </h3>
                      <p className="text-sm font-semibold text-[#1F1A14] mt-1">
                        {brand.phone}
                      </p>
                      <p className="text-xs text-[#6E6356] mt-0.5">{brand.hours}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-lg bg-[#F4EDE0] flex items-center justify-center shrink-0 text-[#8B6D38]">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs uppercase tracking-[0.14em] text-[#6E6356] font-semibold">
                        Client Care Email
                      </h3>
                      <p className="text-sm font-semibold text-[#1F1A14] mt-1">
                        {brand.email}
                      </p>
                      <p className="text-xs text-[#6E6356] mt-0.5">
                        Order tracking, sizing &amp; bridal inquiries
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Statutory Grievance Officer */}
              <div className="bg-[#F2EBD9]/70 border border-[#E2D8C8] rounded-2xl p-6">
                <div className="flex items-center gap-2.5 mb-3">
                  <Scale className="w-4 h-4 text-[#8B6D38]" />
                  <h3 className="font-serif text-xl font-semibold text-[#1F1A14]">
                    Statutory Grievance Officer
                  </h3>
                </div>
                <p className="text-xs text-[#5E5248] leading-relaxed mb-4">
                  In accordance with the Consumer Protection (E-Commerce) Rules,
                  2020 and Information Technology Rules, formal escalations may
                  be directed to:
                </p>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between gap-4 py-1.5 border-b border-[#E2D8C8]">
                    <dt className="text-[#6E6356]">Officer Name</dt>
                    <dd className="text-[#1F1A14] font-medium text-right">
                      {brand.grievanceName}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1.5 border-b border-[#E2D8C8]">
                    <dt className="text-[#6E6356]">Email</dt>
                    <dd className="text-[#1F1A14] font-medium text-right">
                      {brand.grievanceEmail}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1.5 border-b border-[#E2D8C8]">
                    <dt className="text-[#6E6356]">Entity &amp; GSTIN</dt>
                    <dd className="text-[#1F1A14] font-medium text-right">
                      {brand.legalEntity} • {brand.gstin}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 pt-1.5">
                    <dt className="text-[#6E6356]">Resolution SLA</dt>
                    <dd className="text-[#1F1A14] font-medium text-right">
                      Ack. 48 hrs • Resolution 30 days
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Right Column: Concierge Form + FAQs */}
            <div className="lg:col-span-7 space-y-7">
              <div className="bg-white border border-[#E2D8C8] rounded-2xl p-6 sm:p-8 shadow-xs">
                <div className="mb-6">
                  <span className="text-[11px] uppercase tracking-[0.18em] text-[#8B6D38] font-semibold">
                    Direct Concierge
                  </span>
                  <h2 className="font-serif text-3xl font-medium text-[#1F1A14] mt-1">
                    Write to Our Specialists
                  </h2>
                  <p className="text-sm text-[#6E6356] mt-1">
                    Share your query below and our client care advisor will
                    respond within 24 business hours.
                  </p>
                </div>

                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1.5">
                        Full Name <span className="text-[#9E7638]">*</span>
                      </label>
                      <input
                        type="text"
                        value={cfName}
                        onChange={(e) => setCfName(e.target.value)}
                        placeholder="e.g., Ananya Sen"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F0]/70 border border-[#E2D8C8] rounded-xl focus:outline-none focus:border-[#9E7638] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5">
                        Email Address <span className="text-[#9E7638]">*</span>
                      </label>
                      <input
                        type="email"
                        value={cfEmail}
                        onChange={(e) => setCfEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F0]/70 border border-[#E2D8C8] rounded-xl focus:outline-none focus:border-[#9E7638] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1.5">
                        Phone / WhatsApp
                      </label>
                      <input
                        type="tel"
                        value={cfPhone}
                        onChange={(e) => setCfPhone(e.target.value)}
                        placeholder="+91 98XXX XXXXX"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F0]/70 border border-[#E2D8C8] rounded-xl focus:outline-none focus:border-[#9E7638] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5">
                        Order Number (Optional)
                      </label>
                      <input
                        type="text"
                        value={cfOrder}
                        onChange={(e) => setCfOrder(e.target.value)}
                        placeholder="e.g., #DJ-984211"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F0]/70 border border-[#E2D8C8] rounded-xl focus:outline-none focus:border-[#9E7638] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5">
                      Inquiry Category
                    </label>
                    <select
                      value={cfTopic}
                      onChange={(e) => setCfTopic(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F0]/70 border border-[#E2D8C8] rounded-xl focus:outline-none focus:border-[#9E7638] focus:bg-white"
                    >
                      <option value="Order & Insured Shipping">
                        Order &amp; Insured Shipping
                      </option>
                      <option value="Bespoke / Bridal Consultation">
                        Bespoke / Bridal Consultation
                      </option>
                      <option value="Return, Exchange & Re-Plating">
                        Return, Exchange &amp; Re-Plating Care
                      </option>
                      <option value="Quality & Anti-Tarnish Verification">
                        Quality &amp; Anti-Tarnish Verification
                      </option>
                      <option value="Privacy / Grievance Escalation">
                        Privacy / Grievance Escalation
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5">
                      Message <span className="text-[#9E7638]">*</span>
                    </label>
                    <textarea
                      rows={4}
                      value={cfMessage}
                      onChange={(e) => setCfMessage(e.target.value)}
                      placeholder="Tell us how we can assist you with your DEVI piece..."
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F0]/70 border border-[#E2D8C8] rounded-xl focus:outline-none focus:border-[#9E7638] focus:bg-white"
                    />
                  </div>

                  {cfError && (
                    <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                      {cfError}
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                    <p className="text-[11px] text-[#6E6356]">
                      Protected under our{" "}
                      <button
                        type="button"
                        onClick={() => switchTab("privacy")}
                        className="text-[#8B6D38] underline underline-offset-2 hover:text-[#1F1A14] cursor-pointer"
                      >
                        Privacy Policy
                      </button>
                      .
                    </p>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 text-xs uppercase tracking-[0.16em] font-semibold text-white bg-[#251B14] rounded-xl hover:bg-[#7D5B26] transition-colors cursor-pointer"
                    >
                      <span>Send to Concierge</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>

                {submittedTickets.length > 0 && (
                  <div className="mt-6 pt-5 border-t border-[#E2D8C8]">
                    <p className="text-xs uppercase tracking-[0.14em] text-[#8B6D38] font-semibold mb-3">
                      Your Recent Concierge Inquiries
                    </p>
                    <div className="space-y-2.5">
                      {submittedTickets.map((t) => (
                        <div
                          key={t.id}
                          className="bg-[#F4EDE0]/60 border border-[#E2D8C8] rounded-xl p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-semibold text-[#1F1A14]">
                              {t.id}
                            </span>
                            <span className="mx-1.5 text-[#9E7638]">•</span>
                            <span className="text-[#1F1A14]">{t.topic}</span>
                            <p className="text-[#5E5248] mt-0.5">{t.summary}</p>
                          </div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#E2D8C8] text-[11px] font-medium text-[#7D5B26] shrink-0">
                            <CheckCircle2 className="w-3 h-3" /> Received
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* FAQs */}
              <div className="bg-white border border-[#E2D8C8] rounded-2xl p-6 sm:p-8 shadow-xs">
                <h3 className="font-serif text-2xl font-medium text-[#1F1A14] mb-5">
                  Frequently Asked Questions
                </h3>
                <div className="divide-y divide-[#E2D8C8]">
                  {FAQS.map((item, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={item.q} className="py-3.5 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                          className="w-full flex items-center justify-between gap-4 text-left py-1 cursor-pointer"
                        >
                          <span className="text-sm font-medium text-[#1F1A14]">
                            {item.q}
                          </span>
                          {isOpen ? (
                            <Minus className="w-4 h-4 text-[#9E7638] shrink-0" />
                          ) : (
                            <Plus className="w-4 h-4 text-[#9E7638] shrink-0" />
                          )}
                        </button>
                        {isOpen && (
                          <p className="mt-2 pr-6 text-sm text-[#5E5248] leading-relaxed">
                            {item.a}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          currentPolicy && (
            <>
              {/* Top 3 Highlight Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                {currentPolicy.highlights.map((h) => (
                  <div
                    key={h.title}
                    className="bg-white border border-[#E2D8C8] rounded-2xl p-5 flex items-start gap-3.5 shadow-xs"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#F4EDE0] flex items-center justify-center text-[#8B6D38] shrink-0">
                      {renderHighlightIcon(h.icon)}
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-[#1F1A14]">
                        {h.title}
                      </h2>
                      <p className="text-xs text-[#5E5248] mt-1 leading-relaxed">
                        {h.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Interactive Shipping Estimator */}
              {activePage === "shipping" && (
                <div className="bg-[#F2EBD9]/70 border border-[#E2D8C8] rounded-2xl p-5 sm:p-6 mb-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.2em] text-[#8B6D38] font-semibold">
                        Interactive Tool
                      </span>
                      <h3 className="font-serif text-2xl font-medium text-[#1F1A14]">
                        Estimate Your Delivery Timeline
                      </h3>
                    </div>
                    <span className="text-xs text-[#5E5248]">
                      100% insured from atelier to doorstep
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                    <div>
                      <label className="block text-xs font-medium mb-1.5">
                        Jewellery Type
                      </label>
                      <select
                        value={shipType}
                        onChange={(e) =>
                          setShipType(
                            e.target.value as "ready" | "custom" | "bridal"
                          )
                        }
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2D8C8] rounded-xl focus:outline-none focus:border-[#9E7638]"
                      >
                        <option value="ready">
                          Ready-to-Ship Imitation Jewellery
                        </option>
                        <option value="custom">
                          Made-to-Order / Resized Piece
                        </option>
                        <option value="bridal">
                          Bridal &amp; Custom Set Commission
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5">
                        Delivery Destination
                      </label>
                      <select
                        value={shipRegion}
                        onChange={(e) =>
                          setShipRegion(
                            e.target.value as "metro" | "nonmetro" | "intl"
                          )
                        }
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2D8C8] rounded-xl focus:outline-none focus:border-[#9E7638]"
                      >
                        <option value="metro">India — Metro Cities</option>
                        <option value="nonmetro">
                          India — Tier 2 / Tier 3 Cities
                        </option>
                        <option value="intl">International Express</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-white border border-[#E2D8C8] rounded-xl p-3.5">
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#6E6356]">
                        Crafting &amp; Dispatch
                      </p>
                      <p className="text-sm font-semibold text-[#1F1A14] mt-1">
                        {dispatchMap[shipType].label}
                      </p>
                      <p className="text-[11px] text-[#6E6356] mt-0.5">
                        {dispatchMap[shipType].note}
                      </p>
                    </div>
                    <div className="bg-white border border-[#E2D8C8] rounded-xl p-3.5">
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#6E6356]">
                        Insured Transit
                      </p>
                      <p className="text-sm font-semibold text-[#1F1A14] mt-1">
                        {transitMap[shipRegion].label}
                      </p>
                      <p className="text-[11px] text-[#6E6356] mt-0.5">
                        {transitMap[shipRegion].fee}
                      </p>
                    </div>
                    <div className="bg-white border border-[#E2D8C8] rounded-xl p-3.5">
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#6E6356]">
                        Handover Protocol
                      </p>
                      <p className="text-sm font-semibold text-[#7D5B26] mt-1">
                        Verified Delivery
                      </p>
                      <p className="text-[11px] text-[#6E6356] mt-0.5">
                        {transitMap[shipRegion].kyc}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Sidebar TOC + Policy Document */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24 space-y-5">
                  <div className="bg-white border border-[#E2D8C8] rounded-2xl p-4 shadow-xs">
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[#6E6356] font-semibold mb-2">
                      Search This Policy
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#6E6356] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="e.g., GST, 15-day, insured..."
                        className="w-full pl-9 pr-8 py-2 text-xs bg-[#FAF7F0] border border-[#E2D8C8] rounded-lg focus:outline-none focus:border-[#9E7638] focus:bg-white"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          aria-label="Clear search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E6356] hover:text-[#1F1A14] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="bg-white border border-[#E2D8C8] rounded-2xl p-4 shadow-xs">
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#6E6356] font-semibold mb-2.5 px-1">
                      On This Page
                    </p>
                    <div className="space-y-0.5">
                      {currentPolicy.sections.map((sec) => (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => {
                            document
                              .getElementById(sec.id)
                              ?.scrollIntoView({ behavior: "smooth" });
                          }}
                          className="w-full text-left px-3 py-2 text-xs rounded-r-lg border-l-2 border-transparent text-[#5E5248] hover:text-[#1F1A14] hover:border-[#A67C37] hover:bg-[#F6F0E4] transition-colors cursor-pointer"
                        >
                          {sec.title}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-[#F2EBD9]/80 border border-[#E2D8C8] rounded-2xl p-4">
                    <p className="text-xs font-semibold text-[#1F1A14]">
                      Need clarification on a clause?
                    </p>
                    <p className="text-[11px] text-[#5E5248] mt-1 leading-relaxed">
                      Our client concierge is happy to walk you through care,
                      custom orders, or insured returns.
                    </p>
                    <button
                      type="button"
                      onClick={() => switchTab("contact")}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#7D5B26] hover:text-[#1F1A14] cursor-pointer"
                    >
                      <span>Contact DEVI Concierge</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </aside>

                <div className="lg:col-span-8 xl:col-span-9 bg-white border border-[#E2D8C8] rounded-2xl p-6 sm:p-10 shadow-xs">
                  {filteredSections.length === 0 ? (
                    <div className="text-center py-12">
                      <p className="font-serif text-2xl text-[#1F1A14]">
                        No clauses match &ldquo;{searchQuery}&rdquo;
                      </p>
                      <p className="text-sm text-[#5E5248] mt-1">
                        Try a broader keyword or clear the filter to view the full
                        policy.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#251B14] rounded-lg hover:bg-[#7D5B26] cursor-pointer"
                      >
                        Clear Filter
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2D8C8]/70 space-y-8">
                      {filteredSections.map((sec) => (
                        <article
                          key={sec.id}
                          id={sec.id}
                          className="scroll-mt-28 pt-8 first:pt-0"
                        >
                          <h3 className="font-serif text-2xl font-semibold text-[#1F1A14] mb-3">
                            <HighlightedText
                              text={sec.title}
                              query={searchQuery}
                            />
                          </h3>
                          {sec.paragraphs.map((p, pIdx) => (
                            <p
                              key={pIdx}
                              className="text-sm sm:text-[15px] text-[#44403C] leading-relaxed mb-3"
                            >
                              <HighlightedText text={p} query={searchQuery} />
                            </p>
                          ))}
                          {sec.bullets && sec.bullets.length > 0 && (
                            <ul className="space-y-2 my-3">
                              {sec.bullets.map((b, bIdx) => (
                                <li
                                  key={bIdx}
                                  className="relative pl-5 text-sm sm:text-[15px] text-[#44403C] leading-relaxed"
                                >
                                  <span className="absolute left-0 top-2.5 w-1.5 h-1.5 rounded-full bg-[#A67C37]" />
                                  {b.label && (
                                    <strong className="text-[#1F1A14] mr-1">
                                      <HighlightedText
                                        text={b.label}
                                        query={searchQuery}
                                      />
                                    </strong>
                                  )}
                                  <HighlightedText
                                    text={b.text}
                                    query={searchQuery}
                                  />
                                </li>
                              ))}
                            </ul>
                          )}
                          {sec.table && (
                            <div className="overflow-x-auto my-4 border border-[#E2D8C8] rounded-xl">
                              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                                <thead>
                                  <tr className="bg-[#F2EBD9]/80 text-[#1F1A14] border-b border-[#E2D8C8]">
                                    {sec.table.headers.map((hd) => (
                                      <th key={hd} className="py-3 px-4 font-semibold">
                                        {hd}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#E2D8C8]/70 bg-white text-[#5E5248]">
                                  {sec.table.rows.map((row, rIdx) => (
                                    <tr key={rIdx}>
                                      {row.map((cell, cIdx) => (
                                        <td
                                          key={cIdx}
                                          className={`py-3 px-4 ${
                                            cIdx === 0
                                              ? "font-medium text-[#1F1A14]"
                                              : ""
                                          }`}
                                        >
                                          {cell}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )
        )}
      </main>

      <StorefrontFooter />
      <BespokeModal open={bespokeOpen} onClose={() => setBespokeOpen(false)} />

      {/* Brand Details Customizer Modal */}
      {brandModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#251B14]/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setBrandModalOpen(false)}
        >
          <div
            className="bg-[#FAF7F0] border border-[#E2D8C8] rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2D8C8] bg-white sticky top-0">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#1F1A14]">
                  Customize DEVI Brand Details
                </h2>
                <p className="text-xs text-[#5E5248] mt-0.5">
                  Updates legal details across all 5 policy sections.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBrandModalOpen(false)}
                className="p-2 rounded-lg text-[#5E5248] hover:text-[#1F1A14] hover:bg-[#F0EADC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setBrand(brandDraft);
                try {
                  window.localStorage.setItem(
                    "devi_brand_config_v1",
                    JSON.stringify(brandDraft)
                  );
                } catch {
                  // Ignore storage errors
                }
                setBrandModalOpen(false);
                showToast("Updated DEVI legal details across all 5 pages.");
              }}
              className="p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium mb-1">
                    Legal Entity Name
                  </label>
                  <input
                    value={brandDraft.legalEntity}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, legalEntity: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#E2D8C8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Website Domain
                  </label>
                  <input
                    value={brandDraft.website}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, website: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#E2D8C8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Client Care Email
                  </label>
                  <input
                    value={brandDraft.email}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, email: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#E2D8C8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Concierge Phone
                  </label>
                  <input
                    value={brandDraft.phone}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, phone: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#E2D8C8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">GSTIN</label>
                  <input
                    value={brandDraft.gstin}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, gstin: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#E2D8C8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    City &amp; State (Jurisdiction)
                  </label>
                  <input
                    value={brandDraft.cityState}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, cityState: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#E2D8C8] rounded-lg"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="block font-medium mb-1">
                  Registered Office &amp; Atelier Address
                </label>
                <input
                  value={brandDraft.address}
                  onChange={(e) =>
                    setBrandDraft({ ...brandDraft, address: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-white border border-[#E2D8C8] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium mb-1">
                    Grievance Officer Name
                  </label>
                  <input
                    value={brandDraft.grievanceName}
                    onChange={(e) =>
                      setBrandDraft({
                        ...brandDraft,
                        grievanceName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#E2D8C8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Grievance Email
                  </label>
                  <input
                    value={brandDraft.grievanceEmail}
                    onChange={(e) =>
                      setBrandDraft({
                        ...brandDraft,
                        grievanceEmail: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#E2D8C8] rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#E2D8C8]">
                <button
                  type="button"
                  onClick={() => {
                    setBrand(DEFAULT_BRAND);
                    setBrandDraft(DEFAULT_BRAND);
                    try {
                      window.localStorage.removeItem("devi_brand_config_v1");
                    } catch {
                      // Ignore
                    }
                    setBrandModalOpen(false);
                    showToast("Brand details reset to DEVI defaults.");
                  }}
                  className="text-xs text-[#5E5248] hover:text-[#1F1A14] underline underline-offset-4 cursor-pointer"
                >
                  Reset to Defaults
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBrandModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium bg-white border border-[#E2D8C8] rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold text-white bg-[#251B14] rounded-lg hover:bg-[#7D5B26] cursor-pointer"
                  >
                    Apply Across All Pages
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#251B14] text-white text-xs px-4 py-3 rounded-xl shadow-lg border border-[#C5A059]/40 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-[#D3B26E] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function LegalPolicyCentrePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF7F0] text-sm text-[#6E6356]">
          Loading DEVI Legal &amp; Policy Centre...
        </div>
      }
    >
      <LegalCentreContent />
    </Suspense>
  );
}
