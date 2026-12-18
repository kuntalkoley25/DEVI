"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Minus,
  Plus,
  Check,
  ShieldCheck,
  Truck,
  Lock,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Download,
} from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { RazorpaySandboxModal } from "@/components/RazorpayModal";
import { apiFetch, API_BASE, formatINR, getStoredToken } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

interface CartItemRow {
  id: string;
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  sku: string;
  size: string;
  purity: string;
  metalType: string;
  stockQty: number;
  quantity: number;
  imageUrl: string;
  unitSubtotal: number;
  lineSubtotal: number;
}

interface CartResponse {
  items: CartItemRow[];
  summary: {
    itemCount: number;
    totalWeightGrams?: number;
    subtotal: number;
    shippingAmount: number;
    gstAmount: number;
    giftWrapAmount: number;
    discountAmount: number;
    appliedPromo: string | null;
    promoError: string | null;
    totalAmount: number;
    requiresPan: boolean;
  };
}

export default function BagCheckoutPage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [giftWrap, setGiftWrap] = useState(true);
  const [promoInput, setPromoInput] = useState("FESTIVE2026");
  const [activePromo, setActivePromo] = useState("FESTIVE2026");

  // Step 2: Delivery & PAN
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [newAddressMode, setNewAddressMode] = useState(false);
  const [addrForm, setAddrForm] = useState({
    fullName: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
  });
  const [pinStatus, setPinStatus] = useState<string>("");
  const [missingLandmarkInput, setMissingLandmarkInput] = useState("");
  const [panInput, setPanInput] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"PREPAID" | "COD">("PREPAID");
  const [shippingQuote, setShippingQuote] = useState<{
    serviceable: boolean;
    codAvailable: boolean;
    courierName: string;
    estimatedDays: number;
    estimatedDeliveryDate: string;
    freightCharge: number;
    shippingCharge: number;
    codFee: number;
    freeShippingApplied: boolean;
    freeShippingThreshold: number;
  } | null>(null);
  const [calculatingRates, setCalculatingRates] = useState(false);

  // Step 3: Payment Modal
  const [rzpOpen, setRzpOpen] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<{
    orderId: string;
    orderNumber: string;
    razorpayOrderId?: string;
    amount: number;
    paymentMethod?: string;
  } | null>(null);

  const loadCart = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        giftWrap: String(giftWrap),
        ...(activePromo ? { promo: activePromo } : {}),
      });
      const data = await apiFetch<CartResponse>(`/cart?${qs.toString()}`);
      setCart(data);
    } finally {
      setLoading(false);
    }
  }, [user, giftWrap, activePromo]);

  useEffect(() => {
    if (!authLoading) {
      loadCart();
    }
  }, [authLoading, loadCart]);

  useEffect(() => {
    if (user?.addresses?.length && !selectedAddressId) {
      const def = user.addresses.find((a) => a.isDefault) || user.addresses[0];
      setSelectedAddressId(def.id);
    }
  }, [user, selectedAddressId]);

  const updateQty = async (itemId: string, nextQty: number) => {
    const qs = new URLSearchParams({
      giftWrap: String(giftWrap),
      ...(activePromo ? { promo: activePromo } : {}),
    });
    const updated = await apiFetch<CartResponse>(
      `/cart/items/${itemId}?${qs.toString()}`,
      {
        method: "PATCH",
        body: JSON.stringify({ quantity: nextQty }),
      }
    );
    setCart(updated);
    await refreshUser();
  };

  const moveToWishlist = async (item: CartItemRow) => {
    await apiFetch("/wishlist", {
      method: "POST",
      body: JSON.stringify({ productId: item.productId }),
    });
    await updateQty(item.id, 0);
  };

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    setActivePromo(promoInput.trim().toUpperCase());
  };

  const activeCheckoutPincode = (() => {
    const hasSavedAddresses = Boolean(user?.addresses && user.addresses.length > 0);
    const usingNewAddressForm = newAddressMode || !hasSavedAddresses;
    if (usingNewAddressForm) return addrForm.pincode.trim();
    const sel = user?.addresses.find((a) => a.id === selectedAddressId) || user?.addresses[0];
    return (sel?.pincode || "").trim();
  })();

  const recalculateShippingRates = useCallback(
    async (pincode: string, method: "PREPAID" | "COD", subtotal: number, weightGrams: number) => {
      if (!/^[1-9][0-9]{5}$/.test(pincode)) {
        setShippingQuote(null);
        return;
      }
      setCalculatingRates(true);
      try {
        const res = await apiFetch<{
          serviceable: boolean;
          codAvailable: boolean;
          courierName: string;
          estimatedDays: number;
          estimatedDeliveryDate: string;
          freightCharge: number;
          shippingCharge: number;
          codFee: number;
          freeShippingApplied: boolean;
          freeShippingThreshold: number;
        }>("/shipping/calculate-rates", {
          method: "POST",
          body: JSON.stringify({
            pincode,
            weightGrams: Math.max(150, weightGrams || 150),
            subtotal,
            paymentMethod: method,
          }),
        });
        setShippingQuote(res);
        if (method === "COD" && res.serviceable && !res.codAvailable) {
          setPaymentMethod("PREPAID");
          setPinStatus(
            `PIN ${pincode} is Prepaid-Only (Cash on Delivery unavailable) · Est. delivery ${res.estimatedDeliveryDate}`
          );
        } else if (res.serviceable) {
          setPinStatus(
            `Serviceable (${pincode}) • Est. delivery ${res.estimatedDeliveryDate} via ${res.courierName}${res.codAvailable ? " • COD Available" : " • Prepaid Only"}`
          );
        } else {
          setPinStatus(`Delivery unavailable to PIN ${pincode}.`);
        }
      } catch (err) {
        setPinStatus(err instanceof Error ? err.message : "Could not calculate courier rates.");
      } finally {
        setCalculatingRates(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!cart || cart.items.length === 0) return;
    if (/^[1-9][0-9]{5}$/.test(activeCheckoutPincode)) {
      void recalculateShippingRates(
        activeCheckoutPincode,
        paymentMethod,
        cart.summary.subtotal,
        cart.summary.totalWeightGrams || 150
      );
    } else {
      setShippingQuote(null);
    }
  }, [
    activeCheckoutPincode,
    paymentMethod,
    cart?.summary.subtotal,
    cart?.summary.totalWeightGrams,
    cart,
    recalculateShippingRates,
  ]);

  const handleCheckPincode = async (pin: string) => {
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      setPinStatus("Enter a valid 6-digit PIN code.");
      return;
    }
    if (cart) {
      await recalculateShippingRates(
        pin,
        paymentMethod,
        cart.summary.subtotal,
        cart.summary.totalWeightGrams || 150
      );
    }
  };

  const handleInitiateCheckout = async () => {
    setCheckoutError("");
    try {
      if (cart?.summary.requiresPan && !user?.panVerified) {
        if (!/^[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}$/.test(panInput.trim())) {
          setCheckoutError(
            "Mandatory PAN verification required for orders of ₹2,00,000 or above."
          );
          return;
        }
        await apiFetch("/users/me/kyc", {
          method: "PATCH",
          body: JSON.stringify({ panNumber: panInput.trim() }),
        });
        await refreshUser();
      }

      const hasSavedAddresses = Boolean(user?.addresses && user.addresses.length > 0);
      const usingNewAddressForm = newAddressMode || !hasSavedAddresses;
      let addressId = selectedAddressId;

      if (usingNewAddressForm) {
        if (addrForm.fullName.trim().length < 2) {
          setCheckoutError("Please enter the recipient's full name.");
          return;
        }
        if (addrForm.phone.trim().length < 10) {
          setCheckoutError("Please enter a valid 10-digit mobile number.");
          return;
        }
        if (addrForm.line1.trim().length < 4) {
          setCheckoutError("Please enter your house / street address.");
          return;
        }
        if (addrForm.line2.trim().length < 2) {
          setCheckoutError("Please enter your nearest landmark.");
          return;
        }
        if (addrForm.city.trim().length < 2 || addrForm.state.trim().length < 2) {
          setCheckoutError("Please enter your city and state.");
          return;
        }
        if (!/^[1-9][0-9]{5}$/.test(addrForm.pincode.trim())) {
          setCheckoutError("Please enter a valid 6-digit PIN code.");
          return;
        }

        const saved = await apiFetch<{
          address: { id: string };
        }>("/users/me/addresses", {
          method: "PUT",
          body: JSON.stringify({
            fullName: addrForm.fullName.trim(),
            phone: addrForm.phone.trim(),
            line1: addrForm.line1.trim(),
            line2: addrForm.line2.trim(),
            city: addrForm.city.trim(),
            state: addrForm.state.trim(),
            pincode: addrForm.pincode.trim(),
            isDefault: true,
          }),
        });
        addressId = saved.address.id;
        setSelectedAddressId(addressId);
        setNewAddressMode(false);
        await refreshUser();
      } else {
        const selectedAddr = user?.addresses.find((a) => a.id === addressId);
        if (!selectedAddr) {
          setCheckoutError("Please select or add a delivery address with your nearest landmark.");
          return;
        }
        if (!selectedAddr.line2 || selectedAddr.line2.trim().length < 2) {
          if (missingLandmarkInput.trim().length < 2) {
            setCheckoutError(
              "Please enter the nearest landmark for your selected delivery address."
            );
            return;
          }
          await apiFetch("/users/me/addresses", {
            method: "PUT",
            body: JSON.stringify({
              id: selectedAddr.id,
              fullName: selectedAddr.fullName,
              phone: selectedAddr.phone,
              line1: selectedAddr.line1,
              line2: missingLandmarkInput.trim(),
              city: selectedAddr.city,
              state: selectedAddr.state,
              pincode: selectedAddr.pincode,
              isDefault: selectedAddr.isDefault,
            }),
          });
          setMissingLandmarkInput("");
          await refreshUser();
        }
      }

      const initRes = await apiFetch<{
        orderId: string;
        orderNumber: string;
        razorpayOrderId?: string;
        codConfirmed?: boolean;
        paymentMethod?: string;
        amount: number;
      }>("/checkout/initiate", {
        method: "POST",
        body: JSON.stringify({
          addressId,
          promoCode: cart?.summary.appliedPromo || undefined,
          giftWrap,
          paymentMethod,
        }),
      });

      setPendingOrder(initRes);
      if (initRes.codConfirmed || initRes.paymentMethod === "COD") {
        setRzpOpen(false);
        setStep(4);
        await refreshUser();
      } else {
        setStep(3);
        setRzpOpen(true);
      }
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : "Could not initiate checkout."
      );
    }
  };

  const handleRazorpaySuccess = async (paymentId: string) => {
    if (!pendingOrder) return;
    await apiFetch("/checkout/verify", {
      method: "POST",
      body: JSON.stringify({
        orderId: pendingOrder.orderId,
        razorpayOrderId: pendingOrder.razorpayOrderId,
        razorpayPaymentId: paymentId,
        sandboxConfirm: true,
      }),
    });
    setRzpOpen(false);
    setStep(4);
    await refreshUser();
  };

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

  if (!authLoading && !user) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
        <StorefrontHeader />
        <main className="flex-1 max-w-lg mx-auto px-6 py-20 text-center space-y-4">
          <h1 className="font-serif text-3xl">Your Shopping Bag</h1>
          <p className="text-sm text-[#6E6356]">
            Sign in with your mobile OTP to access your omnichannel synced bag across Web &amp; Android.
          </p>
          <button
            type="button"
            onClick={() => router.push("/login?next=/bag")}
            className="devi-gold-btn px-7 py-3 rounded-lg text-sm font-semibold cursor-pointer"
          >
            Sign In to View Bag →
          </button>
        </main>
        <StorefrontFooter />
      </div>
    );
  }

  const steps = [
    { num: "01", label: "Shopping Bag", active: step === 1 },
    { num: "02", label: "Delivery Details", active: step === 2 },
    { num: "03", label: "Payment", active: step === 3 },
    { num: "04", label: "Order Confirmed", active: step === 4 },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-8">
        {/* 4-Step Progress Bar matching Screenshot 4 */}
        <div className="max-w-3xl mx-auto mb-8 sm:mb-10">
          <div className="flex items-center justify-between gap-1.5 sm:gap-2">
            {steps.map((s, idx) => (
              <React.Fragment key={s.num}>
                <div className="flex flex-col items-center text-center min-w-0">
                  <span
                    className={`font-serif text-lg sm:text-2xl ${
                      s.active
                        ? "text-[#9A7B3E] font-semibold"
                        : Number(s.num) < step
                          ? "text-[#8B6D38]"
                          : "text-[#A79E90]"
                    }`}
                  >
                    {s.num}
                  </span>
                  <span
                    className={`text-[10.5px] sm:text-xs mt-0.5 leading-tight ${
                      s.active
                        ? "font-semibold text-[#1F1A14]"
                        : "text-[#7C7163]"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
                {idx < steps.length - 1 && (
                  <div className="flex-1 h-[1px] bg-[#D8CCB4] mb-4 min-w-[12px]" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-80 rounded-2xl bg-[#EFE8DA] animate-pulse" />
        ) : step === 4 && pendingOrder ? (
          /* Step 04: Order Confirmed */
          <div className="max-w-xl mx-auto devi-card p-8 text-center space-y-5">
            <CheckCircle2 className="w-14 h-14 text-[#8B6D38] mx-auto" />
            <div>
              <p className="text-xs font-bold tracking-[0.16em] text-[#8B6D38] uppercase">
                ✦ ORDER CONFIRMED ✦
              </p>
              <h1 className="font-serif text-3xl font-medium mt-1">
                Thank You, {user?.name}
              </h1>
              <p className="text-sm text-[#6E6356] mt-1">
                Order <strong>{pendingOrder.orderNumber}</strong> is confirmed and queued for quality check &amp; dispatch from our Mumbai Atelier.
              </p>
            </div>
            <div className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-xl p-4 text-sm flex justify-between">
              <span className="text-[#6E6356]">
                {pendingOrder.paymentMethod === "COD"
                  ? "Total Payable on Delivery (Incl. 3% GST)"
                  : "Amount Paid (Incl. 3% GST)"}
              </span>
              <span className="font-bold">{formatINR(pendingOrder.amount)}</span>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  downloadInvoice(pendingOrder.orderId, pendingOrder.orderNumber)
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#D4C3A3] text-sm font-medium hover:bg-[#FAF6EC] cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download GST Invoice
              </button>
              <Link
                href={`/track-order?query=${encodeURIComponent(pendingOrder.orderNumber)}`}
                className="devi-gold-btn inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold"
              >
                <span>Track Live Shipment</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : !cart || cart.items.length === 0 ? (
          <div className="devi-card p-12 text-center space-y-4">
            <h1 className="font-serif text-3xl">Your Shopping Bag is Empty</h1>
            <p className="text-sm text-[#6E6356]">
              Explore our gold-plated Kundan, Faux Polki, and American Diamond (CZ) imitation collections crafted in Jaipur &amp; Mumbai.
            </p>
            <Link
              href="/shop"
              className="devi-gold-btn inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold"
            >
              <span>Explore the Collection</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Bag Items OR Delivery Details */}
            <div className="lg:col-span-8 space-y-5">
              {step === 1 ? (
                <>
                  <h1 className="font-serif text-2xl font-medium flex items-center gap-2.5 tracking-wide">
                    <Sparkles className="w-4 h-4 text-[#C5A059]" />
                    <span>
                      YOUR SHOPPING BAG ({cart.summary.itemCount} CREATION
                      {cart.summary.itemCount > 1 ? "S" : ""})
                    </span>
                  </h1>

                  <div className="divide-y divide-[#E6DEC8] border-t border-b border-[#E6DEC8]">
                    {cart.items.map((item) => (
                      <div
                        key={item.id}
                        className="py-5 sm:py-6 flex flex-row gap-3.5 sm:gap-5 items-start"
                      >
                        <Link
                          href={`/products/${item.slug}`}
                          className="w-20 h-20 sm:w-28 sm:h-28 rounded-xl bg-[#F5F0E6] border border-[#E6DEC8] overflow-hidden shrink-0"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </Link>
                        <div className="flex-1 min-w-0 space-y-1 sm:space-y-1.5">
                          <Link
                            href={`/products/${item.slug}`}
                            className="text-[16px] font-semibold text-[#1F1A14] hover:text-[#8B6D38]"
                          >
                            {item.name}
                          </Link>
                          <p className="text-xs text-[#6E6356]">
                            {item.purity} • Size {item.size} • SKU: {item.sku}
                          </p>
                          <p className="text-lg font-bold text-[#1F1A14] pt-1">
                            {formatINR(item.lineSubtotal)}
                          </p>

                          <div className="pt-2 flex flex-wrap items-center gap-4">
                            <div className="inline-flex items-center border border-[#DED4BE] bg-white rounded-md h-8">
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, item.quantity - 1)}
                                className="px-2.5 h-full text-[#4B4237] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-3 text-xs font-semibold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, item.quantity + 1)}
                                className="px-2.5 h-full text-[#4B4237] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => updateQty(item.id, 0)}
                              className="text-xs text-[#5B5044] hover:text-red-700 cursor-pointer"
                            >
                              Remove
                            </button>
                            <span className="text-[#D8CCB4]">|</span>
                            <button
                              type="button"
                              onClick={() => moveToWishlist(item)}
                              className="text-xs text-[#5B5044] hover:text-[#8B6D38] cursor-pointer"
                            >
                              Save to Wishlist
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Gift Wrapping Box matching Screenshot 4 */}
                  <label className="flex items-center gap-3 devi-soft-card px-4 py-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={giftWrap}
                      onChange={(e) => setGiftWrap(e.target.checked)}
                      className="w-4 h-4 accent-[#B59149] rounded"
                    />
                    <span className="text-xs sm:text-[13px] text-[#2A231B]">
                      Add signature luxury velvet box &amp; handwritten gift note (+₹150)
                    </span>
                  </label>
                </>
              ) : (
                /* Step 02: Delivery Details & Statutory PAN Check */
                <div className="devi-card p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-2xl font-medium">
                      Delivery Details &amp; Verification
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-xs text-[#8B6D38] underline cursor-pointer"
                    >
                      Edit Bag
                    </button>
                  </div>

                  {checkoutError && (
                    <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-3 rounded-lg">
                      {checkoutError}
                    </div>
                  )}

                  {user?.addresses && user.addresses.length > 0 && !newAddressMode && (
                    <div className="space-y-3">
                      {user.addresses.map((addr) => (
                        <label
                          key={addr.id}
                          className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${
                            selectedAddressId === addr.id
                              ? "border-[#C5A059] bg-[#FAF6EC]"
                              : "border-[#E6DEC8] bg-white"
                          }`}
                        >
                          <input
                            type="radio"
                            name="deliveryAddr"
                            checked={selectedAddressId === addr.id}
                            onChange={() => {
                              setSelectedAddressId(addr.id);
                              setMissingLandmarkInput("");
                              handleCheckPincode(addr.pincode);
                            }}
                            className="mt-1 accent-[#B59149]"
                          />
                          <div className="text-xs space-y-0.5">
                            <p className="font-semibold text-sm text-[#1F1A14]">
                              {addr.fullName} ({addr.phone})
                            </p>
                            <p className="text-[#4B4237]">{addr.line1}</p>
                            {addr.line2 && addr.line2.trim().length >= 2 ? (
                              <p className="text-[#4B4237]">
                                <span className="font-medium text-[#1F1A14]">Nearest Landmark:</span>{" "}
                                {addr.line2}
                              </p>
                            ) : (
                              <p className="text-amber-800 font-medium">
                                Nearest landmark missing — required to place order
                              </p>
                            )}
                            <p className="text-[#4B4237]">
                              {addr.city}, {addr.state} — {addr.pincode}
                            </p>
                          </div>
                        </label>
                      ))}

                      {(() => {
                        const sel = user.addresses.find((a) => a.id === selectedAddressId);
                        if (!sel || (sel.line2 && sel.line2.trim().length >= 2)) return null;
                        return (
                          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
                            <p className="text-xs font-semibold text-amber-900">
                              Nearest Landmark Required
                            </p>
                            <input
                              required
                              placeholder="Enter nearest landmark (e.g. Near City Mall, Opp. Metro Gate) *"
                              value={missingLandmarkInput}
                              onChange={(e) => setMissingLandmarkInput(e.target.value)}
                              className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs"
                            />
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {user?.addresses && user.addresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setNewAddressMode((v) => !v)}
                      className="text-xs font-semibold text-[#8B6D38] underline cursor-pointer"
                    >
                      {newAddressMode ? "Use Saved Address" : "+ Add a New Delivery Address"}
                    </button>
                  )}

                  {(newAddressMode || !user?.addresses?.length) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <input
                        required
                        placeholder="Full Name *"
                        value={addrForm.fullName}
                        onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                      />
                      <input
                        required
                        placeholder="Phone (10 digits) *"
                        value={addrForm.phone}
                        onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                      />
                      <input
                        required
                        placeholder="House / Flat / Street Address *"
                        value={addrForm.line1}
                        onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
                        className="sm:col-span-2 bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                      />
                      <input
                        required
                        placeholder="Nearest Landmark (e.g. Near City Mall, Opp. Metro Gate) *"
                        value={addrForm.line2}
                        onChange={(e) => setAddrForm({ ...addrForm, line2: e.target.value })}
                        className="sm:col-span-2 bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                      />
                      <input
                        required
                        placeholder="City *"
                        value={addrForm.city}
                        onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                      />
                      <input
                        required
                        placeholder="State *"
                        value={addrForm.state}
                        onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                      />
                      <input
                        required
                        placeholder="6-digit PIN Code *"
                        maxLength={6}
                        value={addrForm.pincode}
                        onChange={(e) => {
                          setAddrForm({ ...addrForm, pincode: e.target.value });
                          if (e.target.value.length === 6) {
                            handleCheckPincode(e.target.value);
                          }
                        }}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                      />
                    </div>
                  )}

                  {pinStatus && (
                    <p className="text-xs text-[#216B42] bg-[#E6F3EA] px-3 py-2 rounded-lg">
                      {pinStatus}
                    </p>
                  )}

                  {/* Payment Method Selection: UPI/Prepaid vs Cash on Delivery */}
                  <div className="border-t border-[#EDE6D6] pt-4 space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#8B6D38]">
                      Payment Method
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("PREPAID")}
                        className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                          paymentMethod === "PREPAID"
                            ? "border-[#C5A059] bg-[#FAF6EC]"
                            : "border-[#E6DEC8] bg-white hover:bg-[#FAF7F0]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#1F1A14]">
                            UPI / Card / NetBanking
                          </span>
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[#E6F3EA] text-[#216B42]">
                            Instant
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6E6356] mt-1">
                          Zero COD surcharge · Priority dispatch
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={shippingQuote !== null && !shippingQuote.codAvailable}
                        onClick={() => setPaymentMethod("COD")}
                        className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          paymentMethod === "COD"
                            ? "border-[#C5A059] bg-[#FAF6EC]"
                            : "border-[#E6DEC8] bg-white hover:bg-[#FAF7F0]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#1F1A14]">
                            Cash on Delivery (COD)
                          </span>
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[#EFE4CE] text-[#7E6330]">
                            Pay on Arrival
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6E6356] mt-1">
                          {shippingQuote && !shippingQuote.codAvailable
                            ? "Unavailable for entered PIN code"
                            : "Pay via cash or UPI to courier at doorstep"}
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Statutory PAN KYC Check for Orders >= ₹2,00,000 */}
                  {cart.summary.requiresPan && (
                    <div className="bg-[#FAF6EC] border border-[#E2D3B1] rounded-xl p-4 space-y-2">
                      <p className="text-xs font-semibold text-[#8B6D38]">
                        Statutory PAN Verification (Orders ≥ ₹2,00,000)
                      </p>
                      {user?.panVerified ? (
                        <p className="text-xs text-[#216B42]">
                          ✓ PAN Verified &amp; AES-256 Encrypted on file (ending in {user.panLast4})
                        </p>
                      ) : (
                        <input
                          type="text"
                          maxLength={10}
                          value={panInput}
                          onChange={(e) => setPanInput(e.target.value.toUpperCase())}
                          placeholder="Enter 10-character PAN (e.g. ABCDE1234F)"
                          className="w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2 text-xs uppercase"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Column: Order Summary Card matching Screenshot 4 */}
            <aside className="lg:col-span-4 devi-soft-card p-6 space-y-4">
              <p className="text-[12px] font-bold tracking-[0.16em] text-[#8B6D38] uppercase">
                ORDER SUMMARY
              </p>

              <div className="space-y-2.5 text-[13px] text-[#3A3127]">
                <div className="flex justify-between">
                  <span>Subtotal ({cart.summary.itemCount} items)</span>
                  <span className="font-medium">{formatINR(cart.summary.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>
                    Courier Shipping{" "}
                    {shippingQuote?.courierName ? `(${shippingQuote.courierName})` : ""}
                  </span>
                  <span className="font-medium">
                    {calculatingRates
                      ? "Calculating..."
                      : !shippingQuote
                        ? "Enter PIN"
                        : shippingQuote.shippingCharge === 0
                          ? "FREE"
                          : formatINR(shippingQuote.shippingCharge)}
                  </span>
                </div>
                {paymentMethod === "COD" && (shippingQuote?.codFee || 0) > 0 && (
                  <div className="flex justify-between text-[#8B6D38]">
                    <span>COD Handling Fee</span>
                    <span className="font-medium">
                      {formatINR(shippingQuote?.codFee || 0)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Estimated GST (3%)</span>
                  <span className="font-medium">{formatINR(cart.summary.gstAmount)}</span>
                </div>
                {cart.summary.giftWrapAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Gift Wrapping</span>
                    <span className="font-medium">{formatINR(cart.summary.giftWrapAmount)}</span>
                  </div>
                )}
                {cart.summary.appliedPromo && (
                  <div className="flex justify-between items-start text-[#7E6330]">
                    <div>
                      <p>Promo Code</p>
                      <p className="text-[11px] uppercase tracking-wider text-[#9A7B3E]">
                        PROMO: {cart.summary.appliedPromo}
                      </p>
                    </div>
                    <span className="font-medium">
                      (-{formatINR(cart.summary.discountAmount)})
                    </span>
                  </div>
                )}
              </div>

              {shippingQuote && shippingQuote.freeShippingApplied && (
                <p className="text-[11px] text-[#216B42] bg-[#E6F3EA] px-3 py-1.5 rounded-lg">
                  Free shipping unlocked (orders above{" "}
                  {formatINR(shippingQuote.freeShippingThreshold)})!
                </p>
              )}

              <div className="border-t border-[#DED4BE] pt-3 flex items-center justify-between">
                <span className="text-base font-bold text-[#1F1A14]">Grand Total</span>
                <span className="text-2xl font-bold text-[#1F1A14]">
                  {formatINR(
                    cart.summary.totalAmount +
                      (shippingQuote?.shippingCharge || 0) +
                      (paymentMethod === "COD" ? shippingQuote?.codFee || 0 : 0)
                  )}
                </span>
              </div>

              {/* Promo Code Input */}
              <form onSubmit={handleApplyPromo} className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Promo code (e.g. FESTIVE2026)"
                  className="flex-1 min-w-0 bg-white border border-[#DED4BE] rounded-lg px-3 py-2 text-xs uppercase focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-[#EBE2CF] border border-[#D4C3A3] text-xs font-semibold text-[#5B4721] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {cart.summary.appliedPromo === promoInput.trim().toUpperCase() ? (
                    <>
                      <span>Applied</span>
                      <Check className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <span>Apply</span>
                  )}
                </button>
              </form>
              {cart.summary.promoError && (
                <p className="text-[11px] text-amber-800">{cart.summary.promoError}</p>
              )}

              {step === 1 ? (
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="w-full devi-gold-btn py-3 rounded-lg text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Proceed to Secure Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleInitiateCheckout}
                  className="w-full devi-gold-btn py-3 rounded-lg text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Continue to Razorpay Payment</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <div className="pt-2 space-y-2 text-[11.5px] text-[#4B4237]">
                <p className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#8B6D38]" /> Anti-Tarnish &amp; Nickel-Free Guarantee
                </p>
                <p className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#8B6D38]" /> Fully Insured Doorstep Delivery
                </p>
                <p className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#8B6D38]" /> Secure Encrypted Checkout
                </p>
              </div>

              <div className="pt-2 border-t border-[#E6DEC8]">
                <p className="text-[11px] text-[#6E6356] mb-2">Accepted payments:</p>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                  {["VISA", "Mastercard", "UPI", "NetBanking"].map((b) => (
                    <span
                      key={b}
                      className="px-2 py-1 rounded bg-white border border-[#DED4BE] text-[#3A3127]"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      <StorefrontFooter />

      {pendingOrder && pendingOrder.razorpayOrderId && (
        <RazorpaySandboxModal
          open={rzpOpen}
          orderNumber={pendingOrder.orderNumber}
          razorpayOrderId={pendingOrder.razorpayOrderId}
          amount={pendingOrder.amount}
          onSuccess={handleRazorpaySuccess}
          onClose={() => setRzpOpen(false)}
        />
      )}
    </div>
  );
}
