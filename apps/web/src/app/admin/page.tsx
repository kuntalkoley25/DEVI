"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Home,
  ShoppingCart,
  Box,
  Users,
  BarChart2,
  Megaphone,
  Settings,
  Search,
  Bell,
  Download,
  ChevronDown,
  LogOut,
  CheckCircle2,
  Truck,
  Plus,
  Pencil,
  Trash2,
  X,
  Upload,
  AlertTriangle,
  CheckCheck,
  RefreshCw,
  Menu,
  Printer,
  FileText,
  History,
  Copy,
  RotateCcw,
  Calendar,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { DeviLogo } from "@/components/DeviLogo";
import {
  ProductEditorModal,
  EditableCategory,
  EditableProduct,
} from "@/components/admin/ProductEditorModal";
import { StorefrontEditorSection } from "@/components/admin/StorefrontEditorSection";
import { TopNav, TopNavTab } from "@/components/admin/TopNav";
import { KpiCard } from "@/components/admin/KpiCard";
import { TrendAreaChart } from "@/components/admin/TrendAreaChart";
import { WeeklyBarChart } from "@/components/admin/WeeklyBarChart";
import { ReportsDashboard } from "@/components/admin/ReportsDashboard";
import { AdminToastState, Toast } from "@/components/admin/Toast";
import { API_BASE, apiFetch, formatINR, getStoredToken } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";

interface OverviewData {
  kpis: {
    totalSalesMtd: number;
    growthPct: number;
    activeOrdersCount: number;
    pendingCount: number;
    processingCount: number;
    averageOrderValue: number;
    liveVisitors: number;
    inCheckoutVisitors: number;
    totalCustomers: number;
  };
  revenueTrend: Array<{ label: string; sales: number; festive: number }>;
  salesByCategory: Array<{ name: string; percentage: number; color: string }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    clientName: string;
    amount: number;
    status: string;
    statusLabel: string;
    awbCode: string | null;
  }>;
  alerts: {
    topSeller: { name: string; soldCount: number };
    lowStock: Array<{
      variantId: string;
      sku: string;
      name: string;
      stockQty: number;
    }>;
    bridalAppointmentsToday: number;
  };
  metalRates: Array<{
    id: number;
    metalType: string;
    purity: string;
    ratePerGram: number;
    effectiveFrom: string;
  }>;
}

interface AdminOrderAddress {
  fullName?: string;
  phone?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

interface AdminOrder {
  id: string;
  orderNumber: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  shippingAddress: string;
  downloadedAt?: string | null;
  parsedShippingAddress?: AdminOrderAddress;
  awbNumber?: string | null;
  shipmentId?: string | null;
  courierName?: string | null;
  shippingStatus?: string;
  labelUrl?: string | null;
  paymentMethod?: string;
  paymentStatus?: string;
  shippingCharge?: number;
  codFee?: number;
  estimatedDeliveryDate?: string | null;
  pickupScheduledAt?: string | null;
  deliveredAt?: string | null;
  lastSyncedAt?: string | null;
  user: { name: string; phone: string; email?: string | null };
  items: Array<{
    id: string;
    quantity: number;
    variant: {
      sku: string;
      size: string;
      product: { name: string };
    };
  }>;
  shipments: Array<{
    awbCode: string | null;
    courierName: string | null;
    status: string;
    statusDetail?: string | null;
    estimatedDelivery?: string | null;
  }>;
}

interface AdminReturnRequest {
  id: string;
  orderId: string;
  type: string;
  reason: string;
  status: string;
  reverseAwbNumber?: string | null;
  reverseShipmentId?: string | null;
  reverseLabelUrl?: string | null;
  reverseCourierName?: string | null;
  adminNotes?: string | null;
  createdAt: string;
  user: { id: string; name: string; phone: string; email?: string | null };
  order: {
    id: string;
    orderNumber: string;
    totalAmount: number;
    awbNumber?: string | null;
    shippingStatus: string;
    items: Array<{
      id: string;
      quantity: number;
      variant: { sku: string; size: string; product: { name: string } };
    }>;
  };
}

interface AdminReturnsMetrics {
  pendingReturns: number;
  totalReturns: number;
  rtoCount: number;
  totalShippedCount: number;
  rtoRatePercent: number;
}

interface AdminProduct extends EditableProduct {
  category: { id: string; name: string };
  variants: Array<{
    id: string;
    sku: string;
    size: string;
    grossWeightG: number;
    netWeightG: number;
    makingChargeType: "flat" | "percent";
    makingChargeValue: number;
    stoneCharge: number;
    stockQty: number;
    lowStockThreshold?: number;
    mediaUrls: string[];
    pricing: { subtotal: number };
  }>;
}

interface AdminCustomerAddress {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

interface AdminCustomer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: "customer" | "admin" | "suspended";
  tier: string;
  rewardPoints: number;
  memberSince: number;
  createdAt: string;
  panVerified: boolean;
  panLast4?: string | null;
  addresses: AdminCustomerAddress[];
  ordersCount: number;
  wishlistsCount: number;
  cartItemsCount: number;
  lifetimeSpend: number;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    totalAmount: number;
    status: string;
    createdAt: string;
  }>;
}

interface AdminCoupon {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  minOrderAmount: number;
  description: string;
  isActive: boolean;
}

type AdminSection =
  | "overview"
  | "orders"
  | "returns"
  | "catalog"
  | "customers"
  | "analytics"
  | "promotions"
  | "settings";

export default function AdminPortalPage() {
  const { user, loading: authLoading, logout, refreshUser } = useAuth();
  const { settings } = useStoreSettings();
  const router = useRouter();

  const [section, setSection] = useState<AdminSection>("overview");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [adminOrders, setAdminOrders] = useState<AdminOrder[]>([]);
  const [adminProducts, setAdminProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<EditableCategory[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [rateEdits, setRateEdits] = useState<Record<string, string>>({});
  const [rateSavedMsg, setRateSavedMsg] = useState("");
  const [newRate, setNewRate] = useState({ metalType: "", purity: "", ratePerGram: "" });
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<EditableProduct | null>(null);

  const [notifOpen, setNotifOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: "",
    tier: "",
    email: "",
    avatarUrl: "",
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileUploading, setProfileUploading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [newCategory, setNewCategory] = useState({
    name: "",
    slug: "",
    imageUrl: "/images/adora-choker-1.jpg",
    displayOrder: "0",
  });
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catEditForm, setCatEditForm] = useState({
    name: "",
    slug: "",
    imageUrl: "",
    displayOrder: "0",
  });
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [custEditForm, setCustEditForm] = useState({
    name: "",
    email: "",
    phone: "",
    tier: "Silver Patron",
    rewardPoints: "0",
    role: "customer" as "customer" | "admin" | "suspended",
    password: "",
  });
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"all" | "customer" | "admin" | "suspended">("all");
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: "",
    phone: "",
    email: "",
    password: "",
    role: "customer" as "customer" | "admin" | "suspended",
    tier: "Silver Patron",
    rewardPoints: "0",
  });
  const [userAddrForm, setUserAddrForm] = useState({
    fullName: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
  });
  const [userFeedback, setUserFeedback] = useState<{ error?: string; ok?: string }>({});

  const [orderViewTab, setOrderViewTab] = useState<"active" | "history">("active");
  const [orderDateFrom, setOrderDateFrom] = useState("");
  const [orderDateTo, setOrderDateTo] = useState("");
  const [orderExporting, setOrderExporting] = useState(false);
  const [orderExportFeedback, setOrderExportFeedback] = useState<{
    error?: string;
    ok?: string;
  }>({});

  // Courier Shipping & Returns States (Features 1, 4, 5, 6)
  const [returnsList, setReturnsList] = useState<AdminReturnRequest[]>([]);
  const [rtoOrders, setRtoOrders] = useState<AdminOrder[]>([]);
  const [returnsMetrics, setReturnsMetrics] = useState<AdminReturnsMetrics>({
    pendingReturns: 0,
    totalReturns: 0,
    rtoCount: 0,
    totalShippedCount: 0,
    rtoRatePercent: 0,
  });
  const [returnsSubTab, setReturnsSubTab] = useState<"requests" | "rto">("requests");
  const [shipModalOrder, setShipModalOrder] = useState<AdminOrder | null>(null);
  const [shipForm, setShipForm] = useState({
    weightGrams: "150",
    lengthCm: "10",
    breadthCm: "10",
    heightCm: "5",
  });
  const [shipBusy, setShipBusy] = useState(false);
  const [selectedPickupOrderIds, setSelectedPickupOrderIds] = useState<string[]>([]);
  const [pickupModalOpen, setPickupModalOpen] = useState(false);
  const [pickupDateInput, setPickupDateInput] = useState(() =>
    new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
  );
  const [pickupBusy, setPickupBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ type: "ok" | "error"; text: string } | null>(
    null
  );
  const [darkMode, setDarkMode] = useState(false);
  const [floatingToast, setFloatingToast] = useState<AdminToastState | null>(null);

  const showFloatingToast = useCallback(
    (
      text: string,
      options?: { type?: "ok" | "error"; undoLabel?: string; onUndo?: () => void }
    ) => {
      const id = Date.now();
      setFloatingToast({ id, text, ...options });
      setTimeout(() => {
        setFloatingToast((prev) => (prev?.id === id ? null : prev));
      }, 4200);
    },
    []
  );

  const showToast = useCallback(
    (text: string, type: "ok" | "error" = "ok") => {
      setToastMsg({ type, text });
      showFloatingToast(text, { type });
      setTimeout(() => setToastMsg(null), 3500);
    },
    [showFloatingToast]
  );

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem("devi_admin_dark_mode");
      if (savedTheme === "true") setDarkMode(true);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleToggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("devi_admin_dark_mode", String(next));
      } catch {
        // Ignore storage errors
      }
      showFloatingToast(`Switched to ${next ? "Dark" : "Light"} mode`, {
        onUndo: () => {
          setDarkMode(prev);
          try {
            window.localStorage.setItem("devi_admin_dark_mode", String(prev));
          } catch {
            // Ignore
          }
        },
      });
      return next;
    });
  }, [showFloatingToast]);

  const [newCoupon, setNewCoupon] = useState({
    code: "",
    discountType: "flat",
    discountValue: "300",
    minOrderAmount: "2000",
    description: "",
  });

  const loadAll = useCallback(async () => {
    if (!user || user.role !== "admin") return;
    const [ov, ords, prods, cats, custs, coups, rets] = await Promise.all([
      apiFetch<OverviewData>("/admin/overview"),
      apiFetch<{ orders: AdminOrder[] }>("/admin/orders"),
      apiFetch<{ products: AdminProduct[] }>("/admin/products"),
      apiFetch<{ categories: EditableCategory[] }>("/admin/categories"),
      apiFetch<{ customers: AdminCustomer[] }>("/admin/customers"),
      apiFetch<{ coupons: AdminCoupon[] }>("/admin/coupons"),
      apiFetch<{
        returns: AdminReturnRequest[];
        rtoOrders: AdminOrder[];
        metrics: AdminReturnsMetrics;
      }>("/admin/returns"),
    ]);
    setOverview(ov);
    setAdminOrders(ords.orders);
    setAdminProducts(prods.products);
    setCategories(cats.categories);
    setCustomers(custs.customers);
    setCoupons(coups.coupons);
    setReturnsList(rets.returns);
    setRtoOrders(rets.rtoOrders);
    setReturnsMetrics(rets.metrics);

    const map: Record<string, string> = {};
    ov.metalRates.forEach((r) => {
      map[`${r.metalType}:${r.purity}`] = String(r.ratePerGram);
    });
    setRateEdits(map);
  }, [user]);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("devi_admin_read_notifs");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setReadNotifIds(parsed);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [notifOpen]);

  const notifications = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      detail: string;
      section: AdminSection;
      kind: "order" | "stock";
      tag: string;
    }> = [];

    adminOrders
      .filter((o) =>
        ["pending", "confirmed", "paid", "processing"].includes(
          o.status.toLowerCase()
        )
      )
      .slice(0, 8)
      .forEach((o) => {
        items.push({
          id: `order-${o.id}-${o.status}`,
          title: `Order #${o.orderNumber} (${o.status})`,
          detail: `${o.user?.name || "Client"} · ${formatINR(o.totalAmount)}`,
          section: "orders",
          kind: "order",
          tag: new Date(o.createdAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
          }),
        });
      });

    (overview?.alerts.lowStock || []).forEach((ls) => {
      items.push({
        id: `stock-${ls.variantId}-${ls.stockQty}`,
        title: `Low Stock: ${ls.name}`,
        detail: `SKU ${ls.sku} · Only ${ls.stockQty} left`,
        section: "catalog",
        kind: "stock",
        tag: "Inventory",
      });
    });

    return items;
  }, [adminOrders, overview]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readNotifIds.includes(n.id)).length,
    [notifications, readNotifIds]
  );

  const persistReadNotifs = (ids: string[]) => {
    setReadNotifIds(ids);
    try {
      window.localStorage.setItem("devi_admin_read_notifs", JSON.stringify(ids));
    } catch {
      // Ignore storage errors
    }
  };

  const markNotifRead = (id: string) => {
    if (!readNotifIds.includes(id)) {
      persistReadNotifs([...readNotifIds, id]);
    }
  };

  const markAllNotifsRead = () => {
    const merged = Array.from(
      new Set([...readNotifIds, ...notifications.map((n) => n.id)])
    );
    persistReadNotifs(merged);
  };

  const openProfileModal = () => {
    setProfileForm({
      name: user?.name || "Vikram Mehta",
      tier: user?.tier || "Store Manager",
      email: user?.email || "",
      avatarUrl: user?.avatarUrl || "/images/avatar-vikram.jpg",
    });
    setProfileError("");
    setProfileModalOpen(true);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileUploading(true);
    setProfileError("");
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch<{ url: string }>("/admin/upload-image", {
        method: "POST",
        body: JSON.stringify({ filename: file.name, dataUrl }),
      });
      setProfileForm((prev) => ({ ...prev, avatarUrl: res.url }));
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setProfileUploading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.name.trim()) {
      setProfileError("Display name is required.");
      return;
    }
    setProfileSaving(true);
    setProfileError("");
    try {
      await apiFetch("/admin/profile", {
        method: "PATCH",
        body: JSON.stringify({
          name: profileForm.name.trim(),
          tier: profileForm.tier.trim() || "Store Manager",
          email: profileForm.email.trim(),
          avatarUrl: profileForm.avatarUrl.trim() || "/images/avatar-vikram.jpg",
        }),
      });
      await refreshUser();
      setProfileModalOpen(false);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setProfileSaving(false);
    }
  };

  const handleUpdateRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setRateSavedMsg("");
    const payload = Object.entries(rateEdits).map(([k, val]) => {
      const [metalType, purity] = k.split(":");
      return {
        metalType,
        purity,
        ratePerGram: Number(val),
      };
    });
    await apiFetch("/admin/metal-rates", {
      method: "POST",
      body: JSON.stringify({ rates: payload }),
    });
    setRateSavedMsg("Plating & craft rates updated & Redis/catalog cache flushed.");
    await loadAll();
  };

  const handleRestock = async (variantId: string, qty: number) => {
    await apiFetch(`/admin/variants/${variantId}/stock`, {
      method: "PATCH",
      body: JSON.stringify({ stockQty: qty }),
    });
    await loadAll();
  };

  const handleOpenGenerateAwb = (order: AdminOrder) => {
    setShipModalOrder(order);
    setShipForm({
      weightGrams: "150",
      lengthCm: "10",
      breadthCm: "10",
      heightCm: "5",
    });
  };

  const handleConfirmGenerateAwb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shipModalOrder) return;
    setShipBusy(true);
    try {
      const res = await apiFetch<{
        awbNumber: string;
        courierName: string;
      }>(`/admin/orders/${shipModalOrder.id}/ship`, {
        method: "POST",
        body: JSON.stringify({
          weightGrams: Math.max(50, Number(shipForm.weightGrams || 150)),
          dimensions: {
            lengthCm: Math.max(1, Number(shipForm.lengthCm || 10)),
            breadthCm: Math.max(1, Number(shipForm.breadthCm || 10)),
            heightCm: Math.max(1, Number(shipForm.heightCm || 5)),
          },
        }),
      });
      setShipModalOrder(null);
      showToast(`AWB ${res.awbNumber} (${res.courierName}) & Label generated.`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to generate AWB.", "error");
    } finally {
      setShipBusy(false);
    }
  };

  const handleCopyAwb = async (awb: string) => {
    try {
      await navigator.clipboard.writeText(awb);
      showToast(`Copied AWB ${awb}`);
    } catch {
      showToast("Copy failed", "error");
    }
  };

  const handleOpenShippingLabel = async (shipmentIdOrUrl: string, filenamePrefix: string) => {
    try {
      const token = getStoredToken();
      const targetUrl = shipmentIdOrUrl.startsWith("/")
        ? shipmentIdOrUrl.replace(/^\/api\/v1/, API_BASE)
        : `${API_BASE}/shipping/label/${encodeURIComponent(shipmentIdOrUrl)}`;
      const res = await fetch(targetUrl, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: "include",
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || "Failed to load shipping label");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const win = window.open(url, "_blank", "noopener,noreferrer");
      if (!win) {
        const a = document.createElement("a");
        a.href = url;
        a.download = `${filenamePrefix}-Label.pdf`;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 15000);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not open label.", "error");
    }
  };

  const handleSyncOrderTracking = async (orderId: string) => {
    try {
      const res = await apiFetch<{ shippingStatus: string; rtoFlagged: boolean }>(
        `/admin/orders/${orderId}/sync-tracking`,
        { method: "POST" }
      );
      showToast(
        res.rtoFlagged
          ? `Tracking synced: ${res.shippingStatus} (RTO Flagged!)`
          : `Tracking synced: ${res.shippingStatus}`
      );
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Tracking sync failed.", "error");
    }
  };

  const togglePickupOrder = (orderId: string) => {
    setSelectedPickupOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const handleScheduleBulkPickup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPickupOrderIds.length === 0) return;
    setPickupBusy(true);
    try {
      const res = await apiFetch<{
        scheduledCount: number;
        pickupToken: string;
      }>("/admin/shipments/schedule-pickup", {
        method: "POST",
        body: JSON.stringify({
          orderIds: selectedPickupOrderIds,
          pickupDate: pickupDateInput,
        }),
      });
      setPickupModalOpen(false);
      setSelectedPickupOrderIds([]);
      showToast(
        `Scheduled pickup for ${res.scheduledCount} order(s) (Token: ${res.pickupToken}).`
      );
      await loadAll();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to schedule courier pickup.",
        "error"
      );
    } finally {
      setPickupBusy(false);
    }
  };

  const handleApproveReturn = async (returnId: string) => {
    try {
      const res = await apiFetch<{
        reversePickup: { reverseAwbNumber: string };
      }>(`/admin/returns/${returnId}/approve`, { method: "POST" });
      showToast(
        `Return approved! Reverse Pickup AWB ${res.reversePickup.reverseAwbNumber} scheduled.`
      );
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to approve return.", "error");
    }
  };

  const handleRejectReturn = async (returnId: string) => {
    try {
      await apiFetch(`/admin/returns/${returnId}/reject`, {
        method: "POST",
        body: JSON.stringify({ adminNotes: "Declined after review." }),
      });
      showToast("Return request rejected.");
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to reject return.", "error");
    }
  };

  const handleMarkReturned = async (returnId: string) => {
    try {
      await apiFetch(`/admin/returns/${returnId}/mark-returned`, { method: "POST" });
      showToast("Return marked as RETURNED to warehouse.");
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed.", "error");
    }
  };

  const getOrderContactAndAddress = (order: AdminOrder) => {
    let addr: AdminOrderAddress = order.parsedShippingAddress || {};
    if (!addr.line1 && order.shippingAddress) {
      try {
        addr = JSON.parse(order.shippingAddress) as AdminOrderAddress;
      } catch {
        addr = {};
      }
    }
    const customerName = addr.fullName || order.user.name;
    const contactNumber = addr.phone || order.user.phone;
    const fullAddress =
      [
        addr.line1,
        addr.line2 ? `Landmark: ${addr.line2}` : "",
        [addr.city, addr.state].filter(Boolean).join(", "),
        addr.pincode ? `PIN: ${addr.pincode}` : "",
      ]
        .filter(Boolean)
        .join(", ") || "Address not available";

    return { customerName, contactNumber, fullAddress };
  };

  const toLocalDateKey = (iso: string) => {
    const dt = new Date(iso);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const handleDownloadOrdersPdf = async (
    ordersToExport: AdminOrder[],
    dateLabel: string,
    markDownloaded: boolean
  ) => {
    if (ordersToExport.length === 0) return;
    setOrderExportFeedback({});
    setOrderExporting(true);
    try {
      const token = getStoredToken();
      const res = await fetch(`${API_BASE}/admin/orders/dispatch-pdf`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: "include",
        body: JSON.stringify({
          orderIds: ordersToExport.map((o) => o.id),
          dateLabel,
          markDownloaded,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || "Could not generate PDF.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `DEVI-Shipping-Labels-${dateLabel.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
      a.click();
      URL.revokeObjectURL(url);

      if (markDownloaded) {
        await loadAll();
        setOrderExportFeedback({
          ok: `Saved 4×6 thermal shipping label PDF for ${ordersToExport.length} order(s) and moved them to Order History.`,
        });
      } else {
        setOrderExportFeedback({
          ok: `Downloaded 4×6 shipping label PDF for ${ordersToExport.length} historical order(s).`,
        });
      }
    } catch (err) {
      setOrderExportFeedback({
        error: err instanceof Error ? err.message : "Failed to save PDF.",
      });
    } finally {
      setOrderExporting(false);
    }
  };

  const handlePrintOrders = async (
    ordersToPrint: AdminOrder[],
    titleLabel: string,
    markDownloaded: boolean
  ) => {
    if (ordersToPrint.length === 0) return;
    setOrderExportFeedback({});

    const esc = (str: string) =>
      str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const buildBarcodeSvg = (code: string) => {
      const widths: number[] = [2, 1, 2, 1];
      for (let i = 0; i < code.length; i++) {
        const ch = code.charCodeAt(i);
        widths.push(((ch >> 0) & 1) + 1);
        widths.push(((ch >> 1) & 1) + 1);
        widths.push(((ch >> 2) & 1) + 1);
        widths.push(((ch >> 3) & 1) + 1);
      }
      widths.push(2, 1, 1, 2);
      let x = 0;
      const rects: string[] = [];
      widths.forEach((w, idx) => {
        if (idx % 2 === 0) {
          rects.push(`<rect x="${x}" y="0" width="${w}" height="28" fill="#000000" />`);
        }
        x += w;
      });
      return `<svg viewBox="0 0 ${x} 28" width="100%" height="28" preserveAspectRatio="none">${rects.join("")}</svg>`;
    };

    const labelsHtml = ordersToPrint
      .map((o) => {
        const ship = o.shipments[0];
        let addr: AdminOrderAddress = o.parsedShippingAddress || {};
        if (!addr.line1 && o.shippingAddress) {
          try {
            addr = JSON.parse(o.shippingAddress) as AdminOrderAddress;
          } catch {
            addr = {};
          }
        }
        const customerName = addr.fullName || o.user.name;
        const contactNumber = addr.phone || o.user.phone;
        const addressLine1 = addr.line1 || "Address unavailable";
        const landmark = addr.line2 || "";
        const cityStatePin = [
          [addr.city, addr.state].filter(Boolean).join(", "),
          addr.pincode ? `PIN: ${addr.pincode}` : "",
        ]
          .filter(Boolean)
          .join(" — ");

        const trackingCode = ship?.awbCode || o.orderNumber;
        const orderDateStr = new Date(o.createdAt).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
        const totalQty = (o.items || []).reduce((sum, it) => sum + it.quantity, 0);
        const itemsRows = (o.items || [])
          .map(
            (it, i) =>
              `<tr><td>${i + 1}. ${esc(it.variant.product.name)} (${esc(it.variant.size)}, ${esc(it.variant.sku)})</td><td class="qty">${it.quantity}</td></tr>`
          )
          .join("");

        return `
          <section class="shipping-label">
            <div class="label-frame">
              <div class="head">
                <div>
                  <div class="brand">DEVI</div>
                  <div class="subbrand">Powered by KK Jewellery Enterprise</div>
                </div>
                <div class="head-right">
                  <span class="badge">${o.status === "cancelled" ? "CANCELLED" : "PREPAID"}</span>
                  <div class="date">Date: ${esc(orderDateStr)}</div>
                </div>
              </div>

              <div class="barcode-block">
                <div class="order-row">
                  <strong>${esc(o.orderNumber)}</strong>
                  <span>AWB: <strong>${esc(trackingCode)}</strong></span>
                </div>
                <div class="courier-line">Courier: ${esc(ship?.courierName || "DEVI Insured Parcel")} &nbsp;|&nbsp; HSN: ${esc(settings.commerce.hsnCode || "7117")}</div>
                <div class="barcode-wrap">${buildBarcodeSvg(trackingCode)}</div>
                <div class="barcode-text">*${esc(trackingCode)}*</div>
              </div>

              <div class="ship-to">
                <div class="sec-title">SHIP TO (CUSTOMER):</div>
                <div class="cust-name">${esc(customerName)}</div>
                <div class="cust-phone">Contact: ${esc(contactNumber)}</div>
                <div class="cust-addr">${esc(addressLine1)}</div>
                ${landmark ? `<div class="cust-landmark">Landmark: ${esc(landmark)}</div>` : ""}
                <div class="cust-pin">${esc(cityStatePin || "India")}</div>
              </div>

              <div class="items-sec">
                <table>
                  <thead>
                    <tr><th>ORDERED ITEM (SIZE / SKU)</th><th class="qty">QTY</th></tr>
                  </thead>
                  <tbody>${itemsRows}</tbody>
                </table>
                <div class="items-total">Total Qty: ${totalQty} &nbsp;|&nbsp; Value: ${esc(formatINR(o.totalAmount))}</div>
              </div>

              <div class="ship-from">
                <div class="sec-title">SHIP FROM / RETURN TO (SELLER):</div>
                <div class="seller-name">${esc(settings.seller.legalName)}</div>
                <div class="seller-addr">${esc(settings.seller.dispatchAddress)}</div>
                <div class="seller-meta">Ph: ${esc(settings.seller.phone)} &nbsp;|&nbsp; GSTIN: ${esc(settings.seller.gstin)}</div>
              </div>

              <div class="fragile-bar">
                FRAGILE &bull; HANDLE WITH CARE &bull; DO NOT ACCEPT IF SEAL BROKEN
              </div>
            </div>
          </section>
        `;
      })
      .join("");

    const printHtml = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>DEVI 4x6 Shipping Labels - ${esc(titleLabel)}</title>
          <style>
            @page { size: 4in 6in; margin: 0; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            html, body { margin: 0; padding: 0; background: #ffffff; color: #000000; font-family: Arial, Helvetica, sans-serif; }
            .shipping-label {
              width: 4in;
              height: 6in;
              padding: 0.13in;
              page-break-after: always;
              break-after: page;
              overflow: hidden;
            }
            .shipping-label:last-child { page-break-after: auto; break-after: auto; }
            .label-frame {
              width: 100%;
              height: 100%;
              border: 1.5px solid #000000;
              display: flex;
              flex-direction: column;
            }
            .head {
              display: flex;
              justify-content: space-between;
              align-items: center;
              padding: 6px 8px;
              border-bottom: 1.2px solid #000000;
            }
            .brand { font-size: 16px; font-weight: 800; line-height: 1; letter-spacing: 0.04em; }
            .subbrand { font-size: 7.5px; margin-top: 2px; }
            .head-right { text-align: right; }
            .badge { display: inline-block; background: #000000; color: #ffffff; font-size: 8.5px; font-weight: 700; padding: 2px 8px; }
            .date { font-size: 8px; margin-top: 3px; }
            .barcode-block { padding: 5px 8px; border-bottom: 1.2px solid #000000; }
            .order-row { display: flex; justify-content: space-between; font-size: 9.5px; }
            .courier-line { font-size: 8px; margin: 2px 0 4px 0; }
            .barcode-wrap { width: 92%; margin: 0 auto; }
            .barcode-text { text-align: center; font-size: 8px; font-weight: 700; margin-top: 2px; letter-spacing: 0.05em; }
            .ship-to { padding: 6px 8px; border-bottom: 1.2px solid #000000; }
            .sec-title { font-size: 8px; font-weight: 800; letter-spacing: 0.03em; margin-bottom: 3px; }
            .cust-name { font-size: 12.5px; font-weight: 800; line-height: 1.2; }
            .cust-phone { font-size: 10.5px; font-weight: 700; margin: 2px 0; }
            .cust-addr { font-size: 9.5px; line-height: 1.28; }
            .cust-landmark { font-size: 9.5px; font-weight: 700; margin-top: 2px; }
            .cust-pin { font-size: 10px; font-weight: 800; margin-top: 3px; }
            .items-sec { padding: 5px 8px; flex: 1; overflow: hidden; }
            table { width: 100%; border-collapse: collapse; font-size: 8.5px; }
            th { text-align: left; font-size: 8px; border-bottom: 1px solid #000000; padding-bottom: 2px; }
            td { padding: 2.5px 0; vertical-align: top; line-height: 1.2; }
            .qty { text-align: right; font-weight: 800; width: 32px; }
            .items-total { border-top: 1px solid #000000; margin-top: 3px; padding-top: 3px; font-size: 8.5px; font-weight: 700; }
            .ship-from { padding: 5px 8px; border-top: 1.2px solid #000000; }
            .seller-name { font-size: 9.5px; font-weight: 800; }
            .seller-addr { font-size: 8px; line-height: 1.25; margin: 1px 0; }
            .seller-meta { font-size: 8px; font-weight: 700; }
            .fragile-bar {
              border-top: 1.2px solid #000000;
              padding: 4px 6px;
              font-size: 7.5px;
              font-weight: 800;
              text-align: center;
              letter-spacing: 0.03em;
            }
          </style>
        </head>
        <body>
          ${labelsHtml}
        </body>
      </html>`;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(printHtml);
      doc.close();
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }
    setTimeout(() => {
      iframe.remove();
    }, 1500);

    if (markDownloaded) {
      try {
        await apiFetch("/admin/orders/mark-downloaded", {
          method: "POST",
          body: JSON.stringify({ orderIds: ordersToPrint.map((o) => o.id) }),
        });
        await loadAll();
        setOrderExportFeedback({
          ok: `Printed ${ordersToPrint.length} order(s) and moved them to Order History.`,
        });
      } catch (err) {
        setOrderExportFeedback({
          error: err instanceof Error ? err.message : "Failed to update order history.",
        });
      }
    }
  };

  const handleExportReport = () => {
    if (!overview) return;
    const rows = [
      ["Order ID", "Client", "Amount (INR)", "Status", "AWB"],
      ...overview.recentOrders.map((o) => [
        o.orderNumber,
        o.clientName,
        String(o.amount),
        o.statusLabel,
        o.awbCode || "",
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "DEVI-Store-Overview-Dec-2026.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6 text-sm text-[#6E6356]">
        Verifying administrator session...
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="devi-card max-w-md w-full p-8 text-center space-y-4">
          <DeviLogo subtitle="ADMIN PORTAL" />
          <h1 className="font-serif text-2xl font-medium">
            Administrator Access Required
          </h1>
          <p className="text-xs text-[#6E6356]">
            {user
              ? "Your current account does not have administrator privileges. Sign in with admin credentials from the login page to open the Admin Portal."
              : "Please sign in with valid admin credentials from the login section to access the Admin Portal."}
          </p>
          <Link
            href="/login"
            className="block w-full devi-gold-btn py-2.5 rounded-lg text-sm font-semibold"
          >
            Go to Sign In →
          </Link>
          <Link href="/" className="block text-xs text-[#8B6D38] underline">
            Return to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const navItems: TopNavTab<AdminSection>[] = [
    { key: "overview", label: "Overview", icon: Home },
    {
      key: "orders",
      label: "Orders",
      icon: ShoppingCart,
      badge:
        adminOrders.filter((o) => !o.downloadedAt).length > 0
          ? String(adminOrders.filter((o) => !o.downloadedAt).length)
          : undefined,
    },
    {
      key: "returns",
      label: "Returns & RTO",
      icon: RotateCcw,
      badge:
        returnsMetrics.pendingReturns > 0
          ? String(returnsMetrics.pendingReturns)
          : undefined,
    },
    { key: "catalog", label: "Catalog", icon: Box },
    { key: "customers", label: "Customers", icon: Users },
    { key: "analytics", label: "Reports", icon: BarChart2 },
    { key: "promotions", label: "Promotions", icon: Megaphone },
    { key: "settings", label: "Settings", icon: Settings },
  ];

  const trend = overview?.revenueTrend || [];
  const overviewTrendData = trend.map((pt) => ({
    label: pt.label,
    value: pt.sales,
    previous: pt.festive,
  }));

  const notifDropdown = notifOpen ? (
    <div
      className={`absolute -right-11 sm:right-0 mt-2 w-[min(calc(100vw-1.5rem),24rem)] rounded-2xl border shadow-2xl z-40 overflow-hidden ${
        darkMode
          ? "bg-[#171717] border-[#2E2E2E] text-white"
          : "bg-white border-[#D4B980] text-[#1F1A14]"
      }`}
    >
      <div
        className={`px-4 py-3 border-b flex items-center justify-between ${
          darkMode
            ? "bg-[#121212] border-[#262626]"
            : "bg-[#FBF8F1] border-[#E2D8C3]"
        }`}
      >
        <div>
          <p className="text-sm font-bold">Notifications</p>
          <p className={`text-[11px] ${darkMode ? "text-[#A3A3A3]" : "text-[#6E6356]"}`}>
            {unreadCount} unread · {notifications.length} total alerts
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => loadAll().catch(() => {})}
            title="Refresh notifications"
            className={`p-1.5 rounded-lg cursor-pointer ${
              darkMode ? "hover:bg-[#242424] text-[#A3A3A3]" : "hover:bg-[#EFE7D6] text-[#4B4237]"
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllNotifsRead}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                darkMode
                  ? "bg-white text-[#0D0D0D]"
                  : "bg-[#EFE7D6] hover:bg-[#E4D8BE] text-[#1F1A14]"
              }`}
            >
              <CheckCheck className="w-3 h-3" />
              <span>Mark all read</span>
            </button>
          )}
        </div>
      </div>

      <div className={`max-h-80 overflow-y-auto divide-y ${darkMode ? "divide-[#242424]" : "divide-[#F0E8D8]"}`}>
        {notifications.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <CheckCircle2 className="w-7 h-7 text-[#2E8B57] mx-auto mb-2" />
            <p className="text-xs font-semibold">All caught up</p>
            <p className={`text-[11px] mt-0.5 ${darkMode ? "text-[#A3A3A3]" : "text-[#6E6356]"}`}>
              No pending orders, low stock alerts, or open visits.
            </p>
          </div>
        ) : (
          notifications.map((n) => {
            const isUnread = !readNotifIds.includes(n.id);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  markNotifRead(n.id);
                  setSection(n.section);
                  setNotifOpen(false);
                }}
                className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                  darkMode
                    ? isUnread
                      ? "bg-[#1C1C1C] hover:bg-[#242424]"
                      : "bg-[#171717] opacity-75 hover:bg-[#222222]"
                    : isUnread
                      ? "bg-[#FBF8F1] hover:bg-[#FAF6ED]"
                      : "bg-white opacity-80 hover:bg-[#FAF6ED]"
                }`}
              >
                <div
                  className={`mt-0.5 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    n.kind === "stock"
                      ? "bg-[#FDF1EB] text-[#A44D23]"
                      : n.kind === "order"
                        ? "bg-[#EFE7D6] text-[#8E6F36]"
                        : "bg-[#E6F3EA] text-[#216B42]"
                  }`}
                >
                  {n.kind === "stock" ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <ShoppingCart className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold truncate">{n.title}</p>
                    <span className="text-[10px] font-medium opacity-70 shrink-0">
                      {n.tag}
                    </span>
                  </div>
                  <p className={`text-[11px] mt-0.5 truncate ${darkMode ? "text-[#A3A3A3]" : "text-[#6E6356]"}`}>
                    {n.detail}
                  </p>
                </div>
                {isUnread && (
                  <span className="mt-2 w-2 h-2 rounded-full bg-[#C5A059] shrink-0" />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  ) : null;

  return (
    <div
      className={`admin-shell min-h-screen flex flex-col transition-colors duration-200 ${
        darkMode ? "admin-dark" : ""
      }`}
    >
      <TopNav
        tabs={navItems}
        activeSection={section}
        onSelectSection={(key) => setSection(key)}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        unreadCount={unreadCount}
        notifOpen={notifOpen}
        onToggleNotif={() => setNotifOpen((prev) => !prev)}
        notifContainerRef={notifContainerRef}
        notifDropdown={notifDropdown}
        dark={darkMode}
        onToggleDark={handleToggleDarkMode}
        userName={user?.name}
        userAvatarUrl={user?.avatarUrl}
        onOpenProfile={openProfileModal}
        onPrimaryAction={() => {
          setSection("catalog");
          setEditingProduct(null);
          setProductModalOpen(true);
        }}
        onOpenMobileDrawer={() => setMobileNavOpen(true)}
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1360px] w-full mx-auto">
          <AnimatePresence mode="wait">
            {section === "overview" && overview && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight">
                      Overview
                    </h1>
                    <p className={`text-xs sm:text-sm mt-1 ${darkMode ? "text-[#A3A3A3]" : "text-[#6E6356]"}`}>
                      KK Jewellery Enterprise live storefront sales, courier dispatches, and inventory alerts
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSection("analytics")}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                        darkMode
                          ? "bg-[#171717] border-[#262626] text-white hover:bg-[#222222]"
                          : "bg-white border-[#DED4BE] text-[#1F1A14] hover:bg-[#F5EFE2]"
                      }`}
                    >
                      <BarChart2 className="w-3.5 h-3.5 text-[#8B6D38]" />
                      <span>Open Full Reports</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleExportReport();
                        showFloatingToast("Exported overview report CSV");
                      }}
                      className="devi-gold-btn inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
                  </div>
                </div>

                {/* 4-Column Swiss Bento KPI Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <KpiCard
                    variant="hero"
                    index={0}
                    dark={darkMode}
                    label="Total · Sales (MTD)"
                    numericValue={overview.kpis.totalSalesMtd}
                    formatValue={(v) => formatINR(Math.round(v))}
                    trendText={`+${overview.kpis.growthPct}% vs last month`}
                  />
                  <KpiCard
                    index={1}
                    dark={darkMode}
                    label="Active Orders"
                    numericValue={overview.kpis.activeOrdersCount}
                    formatValue={(v) => `${Math.round(v)}`}
                    footerText={`${overview.kpis.pendingCount} Pending • ${overview.kpis.processingCount} Processing`}
                  />
                  <KpiCard
                    index={2}
                    dark={darkMode}
                    label="Average Order Value"
                    numericValue={overview.kpis.averageOrderValue}
                    formatValue={(v) => formatINR(Math.round(v))}
                    footerText="Imitation bridal & festive avg."
                  />
                  <KpiCard
                    index={3}
                    dark={darkMode}
                    label="Pending Returns / RTO"
                    numericValue={returnsMetrics.pendingReturns + returnsMetrics.rtoCount}
                    formatValue={(v) => `${Math.round(v)}`}
                    footerText={`${returnsMetrics.rtoRatePercent}% RTO across shipped AWBs`}
                  />
                </div>

                {/* 65% / 35% Recharts Visualization Row */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-8 min-w-0">
                    <TrendAreaChart
                      title="Revenue & Sales Trend"
                      subtitle="Current atelier sales vs festive benchmark"
                      data={overviewTrendData}
                      formatValue={(v) => formatINR(Math.round(v))}
                      formatAxis={(v) => `₹${Math.round(v / 1000)}k`}
                      dark={darkMode}
                    />
                  </div>
                  <div className="lg:col-span-4 min-w-0">
                    <WeeklyBarChart
                      title="By period"
                      subtitle="Hover a bar to read sales"
                      data={overviewTrendData}
                      formatValue={(v) => formatINR(Math.round(v))}
                      dark={darkMode}
                    />
                  </div>
                </div>

              {/* Bottom Row: Recent Orders & Inventory Alerts */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 devi-card p-4 sm:p-6 space-y-4 min-w-0">
                  <h2 className="text-[16px] font-bold">Recent Orders</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                      <thead className="border-b border-[#EDE6D6] text-xs text-[#4B4237] font-semibold">
                        <tr>
                          <th className="py-2.5">Order ID</th>
                          <th className="py-2.5">Client</th>
                          <th className="py-2.5">Amount</th>
                          <th className="py-2.5">Status</th>
                          <th className="py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0E9D8]">
                        {overview.recentOrders.slice(0, 4).map((o) => (
                          <tr key={o.id}>
                            <td className="py-3 font-medium">{o.orderNumber}</td>
                            <td className="py-3">{o.clientName}</td>
                            <td className="py-3 font-medium">{formatINR(o.amount)}</td>
                            <td className="py-3">
                              <span className="px-2.5 py-0.5 rounded-full bg-[#F5EAD4] text-[#8B6D38] text-[11px] font-semibold">
                                {o.statusLabel}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setSection("orders")}
                                className="text-xs font-semibold text-[#8B6D38] hover:underline cursor-pointer"
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="lg:col-span-4 devi-card p-6 space-y-4">
                  <h2 className="text-[16px] font-bold">
                    Inventory Alerts &amp; Top Sellers
                  </h2>
                  <div className="divide-y divide-[#F0E9D8] text-xs space-y-3">
                    <div className="pb-3">
                      <p className="font-bold text-[#1F1A14]">Top Seller</p>
                      <p className="text-[#3A3127] mt-0.5">
                        {overview.alerts.topSeller.name}
                      </p>
                      <p className="text-[#6E6356]">
                        {overview.alerts.topSeller.soldCount} sold this week
                      </p>
                    </div>

                    <div className="py-3 space-y-1.5">
                      <p className="font-bold text-[#1F1A14]">Low Stock</p>
                      {overview.alerts.lowStock.length === 0 ? (
                        <p className="text-[#216B42]">All SKUs adequately stocked</p>
                      ) : (
                        overview.alerts.lowStock.map((ls) => (
                          <div key={ls.variantId} className="flex items-center justify-between gap-2">
                            <div>
                              <p className="text-[#3A3127]">{ls.name}</p>
                              <p className="text-[#6E6356]">{ls.stockQty} left</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRestock(ls.variantId, ls.stockQty + 5)}
                              className="px-2.5 py-1 rounded-md bg-[#F5EAD4] border border-[#E2D0A7] text-[#6E5629] font-semibold cursor-pointer"
                            >
                              Restock
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
              </motion.div>
            )}

          {/* Orders & Fulfillment Desk + Date-Wise Export & Order History */}
          {section === "orders" && (() => {
            const activeOrdersList = adminOrders.filter((o) => !o.downloadedAt);
            const historyOrdersList = adminOrders.filter((o) => Boolean(o.downloadedAt));
            const baseList = orderViewTab === "active" ? activeOrdersList : historyOrdersList;

            const filteredOrders = baseList.filter((o) => {
              const orderDate = toLocalDateKey(o.createdAt);
              if (orderDateFrom && orderDate < orderDateFrom) return false;
              if (orderDateTo && orderDate > orderDateTo) return false;
              if (searchTerm.trim()) {
                const q = searchTerm.trim().toLowerCase();
                const { customerName, contactNumber, fullAddress } =
                  getOrderContactAndAddress(o);
                const itemsHay = (o.items || [])
                  .map((it) => `${it.variant.product.name} ${it.variant.sku}`)
                  .join(" ");
                const hay =
                  `${o.orderNumber} ${customerName} ${contactNumber} ${fullAddress} ${itemsHay}`.toLowerCase();
                if (!hay.includes(q)) return false;
              }
              return true;
            });

            const groupedByDate = Array.from(
              filteredOrders.reduce((acc, o) => {
                const k = toLocalDateKey(o.createdAt);
                const list = acc.get(k) || [];
                list.push(o);
                acc.set(k, list);
                return acc;
              }, new Map<string, AdminOrder[]>())
            );

            const isHistory = orderViewTab === "history";
            const filterLabel =
              orderDateFrom || orderDateTo
                ? `${orderDateFrom || "Start"}_to_${orderDateTo || "Latest"}`
                : isHistory
                  ? "Order-History"
                  : "Active-Orders";

            return (
              <div className="space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-serif text-3xl font-medium">
                      Thermal Shipping Labels (4×6 in) &amp; Order History
                    </h1>
                    <p className="text-xs text-[#6E6356] mt-0.5">
                      Print or save date-wise 4&quot;×6&quot; (101.6×152.4mm) thermal shipping labels
                      with seller &amp; customer details. Printed/downloaded orders move to Order History.
                    </p>
                  </div>

                  {/* Active vs Order History Tabs */}
                  <div className="inline-flex p-1 bg-[#EFE8DA] border border-[#DED4BE] rounded-xl text-xs font-semibold self-start">
                    <button
                      type="button"
                      onClick={() => {
                        setOrderExportFeedback({});
                        setOrderViewTab("active");
                      }}
                      className={`px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        orderViewTab === "active"
                          ? "bg-white text-[#1F1A14] shadow-xs"
                          : "text-[#5B5044] hover:text-[#1F1A14]"
                      }`}
                    >
                      <ShoppingCart className="w-3.5 h-3.5 text-[#8B6D38]" />
                      <span>Active Orders ({activeOrdersList.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderExportFeedback({});
                        setOrderViewTab("history");
                      }}
                      className={`px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        orderViewTab === "history"
                          ? "bg-white text-[#1F1A14] shadow-xs"
                          : "text-[#5B5044] hover:text-[#1F1A14]"
                      }`}
                    >
                      <History className="w-3.5 h-3.5 text-[#8B6D38]" />
                      <span>Order History ({historyOrdersList.length})</span>
                    </button>
                  </div>
                </div>

                {/* Date-Wise Filter & Bulk Print/PDF Bar */}
                <div className="devi-card p-4 flex flex-col xl:flex-row xl:items-end justify-between gap-4">
                  <div className="flex flex-wrap items-end gap-3 text-xs">
                    <div className="space-y-1">
                      <label className="block font-semibold uppercase tracking-wider text-[10px] text-[#6E6356]">
                        From Date
                      </label>
                      <input
                        type="date"
                        value={orderDateFrom}
                        onChange={(e) => setOrderDateFrom(e.target.value)}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-semibold uppercase tracking-wider text-[10px] text-[#6E6356]">
                        To Date
                      </label>
                      <input
                        type="date"
                        value={orderDateTo}
                        onChange={(e) => setOrderDateTo(e.target.value)}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-1.5 text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const today = toLocalDateKey(new Date().toISOString());
                        setOrderDateFrom(today);
                        setOrderDateTo(today);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#DED4BE] bg-[#FAF7F0] hover:bg-[#F4EDE0] font-semibold text-[#4B4237] cursor-pointer"
                    >
                      Today
                    </button>
                    {(orderDateFrom || orderDateTo) && (
                      <button
                        type="button"
                        onClick={() => {
                          setOrderDateFrom("");
                          setOrderDateTo("");
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#DED4BE] bg-white hover:bg-[#FAF7F0] font-semibold text-[#8B6D38] cursor-pointer"
                      >
                        All Dates
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={filteredOrders.length === 0 || orderExporting}
                      onClick={() =>
                        handlePrintOrders(filteredOrders, filterLabel, !isHistory)
                      }
                      className="px-3.5 py-2 rounded-lg border border-[#D4C3A3] bg-white hover:bg-[#FAF6EC] text-xs font-semibold text-[#1F1A14] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#8B6D38]" />
                      <span>Print All ({filteredOrders.length})</span>
                    </button>
                    <button
                      type="button"
                      disabled={filteredOrders.length === 0 || orderExporting}
                      onClick={() =>
                        handleDownloadOrdersPdf(filteredOrders, filterLabel, !isHistory)
                      }
                      className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>
                        {orderExporting
                          ? "Generating PDF..."
                          : `Save All as PDF (${filteredOrders.length})`}
                      </span>
                    </button>
                  </div>
                </div>

                {selectedPickupOrderIds.length > 0 && (
                  <div className="bg-[#FAF2E1] border border-[#DFC996] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#6E521C]">
                      {selectedPickupOrderIds.length} AWB_GENERATED order(s) selected for courier pickup
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedPickupOrderIds([])}
                        className="px-3 py-1.5 rounded-lg border border-[#D4C3A3] bg-white text-xs font-semibold text-[#5B5044] cursor-pointer"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setPickupModalOpen(true)}
                        className="devi-gold-btn px-4 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Schedule Courier Pickup</span>
                      </button>
                    </div>
                  </div>
                )}

                {orderExportFeedback.error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-2.5 rounded-lg">
                    {orderExportFeedback.error}
                  </div>
                )}
                {orderExportFeedback.ok && (
                  <div className="bg-[#E6F3EA] border border-[#BFE0CA] text-[#216B42] text-xs px-4 py-2.5 rounded-lg">
                    {orderExportFeedback.ok}
                  </div>
                )}

                {groupedByDate.length === 0 ? (
                  <div className="devi-card p-10 text-center space-y-2">
                    <p className="font-serif text-xl">
                      {isHistory
                        ? "No downloaded orders in Order History yet"
                        : "All matching orders have been downloaded"}
                    </p>
                    <p className="text-xs text-[#6E6356]">
                      {isHistory
                        ? "Orders appear here once they are printed or saved as PDF from Active Orders."
                        : "Check the Order History tab to view or re-download previously exported orders."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {groupedByDate.map(([dateKey, dayOrders]) => {
                      const prettyDate = new Date(`${dateKey}T00:00:00`).toLocaleDateString(
                        "en-IN",
                        { day: "2-digit", month: "short", year: "numeric" }
                      );
                      return (
                        <div key={dateKey} className="devi-card overflow-hidden">
                          <div className="px-4 py-3 bg-[#F6F0E4] border-b border-[#E6DEC8] flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-[#8B6D38]">
                              {prettyDate} • {dayOrders.length}{" "}
                              {dayOrders.length === 1 ? "Order" : "Orders"}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={orderExporting}
                                onClick={() =>
                                  handlePrintOrders(dayOrders, dateKey, !isHistory)
                                }
                                className="px-2.5 py-1 rounded-md border border-[#D4C3A3] bg-white hover:bg-[#FAF6EC] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Printer className="w-3 h-3 text-[#8B6D38]" />
                                <span>Print Date</span>
                              </button>
                              <button
                                type="button"
                                disabled={orderExporting}
                                onClick={() =>
                                  handleDownloadOrdersPdf(dayOrders, dateKey, !isHistory)
                                }
                                className="devi-gold-btn px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                                <span>Save Date PDF</span>
                              </button>
                            </div>
                          </div>

                          <div className="divide-y divide-[#F0E9D8]">
                            {dayOrders.map((o) => {
                              const ship = o.shipments[0];
                              const effectiveAwb = o.awbNumber || ship?.awbCode || null;
                              const effectiveCourier =
                                o.courierName || ship?.courierName || null;
                              const effectiveShippingStatus =
                                o.shippingStatus || ship?.status || "PENDING";
                              const canSelectPickup =
                                effectiveShippingStatus === "AWB_GENERATED" &&
                                Boolean(effectiveAwb);
                              const canGenerateAwb =
                                !effectiveAwb &&
                                o.status !== "cancelled" &&
                                effectiveShippingStatus !== "CANCELLED";
                              const { customerName, contactNumber, fullAddress } =
                                getOrderContactAndAddress(o);

                              return (
                                <div
                                  key={o.id}
                                  className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start text-xs"
                                >
                                  <div className="lg:col-span-5 space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                      {canSelectPickup && (
                                        <input
                                          type="checkbox"
                                          checked={selectedPickupOrderIds.includes(o.id)}
                                          onChange={() => togglePickupOrder(o.id)}
                                          aria-label={`Select order ${o.orderNumber} for pickup`}
                                          className="w-4 h-4 accent-[#B59149] cursor-pointer"
                                        />
                                      )}
                                      <span className="font-bold text-sm text-[#1F1A14]">
                                        {o.orderNumber}
                                      </span>
                                      <span className="font-semibold text-[#8B6D38]">
                                        {formatINR(o.totalAmount)}
                                      </span>
                                      <span className="px-2 py-0.5 rounded-full bg-[#EFE8DA] text-[#5B5044] text-[10px] font-semibold">
                                        {o.paymentMethod || "PREPAID"}
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                          effectiveShippingStatus.includes("RTO")
                                            ? "bg-amber-100 text-amber-800"
                                            : effectiveShippingStatus === "DELIVERED"
                                              ? "bg-[#E6F3EA] text-[#216B42]"
                                              : "bg-[#F5EFE2] text-[#8B6D38]"
                                        }`}
                                      >
                                        {effectiveShippingStatus}
                                      </span>
                                      {o.downloadedAt && (
                                        <span className="px-2 py-0.5 rounded-full bg-[#E6F3EA] text-[#216B42] text-[10px] font-semibold">
                                          Downloaded{" "}
                                          {new Date(o.downloadedAt).toLocaleDateString("en-IN", {
                                            day: "2-digit",
                                            month: "short",
                                          })}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[#1F1A14]">
                                      <span className="font-semibold">Customer:</span>{" "}
                                      {customerName} &bull;{" "}
                                      <span className="font-semibold">Contact:</span>{" "}
                                      {contactNumber}
                                    </p>
                                    <p className="text-[#4B4237] leading-relaxed">
                                      <span className="font-semibold text-[#1F1A14]">
                                        Full Address:
                                      </span>{" "}
                                      {fullAddress}
                                    </p>
                                  </div>

                                  <div className="lg:col-span-4 bg-[#FAF7F0] border border-[#EDE6D6] rounded-lg p-3 space-y-1">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#6E6356]">
                                      Ordered Items &amp; Quantity
                                    </p>
                                    {(o.items || []).map((it) => (
                                      <div
                                        key={it.id}
                                        className="flex items-start justify-between gap-2 text-[#1F1A14]"
                                      >
                                        <span className="leading-snug">
                                          {it.variant.product.name}{" "}
                                          <span className="text-[#6E6356]">
                                            ({it.variant.size})
                                          </span>
                                        </span>
                                        <span className="font-bold shrink-0">
                                          × {it.quantity}
                                        </span>
                                      </div>
                                    ))}
                                  </div>

                                  <div className="lg:col-span-3 flex flex-col items-start lg:items-end gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <select
                                        value={o.status}
                                        onChange={async (e) => {
                                          await apiFetch(`/admin/orders/${o.id}/status`, {
                                            method: "PATCH",
                                            body: JSON.stringify({ status: e.target.value }),
                                          });
                                          await loadAll();
                                        }}
                                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded px-2 py-1 text-xs font-semibold uppercase text-[#8B6D38]"
                                      >
                                        {[
                                          "pending",
                                          "paid",
                                          "shipped",
                                          "delivered",
                                          "cancelled",
                                        ].map((st) => (
                                          <option key={st} value={st}>
                                            {st}
                                          </option>
                                        ))}
                                      </select>

                                      <button
                                        type="button"
                                        disabled={orderExporting}
                                        onClick={() =>
                                          handlePrintOrders([o], o.orderNumber, !isHistory)
                                        }
                                        className="px-2.5 py-1 rounded border border-[#D4C3A3] bg-white hover:bg-[#FAF6EC] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                        title="Print order"
                                      >
                                        <Printer className="w-3 h-3 text-[#8B6D38]" />
                                        <span>Print</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={orderExporting}
                                        onClick={() =>
                                          handleDownloadOrdersPdf([o], o.orderNumber, !isHistory)
                                        }
                                        className="px-2.5 py-1 rounded border border-[#D4C3A3] bg-[#FAF7F0] hover:bg-[#F5EAD4] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                        title="Save order as PDF"
                                      >
                                        <FileText className="w-3 h-3 text-[#8B6D38]" />
                                        <span>PDF</span>
                                      </button>
                                    </div>

                                    {effectiveAwb ? (
                                      <div className="flex flex-col items-start lg:items-end gap-1.5">
                                        <div className="inline-flex items-center gap-1.5 text-[11px] text-[#216B42] font-medium bg-[#E6F3EA] px-2.5 py-1 rounded-md">
                                          <span className="font-mono font-bold">
                                            {effectiveAwb}
                                          </span>
                                          <span className="text-[10px] opacity-80">
                                            ({effectiveCourier})
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => void handleCopyAwb(effectiveAwb)}
                                            className="p-0.5 rounded hover:bg-[#CBE5D3] cursor-pointer"
                                            title="Copy AWB Number"
                                          >
                                            <Copy className="w-3 h-3" />
                                          </button>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          {(o.labelUrl || o.shipmentId) && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void handleOpenShippingLabel(
                                                  o.labelUrl || o.shipmentId!,
                                                  o.orderNumber.replace("#", "")
                                                )
                                              }
                                              className="px-2.5 py-1 rounded border border-[#C5A059] bg-[#FAF6EC] hover:bg-[#F3E9D2] text-[#7E6330] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                            >
                                              <Printer className="w-3 h-3" />
                                              <span>Print Shipping Label</span>
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() => void handleSyncOrderTracking(o.id)}
                                            className="px-2.5 py-1 rounded border border-[#DED4BE] bg-white hover:bg-[#FAF7F0] text-[#4B4237] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                            title="Sync live courier status"
                                          >
                                            <RefreshCw className="w-3 h-3 text-[#8B6D38]" />
                                            <span>Sync</span>
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      canGenerateAwb && (
                                        <button
                                          type="button"
                                          onClick={() => handleOpenGenerateAwb(o)}
                                          className="devi-gold-btn px-3 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                        >
                                          <Truck className="w-3.5 h-3.5" /> Generate AWB &amp; Label
                                        </button>
                                      )
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Catalog & Craft Plating Rate Manager */}
          {section === "catalog" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-serif text-3xl font-medium">
                  Catalog, Categories &amp; Craft Rates
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setProductModalOpen(true);
                  }}
                  className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add New Product
                </button>
              </div>

              {/* Finish & Plating Rate Console */}
              <form onSubmit={handleUpdateRates} className="devi-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-xl font-semibold">
                      Plating &amp; Alloy Rate Manager (INR / Gram)
                    </h2>
                    <p className="text-xs text-[#6E6356]">
                      Committing an update flushes cached pricing keys and recalculates all storefront, cart &amp; Android catalog prices in real time.
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="devi-gold-btn px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Publish Finish Rates →
                  </button>
                </div>

                {rateSavedMsg && (
                  <p className="text-xs text-[#216B42] bg-[#E6F3EA] px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> {rateSavedMsg}
                  </p>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {Object.entries(rateEdits).map(([key, val]) => {
                    const [metal, pur] = key.split(":");
                    return (
                      <div key={key} className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg p-3 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <label className="text-[11px] font-bold uppercase text-[#8B6D38] truncate">
                            {pur}
                          </label>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch("/admin/metal-rates", {
                                method: "DELETE",
                                body: JSON.stringify({ metalType: metal, purity: pur }),
                              });
                              await loadAll();
                            }}
                            className="text-[#6E6356] hover:text-red-700 cursor-pointer"
                            title="Delete rate"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <input
                          type="number"
                          value={val}
                          onChange={(e) =>
                            setRateEdits((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className="w-full bg-white border border-[#DED4BE] rounded px-2.5 py-1.5 text-sm font-semibold"
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Add new finish rate */}
                <div className="pt-2 border-t border-[#EDE6D6] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 items-center text-xs">
                  <input
                    placeholder="Finish (e.g. gold-plated)"
                    value={newRate.metalType}
                    onChange={(e) => setNewRate({ ...newRate, metalType: e.target.value })}
                    className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded px-3 py-1.5"
                  />
                  <input
                    placeholder="Plating Grade (e.g. Kundan Matte)"
                    value={newRate.purity}
                    onChange={(e) => setNewRate({ ...newRate, purity: e.target.value })}
                    className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded px-3 py-1.5"
                  />
                  <input
                    type="number"
                    placeholder="INR/g"
                    value={newRate.ratePerGram}
                    onChange={(e) => setNewRate({ ...newRate, ratePerGram: e.target.value })}
                    className="w-full bg-[#FAF7F0] border border-[#DED4BE] rounded px-3 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newRate.metalType || !newRate.purity || !newRate.ratePerGram) return;
                      await apiFetch("/admin/metal-rates", {
                        method: "POST",
                        body: JSON.stringify({
                          rates: [
                            {
                              metalType: newRate.metalType,
                              purity: newRate.purity,
                              ratePerGram: Number(newRate.ratePerGram),
                            },
                          ],
                        }),
                      });
                      setNewRate({ metalType: "", purity: "", ratePerGram: "" });
                      await loadAll();
                    }}
                    className="w-full px-3 py-1.5 rounded border border-[#D4C3A3] bg-[#FAF7F0] font-semibold cursor-pointer"
                  >
                    + Add Finish Rate
                  </button>
                </div>
              </form>

              {/* Categories CRUD */}
              <div className="devi-card p-4 sm:p-6 space-y-4">
                <h2 className="font-serif text-xl font-semibold">Categories Manager</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
                  <input
                    placeholder="Category Name"
                    value={newCategory.name}
                    onChange={(e) =>
                      setNewCategory({
                        ...newCategory,
                        name: e.target.value,
                        slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                      })
                    }
                    className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                  />
                  <input
                    placeholder="Slug"
                    value={newCategory.slug}
                    onChange={(e) => setNewCategory({ ...newCategory, slug: e.target.value })}
                    className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                  />
                  <input
                    placeholder="Image URL"
                    value={newCategory.imageUrl}
                    onChange={(e) => setNewCategory({ ...newCategory, imageUrl: e.target.value })}
                    className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                  />
                  <input
                    type="number"
                    placeholder="Order"
                    value={newCategory.displayOrder}
                    onChange={(e) =>
                      setNewCategory({ ...newCategory, displayOrder: e.target.value })
                    }
                    className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newCategory.name || !newCategory.slug) return;
                      await apiFetch("/admin/categories", {
                        method: "POST",
                        body: JSON.stringify({
                          name: newCategory.name,
                          slug: newCategory.slug,
                          imageUrl: newCategory.imageUrl,
                          displayOrder: Number(newCategory.displayOrder),
                        }),
                      });
                      setNewCategory({
                        name: "",
                        slug: "",
                        imageUrl: "/images/adora-choker-1.jpg",
                        displayOrder: "0",
                      });
                      await loadAll();
                    }}
                    className="devi-gold-btn py-2 rounded-lg font-semibold cursor-pointer"
                  >
                    + Add Category
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  {categories.map((cat) => (
                    <div key={cat.id} className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-xl p-3 space-y-2">
                      {editingCatId === cat.id ? (
                        <div className="space-y-1.5">
                          <input
                            value={catEditForm.name}
                            onChange={(e) => setCatEditForm({ ...catEditForm, name: e.target.value })}
                            className="w-full bg-white border border-[#DED4BE] rounded px-2 py-1"
                          />
                          <input
                            value={catEditForm.slug}
                            onChange={(e) => setCatEditForm({ ...catEditForm, slug: e.target.value })}
                            className="w-full bg-white border border-[#DED4BE] rounded px-2 py-1"
                          />
                          <input
                            value={catEditForm.imageUrl}
                            onChange={(e) => setCatEditForm({ ...catEditForm, imageUrl: e.target.value })}
                            className="w-full bg-white border border-[#DED4BE] rounded px-2 py-1"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/admin/categories/${cat.id}`, {
                                  method: "PATCH",
                                  body: JSON.stringify({
                                    name: catEditForm.name,
                                    slug: catEditForm.slug,
                                    imageUrl: catEditForm.imageUrl,
                                    displayOrder: Number(catEditForm.displayOrder),
                                  }),
                                });
                                setEditingCatId(null);
                                await loadAll();
                              }}
                              className="px-2.5 py-1 rounded bg-[#C5A059] font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCatId(null)}
                              className="px-2 py-1 rounded border border-[#D4C3A3] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={cat.imageUrl || "/images/adora-choker-1.jpg"}
                              alt={cat.name}
                              className="w-9 h-9 rounded-full object-cover border border-[#D4C3A3]"
                            />
                            <div className="truncate">
                              <p className="font-semibold text-[#1F1A14] truncate">{cat.name}</p>
                              <p className="text-[11px] text-[#6E6356] truncate">/{cat.slug}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCatId(cat.id);
                                setCatEditForm({
                                  name: cat.name,
                                  slug: cat.slug,
                                  imageUrl: cat.imageUrl || "",
                                  displayOrder: String(cat.displayOrder),
                                });
                              }}
                              className="p-1 text-[#8B6D38] hover:bg-white rounded cursor-pointer"
                              title="Edit Category"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await apiFetch(`/admin/categories/${cat.id}`, {
                                    method: "DELETE",
                                  });
                                  await loadAll();
                                } catch (err) {
                                  alert(err instanceof Error ? err.message : "Cannot delete category");
                                }
                              }}
                              className="p-1 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                              title="Delete Category"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* SKU Stock & Full Product Editor Console */}
              <div className="devi-card overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EDE6D6] bg-[#FAF7F0] font-semibold">
                    <tr>
                      <th className="p-4">Creation</th>
                      <th className="p-4">SKU &amp; Finish</th>
                      <th className="p-4">Net Wt</th>
                      <th className="p-4">Dynamic Subtotal</th>
                      <th className="p-4">Stock Qty</th>
                      <th className="p-4 text-right">Edit / Stock / Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E9D8]">
                    {adminProducts.map((p) => {
                      const v = p.variants[0];
                      if (!v) return null;
                      return (
                        <tr key={p.id}>
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={v.mediaUrls?.[0] || "/images/adora-choker-1.jpg"}
                                alt={p.name}
                                className="w-10 h-10 rounded-lg object-cover border border-[#E6DEC8]"
                              />
                              <div>
                                <p className="font-semibold">{p.name}</p>
                                <p className="text-[11px] text-[#6E6356]">
                                  {p.category?.name} {!p.isActive ? "• Hidden" : ""}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="p-4 text-[#6E6356]">
                            {v.sku} • {p.purity} ({p.hallmarkCertNo})
                          </td>
                          <td className="p-4">{v.netWeightG}g</td>
                          <td className="p-4 font-semibold">
                            {formatINR(v.pricing.subtotal)}
                          </td>
                          <td className="p-4 font-bold">{v.stockQty}</td>
                          <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(p);
                                setProductModalOpen(true);
                              }}
                              className="px-2.5 py-1 rounded border border-[#C5A059] bg-[#FAF6EC] text-[#8B6D38] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRestock(v.id, v.stockQty + 1)}
                              className="px-2 py-1 rounded border border-[#D4C3A3] hover:bg-[#FAF6EC] cursor-pointer"
                            >
                              +1
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleRestock(v.id, Math.max(0, v.stockQty - 1))
                              }
                              className="px-2 py-1 rounded border border-[#D4C3A3] hover:bg-[#FAF6EC] cursor-pointer"
                            >
                              -1
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/admin/products/${p.id}`, {
                                  method: "DELETE",
                                });
                                await loadAll();
                              }}
                              className="p-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                              title="Delete / Archive Product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === "customers" && (() => {
            const q = userSearch.trim().toLowerCase();
            const filteredUsers = customers.filter((c) => {
              if (userRoleFilter !== "all" && c.role !== userRoleFilter) return false;
              if (!q) return true;
              const addrHay = c.addresses
                .map((a) => `${a.line1} ${a.line2 || ""} ${a.city} ${a.state} ${a.pincode}`)
                .join(" ");
              return `${c.name} ${c.email || ""} ${c.phone} ${c.tier} ${c.role} ${addrHay}`
                .toLowerCase()
                .includes(q);
            });
            const managedUser = editingCustomerId
              ? customers.find((c) => c.id === editingCustomerId) || null
              : null;

            return (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-serif text-3xl font-medium">Users &amp; CRM Control</h1>
                    <p className="text-xs text-[#6E6356] mt-0.5">
                      {customers.length} total accounts saved in database ({customers.filter((c) => c.role === "customer").length} customers,{" "}
                      {customers.filter((c) => c.role === "admin").length} admins,{" "}
                      {customers.filter((c) => c.role === "suspended").length} suspended)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUserFeedback({});
                      setCreateUserOpen((v) => !v);
                    }}
                    className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{createUserOpen ? "Close Create User" : "Create New User"}</span>
                  </button>
                </div>

                {userFeedback.error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-2.5 rounded-lg">
                    {userFeedback.error}
                  </div>
                )}
                {userFeedback.ok && (
                  <div className="bg-[#E6F3EA] border border-[#BFE0CA] text-[#216B42] text-xs px-4 py-2.5 rounded-lg">
                    {userFeedback.ok}
                  </div>
                )}

                {createUserOpen && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setUserFeedback({});
                      try {
                        await apiFetch("/admin/customers", {
                          method: "POST",
                          body: JSON.stringify({
                            name: newUserForm.name,
                            phone: newUserForm.phone,
                            email: newUserForm.email || undefined,
                            password: newUserForm.password,
                            role: newUserForm.role,
                            tier: newUserForm.tier,
                            rewardPoints: Number(newUserForm.rewardPoints || 0),
                          }),
                        });
                        setNewUserForm({
                          name: "",
                          phone: "",
                          email: "",
                          password: "",
                          role: "customer",
                          tier: "Silver Patron",
                          rewardPoints: "0",
                        });
                        setCreateUserOpen(false);
                        setUserFeedback({ ok: "New user saved to database." });
                        await loadAll();
                      } catch (err) {
                        setUserFeedback({
                          error: err instanceof Error ? err.message : "Failed to create user.",
                        });
                      }
                    }}
                    className="devi-card p-5 space-y-3"
                  >
                    <h2 className="font-serif text-lg font-medium">Create &amp; Save User in Database</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <input
                        required
                        placeholder="Full Name *"
                        value={newUserForm.name}
                        onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                      />
                      <input
                        required
                        placeholder="Mobile (10 digits) *"
                        value={newUserForm.phone}
                        onChange={(e) => setNewUserForm({ ...newUserForm, phone: e.target.value })}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                      />
                      <input
                        type="email"
                        placeholder="Email (optional)"
                        value={newUserForm.email}
                        onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                      />
                      <input
                        required
                        type="password"
                        minLength={6}
                        placeholder="Password (min 6 chars) *"
                        value={newUserForm.password}
                        onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                      />
                      <select
                        value={newUserForm.role}
                        onChange={(e) =>
                          setNewUserForm({
                            ...newUserForm,
                            role: e.target.value as "customer" | "admin" | "suspended",
                          })
                        }
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                      >
                        <option value="customer">Customer</option>
                        <option value="admin">Admin</option>
                        <option value="suspended">Suspended</option>
                      </select>
                      <input
                        placeholder="Tier"
                        value={newUserForm.tier}
                        onChange={(e) => setNewUserForm({ ...newUserForm, tier: e.target.value })}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Reward Points"
                        value={newUserForm.rewardPoints}
                        onChange={(e) => setNewUserForm({ ...newUserForm, rewardPoints: e.target.value })}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                      />
                      <button
                        type="submit"
                        className="devi-gold-btn px-4 py-2 rounded-lg font-semibold cursor-pointer"
                      >
                        Create User
                      </button>
                    </div>
                  </form>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {(["all", "customer", "admin", "suspended"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setUserRoleFilter(r)}
                        className={`px-3 py-1.5 rounded-lg border capitalize cursor-pointer ${
                          userRoleFilter === r
                            ? "bg-[#C5A059] text-[#1F1A14] border-[#B0893E] font-semibold"
                            : "bg-white border-[#DED4BE] text-[#4B4237]"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, phone, email, city, PIN..."
                    className="sm:w-72 bg-white border border-[#DED4BE] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#B59149]"
                  />
                </div>

                {managedUser && (
                  <div className="devi-card p-5 space-y-5 border-[#C5A059]">
                    <div className="flex items-center justify-between border-b border-[#EDE6D6] pb-3">
                      <div>
                        <h2 className="font-serif text-xl font-medium">
                          Manage User: {managedUser.name}
                        </h2>
                        <p className="text-[11px] text-[#6E6356]">
                          ID: {managedUser.id} • Joined {managedUser.memberSince} •{" "}
                          {managedUser.panVerified ? `PAN Verified (****${managedUser.panLast4 || ""})` : "PAN Not Added"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingCustomerId(null)}
                        className="text-xs text-[#6E6356] hover:text-[#1F1A14] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-4 h-4" /> Close
                      </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Profile, Role & Password Control */}
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setUserFeedback({});
                          try {
                            await apiFetch(`/admin/customers/${managedUser.id}`, {
                              method: "PATCH",
                              body: JSON.stringify({
                                name: custEditForm.name,
                                email: custEditForm.email.trim() || null,
                                phone: custEditForm.phone,
                                tier: custEditForm.tier,
                                rewardPoints: Number(custEditForm.rewardPoints || 0),
                                role: custEditForm.role,
                                ...(custEditForm.password.trim()
                                  ? { password: custEditForm.password.trim() }
                                  : {}),
                              }),
                            });
                            setCustEditForm((prev) => ({ ...prev, password: "" }));
                            setUserFeedback({ ok: `Saved updates for ${custEditForm.name}.` });
                            await loadAll();
                          } catch (err) {
                            setUserFeedback({
                              error: err instanceof Error ? err.message : "Update failed.",
                            });
                          }
                        }}
                        className="space-y-3 text-xs"
                      >
                        <p className="font-semibold uppercase tracking-wider text-[#8B6D38]">
                          Account &amp; Access Controls
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            required
                            placeholder="Full Name"
                            value={custEditForm.name}
                            onChange={(e) => setCustEditForm({ ...custEditForm, name: e.target.value })}
                            className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                          />
                          <input
                            required
                            placeholder="Phone"
                            value={custEditForm.phone}
                            onChange={(e) => setCustEditForm({ ...custEditForm, phone: e.target.value })}
                            className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                          />
                          <input
                            type="email"
                            placeholder="Email (optional)"
                            value={custEditForm.email}
                            onChange={(e) => setCustEditForm({ ...custEditForm, email: e.target.value })}
                            className="sm:col-span-2 bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                          />
                          <input
                            placeholder="Tier"
                            value={custEditForm.tier}
                            onChange={(e) => setCustEditForm({ ...custEditForm, tier: e.target.value })}
                            className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                          />
                          <input
                            type="number"
                            min={0}
                            placeholder="Reward Points"
                            value={custEditForm.rewardPoints}
                            onChange={(e) =>
                              setCustEditForm({ ...custEditForm, rewardPoints: e.target.value })
                            }
                            className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                          />
                          <select
                            value={custEditForm.role}
                            onChange={(e) =>
                              setCustEditForm({
                                ...custEditForm,
                                role: e.target.value as "customer" | "admin" | "suspended",
                              })
                            }
                            className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                          >
                            <option value="customer">Role: Customer (Active)</option>
                            <option value="admin">Role: Admin</option>
                            <option value="suspended">Role: Suspended (Blocked)</option>
                          </select>
                          <input
                            type="password"
                            minLength={6}
                            placeholder="Reset Password (optional)"
                            value={custEditForm.password}
                            onChange={(e) => setCustEditForm({ ...custEditForm, password: e.target.value })}
                            className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
                          />
                        </div>
                        <button
                          type="submit"
                          className="devi-gold-btn px-4 py-2 rounded-lg font-semibold cursor-pointer"
                        >
                          Save User Changes
                        </button>
                      </form>

                      {/* Saved Delivery Addresses Control */}
                      <div className="space-y-3 text-xs">
                        <p className="font-semibold uppercase tracking-wider text-[#8B6D38]">
                          Saved Delivery Addresses ({managedUser.addresses.length})
                        </p>
                        {managedUser.addresses.length === 0 ? (
                          <p className="text-[#6E6356]">No saved delivery addresses yet.</p>
                        ) : (
                          <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                            {managedUser.addresses.map((a) => (
                              <div
                                key={a.id}
                                className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-lg p-3 flex items-start justify-between gap-2"
                              >
                                <div className="space-y-0.5">
                                  <p className="font-semibold text-[#1F1A14]">
                                    {a.fullName} ({a.phone}){" "}
                                    {a.isDefault && (
                                      <span className="ml-1 px-1.5 py-0.5 rounded bg-[#F5EAD4] text-[#8B6D38] text-[10px]">
                                        Default
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[#4B4237]">{a.line1}</p>
                                  <p className="text-[#4B4237]">
                                    Landmark: {a.line2 || "Missing"} • {a.city}, {a.state} — {a.pincode}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(
                                      `/admin/customers/${managedUser.id}/addresses/${a.id}`,
                                      { method: "DELETE" }
                                    );
                                    await loadAll();
                                  }}
                                  className="text-red-700 hover:bg-red-50 p-1 rounded cursor-pointer"
                                  title="Delete address"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            setUserFeedback({});
                            try {
                              await apiFetch(`/admin/customers/${managedUser.id}/addresses`, {
                                method: "PUT",
                                body: JSON.stringify({
                                  ...userAddrForm,
                                  isDefault: managedUser.addresses.length === 0,
                                }),
                              });
                              setUserAddrForm({
                                fullName: "",
                                phone: "",
                                line1: "",
                                line2: "",
                                city: "",
                                state: "",
                                pincode: "",
                              });
                              setUserFeedback({ ok: "Delivery address added to user." });
                              await loadAll();
                            } catch (err) {
                              setUserFeedback({
                                error: err instanceof Error ? err.message : "Could not save address.",
                              });
                            }
                          }}
                          className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1"
                        >
                          <input
                            required
                            placeholder="Recipient Name *"
                            value={userAddrForm.fullName}
                            onChange={(e) => setUserAddrForm({ ...userAddrForm, fullName: e.target.value })}
                            className="bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                          />
                          <input
                            required
                            placeholder="Mobile *"
                            value={userAddrForm.phone}
                            onChange={(e) => setUserAddrForm({ ...userAddrForm, phone: e.target.value })}
                            className="bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                          />
                          <input
                            required
                            placeholder="Address Line 1 *"
                            value={userAddrForm.line1}
                            onChange={(e) => setUserAddrForm({ ...userAddrForm, line1: e.target.value })}
                            className="sm:col-span-2 bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                          />
                          <input
                            required
                            placeholder="Nearest Landmark *"
                            value={userAddrForm.line2}
                            onChange={(e) => setUserAddrForm({ ...userAddrForm, line2: e.target.value })}
                            className="sm:col-span-2 bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                          />
                          <input
                            required
                            placeholder="City *"
                            value={userAddrForm.city}
                            onChange={(e) => setUserAddrForm({ ...userAddrForm, city: e.target.value })}
                            className="bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                          />
                          <input
                            required
                            placeholder="State *"
                            value={userAddrForm.state}
                            onChange={(e) => setUserAddrForm({ ...userAddrForm, state: e.target.value })}
                            className="bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                          />
                          <input
                            required
                            maxLength={6}
                            placeholder="6-digit PIN *"
                            value={userAddrForm.pincode}
                            onChange={(e) => setUserAddrForm({ ...userAddrForm, pincode: e.target.value })}
                            className="bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded bg-[#EBE2CF] border border-[#D4C3A3] font-semibold text-[#5B4721] cursor-pointer"
                          >
                            + Add Address
                          </button>
                        </form>
                      </div>
                    </div>
                  </div>
                )}

                <div className="devi-card overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#EDE6D6] bg-[#FAF7F0] font-semibold">
                      <tr>
                        <th className="p-4">User</th>
                        <th className="p-4">Contact &amp; Addresses</th>
                        <th className="p-4">Role</th>
                        <th className="p-4">Tier &amp; Rewards</th>
                        <th className="p-4">Orders</th>
                        <th className="p-4">Lifetime Spend</th>
                        <th className="p-4 text-right">Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0E9D8]">
                      {filteredUsers.map((c) => {
                        const isSelf = c.id === user.id;
                        const defAddr = c.addresses[0];
                        return (
                          <tr key={c.id} className="align-top">
                            <td className="p-4">
                              <p className="font-semibold text-[#1F1A14]">{c.name}</p>
                              <p className="text-[11px] text-[#6E6356]">{c.email || "No email"}</p>
                            </td>
                            <td className="p-4 space-y-0.5">
                              <p className="font-medium">{c.phone}</p>
                              <p className="text-[11px] text-[#6E6356]">
                                {c.addresses.length > 0 && defAddr
                                  ? `${c.addresses.length} addr • ${defAddr.city} (${defAddr.pincode})${
                                      defAddr.line2 ? ` • ${defAddr.line2}` : ""
                                    }`
                                  : "No saved address"}
                              </p>
                            </td>
                            <td className="p-4">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                  c.role === "admin"
                                    ? "bg-[#F5EAD4] text-[#8B6D38]"
                                    : c.role === "suspended"
                                      ? "bg-red-100 text-red-700"
                                      : "bg-[#E6F3EA] text-[#216B42]"
                                }`}
                              >
                                {c.role}
                              </span>
                            </td>
                            <td className="p-4">
                              <p className="font-medium">{c.tier}</p>
                              <p className="text-[11px] text-[#6E6356]">{c.rewardPoints} pts</p>
                            </td>
                            <td className="p-4">{c.ordersCount}</td>
                            <td className="p-4 font-semibold">{formatINR(c.lifetimeSpend)}</td>
                            <td className="p-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUserFeedback({});
                                    setEditingCustomerId(c.id);
                                    setCustEditForm({
                                      name: c.name,
                                      email: c.email || "",
                                      phone: c.phone,
                                      tier: c.tier,
                                      rewardPoints: String(c.rewardPoints),
                                      role: c.role,
                                      password: "",
                                    });
                                    setUserAddrForm({
                                      fullName: c.name,
                                      phone: c.phone,
                                      line1: "",
                                      line2: "",
                                      city: "",
                                      state: "",
                                      pincode: "",
                                    });
                                  }}
                                  className="px-2.5 py-1 rounded border border-[#D4C3A3] inline-flex items-center gap-1 cursor-pointer hover:bg-[#FAF6EC]"
                                >
                                  <Pencil className="w-3 h-3" /> Manage
                                </button>
                                {!isSelf && c.role !== "admin" && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setUserFeedback({});
                                      const nextRole =
                                        c.role === "suspended" ? "customer" : "suspended";
                                      await apiFetch(`/admin/customers/${c.id}`, {
                                        method: "PATCH",
                                        body: JSON.stringify({ role: nextRole }),
                                      });
                                      setUserFeedback({
                                        ok:
                                          nextRole === "suspended"
                                            ? `${c.name} has been suspended.`
                                            : `${c.name} has been reactivated.`,
                                      });
                                      await loadAll();
                                    }}
                                    className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                                      c.role === "suspended"
                                        ? "border-[#BFE0CA] bg-[#E6F3EA] text-[#216B42]"
                                        : "border-amber-200 bg-amber-50 text-amber-800"
                                    }`}
                                  >
                                    {c.role === "suspended" ? "Activate" : "Suspend"}
                                  </button>
                                )}
                                {!isSelf && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!window.confirm(`Delete user "${c.name}" and their data?`)) {
                                        return;
                                      }
                                      setUserFeedback({});
                                      await apiFetch(`/admin/customers/${c.id}`, {
                                        method: "DELETE",
                                      });
                                      if (editingCustomerId === c.id) {
                                        setEditingCustomerId(null);
                                      }
                                      setUserFeedback({ ok: `Deleted user ${c.name}.` });
                                      await loadAll();
                                    }}
                                    className="p-1.5 rounded text-red-700 hover:bg-red-50 cursor-pointer"
                                    title="Delete user"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {section === "promotions" && (
            <div className="space-y-6">
              <h1 className="font-serif text-3xl font-medium">
                Promotions &amp; Coupon Engine
              </h1>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch("/admin/coupons", {
                    method: "POST",
                    body: JSON.stringify({
                      code: newCoupon.code,
                      discountType: newCoupon.discountType,
                      discountValue: Number(newCoupon.discountValue),
                      minOrderAmount: Number(newCoupon.minOrderAmount),
                      description: newCoupon.description || "Atelier Privilege",
                    }),
                  });
                  setNewCoupon({
                    code: "",
                    discountType: "flat",
                    discountValue: "300",
                    minOrderAmount: "2000",
                    description: "",
                  });
                  await loadAll();
                }}
                className="devi-card p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
              >
                <input
                  required
                  placeholder="CODE (e.g. ROYAL15)"
                  value={newCoupon.code}
                  onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })}
                  className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs uppercase"
                />
                <select
                  value={newCoupon.discountType}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, discountType: e.target.value })
                  }
                  className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                >
                  <option value="flat">Flat ₹ Off</option>
                  <option value="percent">% Discount</option>
                  <option value="making_waiver">Craftsmanship Charge Waiver</option>
                </select>
                <input
                  type="number"
                  placeholder="Value"
                  value={newCoupon.discountValue}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, discountValue: e.target.value })
                  }
                  className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  placeholder="Min Order ₹"
                  value={newCoupon.minOrderAmount}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, minOrderAmount: e.target.value })
                  }
                  className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                />
                <input
                  placeholder="Description"
                  value={newCoupon.description}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, description: e.target.value })
                  }
                  className="bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="devi-gold-btn py-2 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Create Coupon
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {coupons.map((cp) => (
                  <div key={cp.id} className="devi-card p-5 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-sm text-[#8B6D38]">{cp.code}</p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/admin/coupons/${cp.id}`, {
                              method: "PATCH",
                              body: JSON.stringify({ isActive: !cp.isActive }),
                            });
                            await loadAll();
                          }}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                            cp.isActive
                              ? "bg-[#E6F3EA] text-[#216B42]"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {cp.isActive ? "Active" : "Paused"}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/admin/coupons/${cp.id}`, {
                              method: "DELETE",
                            });
                            await loadAll();
                          }}
                          className="p-1 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                          title="Delete Coupon"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[#4B4237]">{cp.description}</p>
                    <p className="text-[#6E6356]">
                      Discount: {cp.discountType === "percent" ? `${cp.discountValue}%` : formatINR(cp.discountValue)} • Min order: {formatINR(cp.minOrderAmount)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "analytics" && (
            <ReportsDashboard
              dark={darkMode}
              liveTotalSalesMtd={overview?.kpis.totalSalesMtd || 0}
              liveAvgOrderValue={overview?.kpis.averageOrderValue || 0}
              salesByCategory={overview?.salesByCategory || []}
              totalOrdersCount={adminOrders.length}
              rtoRatePercent={returnsMetrics.rtoRatePercent}
              onExportCsvToast={(text, onUndo) =>
                showFloatingToast(text, { onUndo })
              }
            />
          )}

          {section === "returns" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-serif text-3xl font-medium">
                    Returns &amp; RTO Management
                  </h1>
                  <p className="text-xs text-[#6E6356] mt-0.5">
                    Approve customer reverse pickups, generate return AWBs, and monitor Return-to-Origin (RTO) shipments.
                  </p>
                </div>
                <div className="inline-flex p-1 bg-[#EFE8DA] border border-[#DED4BE] rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setReturnsSubTab("requests")}
                    className={`px-3.5 py-2 rounded-lg cursor-pointer ${
                      returnsSubTab === "requests"
                        ? "bg-white text-[#1F1A14] shadow-xs"
                        : "text-[#5B5044]"
                    }`}
                  >
                    Return Requests ({returnsList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReturnsSubTab("rto")}
                    className={`px-3.5 py-2 rounded-lg cursor-pointer ${
                      returnsSubTab === "rto"
                        ? "bg-white text-[#1F1A14] shadow-xs"
                        : "text-[#5B5044]"
                    }`}
                  >
                    RTO Orders ({rtoOrders.length})
                  </button>
                </div>
              </div>

              {/* Metrics Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="devi-card p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6356]">
                    Pending Return Requests
                  </p>
                  <p className="text-2xl font-bold text-[#8B6D38] mt-1">
                    {returnsMetrics.pendingReturns}
                  </p>
                </div>
                <div className="devi-card p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6356]">
                    Total Returns Logged
                  </p>
                  <p className="text-2xl font-bold text-[#1F1A14] mt-1">
                    {returnsMetrics.totalReturns}
                  </p>
                </div>
                <div className="devi-card p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6356]">
                    Total RTO Shipments
                  </p>
                  <p className="text-2xl font-bold text-amber-800 mt-1">
                    {returnsMetrics.rtoCount}
                  </p>
                </div>
                <div className="devi-card p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6356]">
                    RTO Rate
                  </p>
                  <p className="text-2xl font-bold text-[#1F1A14] mt-1">
                    {returnsMetrics.rtoRatePercent}%
                    <span className="text-xs font-normal text-[#6E6356] ml-1.5">
                      ({returnsMetrics.rtoCount}/{returnsMetrics.totalShippedCount})
                    </span>
                  </p>
                </div>
              </div>

              {returnsSubTab === "requests" ? (
                <div className="space-y-3">
                  {returnsList.length === 0 ? (
                    <div className="devi-card p-10 text-center text-sm text-[#6E6356]">
                      No return or reverse-pickup requests have been submitted yet.
                    </div>
                  ) : (
                    returnsList.map((rr) => (
                      <div
                        key={rr.id}
                        className="devi-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-[#1F1A14]">
                              {rr.order.orderNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#EFE4CE] text-[#7E6330] font-semibold uppercase text-[10px]">
                              {rr.type}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full font-semibold text-[10px] ${
                                rr.status === "REJECTED"
                                  ? "bg-red-100 text-red-800"
                                  : rr.status === "RETURNED"
                                    ? "bg-[#E6F3EA] text-[#216B42]"
                                    : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {rr.status}
                            </span>
                          </div>
                          <p className="text-[#4B4237]">
                            <strong>Customer:</strong> {rr.user.name} ({rr.user.phone}) •{" "}
                            <strong>Amount:</strong> {formatINR(rr.order.totalAmount)}
                          </p>
                          <p className="text-[#1F1A14]">
                            <strong>Reason:</strong> {rr.reason}
                          </p>
                          {rr.reverseAwbNumber && (
                            <p className="text-[#216B42] font-medium">
                              Reverse AWB: <span className="font-mono font-bold">{rr.reverseAwbNumber}</span> ({rr.reverseCourierName})
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {(rr.status === "REQUESTED" || rr.status === "Under Review") && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleApproveReturn(rr.id)}
                                className="devi-gold-btn px-3.5 py-2 rounded-lg font-semibold cursor-pointer"
                              >
                                Approve &amp; Reverse Pickup
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRejectReturn(rr.id)}
                                className="px-3.5 py-2 rounded-lg border border-red-300 text-red-700 bg-white hover:bg-red-50 font-semibold cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {rr.reverseLabelUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleOpenShippingLabel(
                                  rr.reverseLabelUrl!,
                                  `REV-${rr.order.orderNumber.replace("#", "")}`
                                )
                              }
                              className="px-3.5 py-2 rounded-lg border border-[#C5A059] bg-[#FAF6EC] text-[#7E6330] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" /> Reverse Label
                            </button>
                          )}
                          {rr.status === "REVERSE_PICKUP_SCHEDULED" && (
                            <button
                              type="button"
                              onClick={() => void handleMarkReturned(rr.id)}
                              className="px-3.5 py-2 rounded-lg border border-[#216B42] bg-[#E6F3EA] text-[#216B42] font-semibold cursor-pointer"
                            >
                              Mark Returned
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {rtoOrders.length === 0 ? (
                    <div className="devi-card p-10 text-center text-sm text-[#6E6356]">
                      Zero Return-to-Origin (RTO) flagged shipments currently.
                    </div>
                  ) : (
                    rtoOrders.map((ro) => (
                      <div
                        key={ro.id}
                        className="devi-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm">{ro.orderNumber}</span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                              {ro.shippingStatus}
                            </span>
                            <span className="font-semibold text-[#8B6D38]">
                              {formatINR(ro.totalAmount)} ({ro.paymentMethod})
                            </span>
                          </div>
                          <p className="text-[#4B4237]">
                            Customer: {ro.user.name} ({ro.user.phone}) • AWB:{" "}
                            <span className="font-mono font-bold">{ro.awbNumber}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleSyncOrderTracking(ro.id)}
                            className="px-3.5 py-2 rounded-lg border border-[#DED4BE] bg-white hover:bg-[#FAF7F0] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5 text-[#8B6D38]" /> Refresh Scan
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {section === "settings" && <StorefrontEditorSection />}
          </AnimatePresence>
      </main>

      {/* Feature 1: Generate AWB & Label Modal (with optional Weight & Box Dimensions) */}
      {shipModalOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setShipModalOrder(null)}
        >
          <form
            onSubmit={handleConfirmGenerateAwb}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold">
                Generate AWB &amp; Shipping Label
              </h3>
              <button
                type="button"
                onClick={() => setShipModalOrder(null)}
                className="cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#5B5044]">
              Order <strong>{shipModalOrder.orderNumber}</strong> • Default jewelry box dimensions (10×10×5 cm, 150g) can be adjusted below.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#4B4237]">Weight (grams)</span>
                <input
                  type="number"
                  min={50}
                  max={25000}
                  value={shipForm.weightGrams}
                  onChange={(e) =>
                    setShipForm({ ...shipForm, weightGrams: e.target.value })
                  }
                  className="w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#4B4237]">Length (cm)</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={shipForm.lengthCm}
                  onChange={(e) =>
                    setShipForm({ ...shipForm, lengthCm: e.target.value })
                  }
                  className="w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#4B4237]">Breadth (cm)</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={shipForm.breadthCm}
                  onChange={(e) =>
                    setShipForm({ ...shipForm, breadthCm: e.target.value })
                  }
                  className="w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#4B4237]">Height (cm)</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={shipForm.heightCm}
                  onChange={(e) =>
                    setShipForm({ ...shipForm, heightCm: e.target.value })
                  }
                  className="w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShipModalOrder(null)}
                className="px-4 py-2 rounded-lg border border-[#DED4BE] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={shipBusy}
                className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {shipBusy ? "Generating..." : "Create AWB & Label"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Feature 5: Bulk Schedule Courier Pickup Modal */}
      {pickupModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setPickupModalOpen(false)}
        >
          <form
            onSubmit={handleScheduleBulkPickup}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-2xl max-w-sm w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold">
                Schedule Courier Pickup
              </h3>
              <button
                type="button"
                onClick={() => setPickupModalOpen(false)}
                className="cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#5B5044]">
              Scheduling pickup for <strong>{selectedPickupOrderIds.length}</strong>{" "}
              AWB-assigned parcel(s).
            </p>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[#4B4237]">Pickup Date</span>
              <input
                type="date"
                required
                value={pickupDateInput}
                onChange={(e) => setPickupDateInput(e.target.value)}
                className="w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPickupModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#DED4BE] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pickupBusy}
                className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {pickupBusy ? "Scheduling..." : "Confirm Pickup"}
              </button>
            </div>
          </form>
        </div>
      )}

      <Toast toast={floatingToast} onDismiss={() => setFloatingToast(null)} />

      {toastMsg && !floatingToast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2 border ${
            toastMsg.type === "error"
              ? "bg-red-50 text-red-800 border-red-300"
              : "bg-[#1F1A14] text-[#FAF7F0] border-[#C5A059]"
          }`}
        >
          {toastMsg.type === "ok" && <CheckCircle2 className="w-4 h-4 text-[#C5A059]" />}
          <span>{toastMsg.text}</span>
        </div>
      )}

      <ProductEditorModal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        product={editingProduct}
        categories={categories}
        onSaved={loadAll}
      />

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 xl:hidden bg-black/45 backdrop-blur-xs flex"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-[#F5EFE2] border-r border-[#E6DEC8] flex flex-col justify-between p-5 overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <Link
                  href="/"
                  onClick={() => setMobileNavOpen(false)}
                  className="block"
                >
                  <DeviLogo subtitle="ADMIN PORTAL" compact />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close admin menu"
                  className="p-1.5 rounded-lg hover:bg-[#EFE4CE] text-[#3A3127] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.key;
                  return (
                    <button
                      key={`drawer-${item.key}`}
                      type="button"
                      onClick={() => {
                        setSection(item.key);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-[13px] transition-colors cursor-pointer ${
                        active
                          ? "bg-[#EFE4CE] text-[#7E6330] font-semibold border border-[#E0CEAB]"
                          : "text-[#3A3127] hover:bg-[#EFE8D8]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4 text-[#8B6D38]" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge && (
                        <span className="px-2 py-0.5 rounded-full bg-[#E6DAC2] text-[#6E5629] text-[10.5px] font-bold">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <Link
                href="/"
                onClick={() => setMobileNavOpen(false)}
                className="block w-full text-center px-3.5 py-2 rounded-lg border border-[#D4B980] bg-white text-xs font-semibold text-[#7E6330]"
              >
                View Live Storefront →
              </Link>
            </div>

            <div className="pt-4 mt-4 border-t border-[#E2D8C3] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src={user?.avatarUrl || "/images/avatar-vikram.jpg"}
                  alt={user?.name || "Atelier Mode"}
                  className="w-8 h-8 rounded-full object-cover border border-[#D4B980]"
                />
                <div className="leading-tight">
                  <p className="text-[11.5px] font-semibold">{user?.name || "Admin"}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      logout().then(() => router.push("/"));
                    }}
                    className="text-[11px] text-[#6E6356] hover:text-[#1F1A14] cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              </div>
              <LogOut className="w-4 h-4 text-[#6E6356]" />
            </div>
          </aside>
        </div>
      )}

      {profileModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-[#FBF8F1] border border-[#D4B980] shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E2D8C3] flex items-center justify-between bg-white">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#1F1A14]">
                  Edit Admin Profile
                </h2>
                <p className="text-xs text-[#6E6356]">
                  Update display name, title, email, and avatar
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#EFE7D6] text-[#4B4237]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
              {profileError && (
                <div className="px-3.5 py-2.5 rounded-lg bg-[#FDF1EB] border border-[#E5B8A5] text-xs text-[#9C3E18] font-medium">
                  {profileError}
                </div>
              )}

              <div className="flex items-center gap-4">
                <img
                  src={profileForm.avatarUrl || "/images/avatar-vikram.jpg"}
                  alt={profileForm.name || "Admin Avatar"}
                  className="w-16 h-16 rounded-full object-cover border-2 border-[#D4B980]"
                />
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#D4B980] bg-white hover:bg-[#F5EFE2] text-xs font-semibold text-[#1F1A14] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#8E6F36]" />
                  <span>{profileUploading ? "Uploading..." : "Upload Photo"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    disabled={profileUploading}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4B4237] mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-lg bg-white border border-[#D7CBB3] text-sm text-[#1F1A14] focus:outline-none focus:border-[#A8833E]"
                  placeholder="Enter admin display name"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4B4237] mb-1">
                  Role / Title
                </label>
                <input
                  type="text"
                  value={profileForm.tier}
                  onChange={(e) =>
                    setProfileForm((prev) => ({ ...prev, tier: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-lg bg-white border border-[#D7CBB3] text-sm text-[#1F1A14] focus:outline-none focus:border-[#A8833E]"
                  placeholder="e.g. Store Manager"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4B4237] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) =>
                    setProfileForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-lg bg-white border border-[#D7CBB3] text-sm text-[#1F1A14] focus:outline-none focus:border-[#A8833E]"
                  placeholder="kk@devi.com"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4B4237] mb-1">
                  Avatar URL
                </label>
                <input
                  type="text"
                  value={profileForm.avatarUrl}
                  onChange={(e) =>
                    setProfileForm((prev) => ({
                      ...prev,
                      avatarUrl: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-lg bg-white border border-[#D7CBB3] text-xs text-[#1F1A14] focus:outline-none focus:border-[#A8833E]"
                  placeholder="/images/avatar-vikram.jpg"
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileModalOpen(false);
                    logout().then(() => router.push("/"));
                  }}
                  className="px-3 py-2 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-[#D7CBB3] bg-white hover:bg-[#F5EFE2] text-xs font-semibold text-[#4B4237]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={profileSaving || profileUploading}
                    className="px-4 py-2 rounded-lg bg-[#C5A059] hover:bg-[#B28D46] disabled:opacity-60 text-xs font-bold text-[#1F1A14]"
                  >
                    {profileSaving ? "Saving..." : "Save Profile"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
