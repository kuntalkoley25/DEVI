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
  Briefcase,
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
  Calendar,
  CheckCheck,
  RefreshCw,
  Menu,
} from "lucide-react";
import { DeviLogo } from "@/components/DeviLogo";
import {
  ProductEditorModal,
  EditableCategory,
  EditableProduct,
} from "@/components/admin/ProductEditorModal";
import { StorefrontEditorSection } from "@/components/admin/StorefrontEditorSection";
import { apiFetch, formatINR } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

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

interface AdminOrder {
  id: string;
  orderNumber: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  user: { name: string; phone: string };
  shipments: Array<{
    awbCode: string | null;
    courierName: string | null;
    status: string;
    statusDetail?: string | null;
    estimatedDelivery?: string | null;
  }>;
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

interface AdminCustomer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  tier: string;
  rewardPoints: number;
  panVerified: boolean;
  ordersCount: number;
  lifetimeSpend: number;
}

interface AdminAppointment {
  id: string;
  customerName: string;
  customerPhone: string;
  atelierCity: string;
  preferredDate: string;
  notes: string | null;
  status: string;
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
  | "catalog"
  | "customers"
  | "analytics"
  | "bespoke"
  | "promotions"
  | "settings";

export default function AdminPortalPage() {
  const { user, loading: authLoading, logout, refreshUser } = useAuth();
  const router = useRouter();

  const [section, setSection] = useState<AdminSection>("overview");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [adminOrders, setAdminOrders] = useState<AdminOrder[]>([]);
  const [adminProducts, setAdminProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<EditableCategory[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [appointments, setAppointments] = useState<AdminAppointment[]>([]);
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
    tier: "",
    rewardPoints: "0",
  });

  const [newCoupon, setNewCoupon] = useState({
    code: "",
    discountType: "flat",
    discountValue: "300",
    minOrderAmount: "2000",
    description: "",
  });

  const loadAll = useCallback(async () => {
    if (!user || user.role !== "admin") return;
    const [ov, ords, prods, cats, custs, appts, coups] = await Promise.all([
      apiFetch<OverviewData>("/admin/overview"),
      apiFetch<{ orders: AdminOrder[] }>("/admin/orders"),
      apiFetch<{ products: AdminProduct[] }>("/admin/products"),
      apiFetch<{ categories: EditableCategory[] }>("/admin/categories"),
      apiFetch<{ customers: AdminCustomer[] }>("/admin/customers"),
      apiFetch<{ appointments: AdminAppointment[] }>("/admin/appointments"),
      apiFetch<{ coupons: AdminCoupon[] }>("/admin/coupons"),
    ]);
    setOverview(ov);
    setAdminOrders(ords.orders);
    setAdminProducts(prods.products);
    setCategories(cats.categories);
    setCustomers(custs.customers);
    setAppointments(appts.appointments);
    setCoupons(coups.coupons);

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
      kind: "order" | "stock" | "appointment";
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

    appointments
      .filter((a) => !["completed", "cancelled"].includes(a.status.toLowerCase()))
      .slice(0, 5)
      .forEach((a) => {
        items.push({
          id: `appt-${a.id}-${a.status}`,
          title: `Atelier Visit: ${a.customerName}`,
          detail: `${a.atelierCity} · ${new Date(a.preferredDate).toLocaleDateString(
            "en-IN",
            { day: "numeric", month: "short" }
          )}`,
          section: "bespoke",
          kind: "appointment",
          tag: a.status,
        });
      });

    return items;
  }, [adminOrders, overview, appointments]);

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

  const handleDispatchShiprocket = async (orderId: string) => {
    await apiFetch(`/admin/orders/${orderId}/ship`, { method: "POST" });
    await loadAll();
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

  const navItems: Array<{
    key: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }> = [
    { key: "overview", label: "Dashboard Overview", icon: Home },
    { key: "orders", label: "Orders", icon: ShoppingCart, badge: "42" },
    { key: "catalog", label: "Catalog & Inventory", icon: Box },
    { key: "customers", label: "Customers & CRM", icon: Users },
    { key: "analytics", label: "Sales & Analytics", icon: BarChart2 },
    { key: "bespoke", label: "Bespoke Orders", icon: Briefcase },
    { key: "promotions", label: "Promotions & Events", icon: Megaphone },
    { key: "settings", label: "Store Settings", icon: Settings },
  ];

  // SVG Chart calculations for Revenue & Sales Trend
  const trend = overview?.revenueTrend || [];
  const maxTrend = Math.max(...trend.map((t) => t.sales), 200000);
  const svgW = 580;
  const svgH = 210;
  const padX = 24;
  const padY = 18;
  const toX = (idx: number) =>
    padX + (idx / Math.max(1, trend.length - 1)) * (svgW - padX * 2);
  const toY = (val: number) =>
    svgH - padY - (val / maxTrend) * (svgH - padY * 2);

  const salesPath = trend
    .map((pt, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(pt.sales).toFixed(1)}`)
    .join(" ");
  const festivePath = trend
    .map((pt, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(pt.festive).toFixed(1)}`)
    .join(" ");

  return (
    <div className="min-h-screen flex bg-[#FAF7F0] text-[#1F1A14]">
      {/* Fixed Left Sidebar matching Screenshot 2 */}
      <aside className="w-64 shrink-0 bg-[#F5EFE2] border-r border-[#E6DEC8] hidden md:flex flex-col justify-between p-5">
        <div className="space-y-6">
          <Link href="/" className="block px-1">
            <DeviLogo subtitle="ADMIN PORTAL" compact />
          </Link>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSection(item.key)}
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
        </div>

        <div className="pt-4 border-t border-[#E2D8C3] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={user?.avatarUrl || "/images/avatar-vikram.jpg"}
              alt={user?.name || "Atelier Mode"}
              className="w-8 h-8 rounded-full object-cover border border-[#D4B980]"
            />
            <div className="leading-tight">
              <p className="text-[11.5px] font-semibold">Atelier Mode • v2.4</p>
              <button
                type="button"
                onClick={() => {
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

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar matching Screenshot 2 */}
        <header className="h-16 bg-[#FAF7F0] border-b border-[#E6DEC8] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="md:hidden p-2 -ml-1 rounded-lg hover:bg-[#EFE7D6] text-[#3A3127] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center bg-white border border-[#DED4BE] rounded-lg px-2.5 sm:px-3.5 py-2 w-full max-w-md min-w-0">
              <Search className="w-4 h-4 text-[#7C7163] mr-2 shrink-0" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search orders, inventory, clients..."
                className="w-full min-w-0 text-xs bg-transparent focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-5 shrink-0">
            <span className="hidden lg:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E6F3EA] text-[#216B42] text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#2E8B57]" />
              <span>Store Online</span>
            </span>

            <div className="relative" ref={notifContainerRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Open notifications"
                className="relative p-1.5 rounded-lg hover:bg-[#EFE7D6] transition-colors text-[#4B4237] cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-[#C5A059] text-[9.5px] font-bold text-[#1F1A14]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute -right-11 sm:right-0 mt-2 w-[min(calc(100vw-1.5rem),24rem)] rounded-xl bg-white border border-[#D4B980] shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 bg-[#FBF8F1] border-b border-[#E2D8C3] flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-[#1F1A14]">Notifications</p>
                      <p className="text-[11px] text-[#6E6356]">
                        {unreadCount} unread · {notifications.length} total alerts
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => loadAll().catch(() => {})}
                        title="Refresh notifications"
                        className="p-1.5 rounded-lg hover:bg-[#EFE7D6] text-[#4B4237]"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotifsRead}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EFE7D6] hover:bg-[#E4D8BE] text-[11px] font-semibold text-[#1F1A14]"
                        >
                          <CheckCheck className="w-3 h-3" />
                          <span>Mark all read</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-[#F0E8D8]">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center">
                        <CheckCircle2 className="w-7 h-7 text-[#2E8B57] mx-auto mb-2" />
                        <p className="text-xs font-semibold text-[#1F1A14]">All caught up</p>
                        <p className="text-[11px] text-[#6E6356] mt-0.5">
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
                            className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-[#FAF6ED] ${
                              isUnread ? "bg-[#FBF8F1]" : "bg-white opacity-80"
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
                              ) : n.kind === "order" ? (
                                <ShoppingCart className="w-4 h-4" />
                              ) : (
                                <Calendar className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-bold text-[#1F1A14] truncate">
                                  {n.title}
                                </p>
                                <span className="text-[10px] font-medium text-[#8C7E6A] shrink-0">
                                  {n.tag}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#6E6356] mt-0.5 truncate">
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
              )}
            </div>

            <button
              type="button"
              onClick={openProfileModal}
              title="Click to edit admin profile"
              className="flex items-center gap-2.5 rounded-xl px-2 py-1 hover:bg-[#EFE7D6] transition-colors text-left group"
            >
              <img
                src={user?.avatarUrl || "/images/avatar-vikram.jpg"}
                alt={user?.name || "Admin"}
                className="w-9 h-9 rounded-full object-cover border border-[#D4B980]"
              />
              <div className="hidden sm:block leading-tight">
                <p className="text-xs font-bold text-[#1F1A14] flex items-center gap-1.5">
                  <span>{user?.name || "Vikram Mehta"}</span>
                  <Pencil className="w-3 h-3 text-[#8E6F36] opacity-70 group-hover:opacity-100" />
                </p>
                <p className="text-[11px] text-[#6E6356]">
                  {user?.tier || "Store Manager"}
                </p>
              </div>
            </button>
          </div>
        </header>

        {/* Mobile Section Pills */}
        <div className="md:hidden flex gap-2 overflow-x-auto px-4 py-2 border-b border-[#E6DEC8] bg-[#F5EFE2]">
          {navItems.map((n) => (
            <button
              key={n.key}
              type="button"
              onClick={() => setSection(n.key)}
              className={`px-3 py-1.5 rounded-full text-xs shrink-0 ${
                section === n.key
                  ? "bg-[#C5A059] text-[#1F1A14] font-semibold"
                  : "bg-white border border-[#DED4BE]"
              }`}
            >
              {n.label}
            </button>
          ))}
        </div>

        <main className="flex-1 p-3.5 sm:p-6 space-y-5 sm:space-y-6 max-w-[1320px] w-full mx-auto">
          {section === "overview" && overview && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
                <h1 className="font-serif text-2xl sm:text-3xl font-medium">
                  Store Overview &amp; Analytics
                </h1>
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#DED4BE] text-xs font-medium">
                    <span>Dec 1 – Dec 13, 2026</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </div>
                  <button
                    type="button"
                    onClick={handleExportReport}
                    className="devi-gold-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Report</span>
                  </button>
                </div>
              </div>

              {/* 4 KPI Cards matching Screenshot 2 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="devi-card p-5 space-y-1">
                  <p className="text-[11px] font-semibold tracking-wider text-[#6E6356] uppercase">
                    TOTAL SALES (MTD)
                  </p>
                  <div className="flex items-center justify-between">
                    <p className="text-2xl font-bold">
                      {formatINR(overview.kpis.totalSalesMtd)}
                    </p>
                    <svg width="46" height="22" viewBox="0 0 46 22" fill="none">
                      <path
                        d="M2 18L12 13L21 15L32 7L44 3"
                        stroke="#C5A059"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <p className="text-xs text-[#2E8B57] font-medium">
                    +{overview.kpis.growthPct}%{" "}
                    <span className="text-[#6E6356] font-normal">vs last month</span>
                  </p>
                </div>

                <div className="devi-card p-5 space-y-1">
                  <p className="text-[11px] font-semibold tracking-wider text-[#6E6356] uppercase">
                    ACTIVE ORDERS
                  </p>
                  <p className="text-2xl font-bold">
                    {overview.kpis.activeOrdersCount} Orders
                  </p>
                  <p className="text-xs text-[#6E6356]">
                    {overview.kpis.pendingCount} Pending • {overview.kpis.processingCount} Processing
                  </p>
                </div>

                <div className="devi-card p-5 space-y-1">
                  <p className="text-[11px] font-semibold tracking-wider text-[#6E6356] uppercase">
                    AVERAGE ORDER VALUE
                  </p>
                  <p className="text-2xl font-bold">
                    {formatINR(overview.kpis.averageOrderValue)}
                  </p>
                  <p className="text-xs text-[#6E6356]">High-ticket bridal orders</p>
                </div>

                <div className="devi-card p-5 space-y-1">
                  <p className="text-[11px] font-semibold tracking-wider text-[#6E6356] uppercase">
                    LIVE VISITORS
                  </p>
                  <p className="text-2xl font-bold">
                    {overview.kpis.liveVisitors} Active
                  </p>
                  <p className="text-xs text-[#6E6356]">
                    {overview.kpis.inCheckoutVisitors} in Checkout
                  </p>
                </div>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Revenue & Sales Trend */}
                <div className="lg:col-span-8 devi-card p-4 sm:p-6 space-y-4 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[16px] font-bold">Revenue &amp; Sales Trend</h2>
                    <div className="flex items-center gap-4 text-xs text-[#5B5044]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#B8934A]" />
                        Sales
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#A69B8A]" />
                        Wedding / Festive Season
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#FAF7F0] border border-[#EDE6D6] rounded-xl p-3 sm:p-4 overflow-x-auto">
                    <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-40 sm:h-52 overflow-visible min-w-[300px]">
                      {[0.25, 0.5, 0.75, 1].map((g) => (
                        <line
                          key={g}
                          x1={padX}
                          x2={svgW - padX}
                          y1={svgH - padY - g * (svgH - padY * 2)}
                          y2={svgH - padY - g * (svgH - padY * 2)}
                          stroke="#E8E0CF"
                          strokeWidth="1"
                        />
                      ))}
                      <path
                        d={festivePath}
                        fill="none"
                        stroke="#A69B8A"
                        strokeWidth="2.2"
                      />
                      <path
                        d={salesPath}
                        fill="none"
                        stroke="#B8934A"
                        strokeWidth="2.6"
                      />
                      {trend.length > 0 && (
                        <>
                          <circle
                            cx={toX(trend.length - 1)}
                            cy={toY(trend[trend.length - 1].sales)}
                            r="4.5"
                            fill="#B8934A"
                          />
                          <circle
                            cx={toX(trend.length - 1)}
                            cy={toY(trend[trend.length - 1].festive)}
                            r="4.5"
                            fill="#A69B8A"
                          />
                        </>
                      )}
                    </svg>
                    <div className="flex justify-between text-[11px] text-[#6E6356] px-2 pt-1">
                      {trend.map((pt) => (
                        <span key={pt.label}>{pt.label}</span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sales by Category Donut */}
                <div className="lg:col-span-4 devi-card p-6 space-y-5">
                  <h2 className="text-[16px] font-bold">Sales by Category</h2>
                  <div className="flex justify-center">
                    <svg width="168" height="168" viewBox="0 0 168 168">
                      {(() => {
                        let offset = 0;
                        const r = 56;
                        const c = 2 * Math.PI * r;
                        return overview.salesByCategory.map((cat) => {
                          const dash = (cat.percentage / 100) * c;
                          const seg = (
                            <circle
                              key={cat.name}
                              cx="84"
                              cy="84"
                              r={r}
                              fill="transparent"
                              stroke={cat.color}
                              strokeWidth="28"
                              strokeDasharray={`${dash - 2} ${c}`}
                              strokeDashoffset={-offset}
                              transform="rotate(-90 84 84)"
                            />
                          );
                          offset += dash;
                          return seg;
                        });
                      })()}
                    </svg>
                  </div>
                  <div className="space-y-2 text-xs">
                    {overview.salesByCategory.map((cat) => (
                      <div key={cat.name} className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-[#3A3127]">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          {cat.name}
                        </span>
                        <span className="font-semibold">{cat.percentage}%</span>
                      </div>
                    ))}
                  </div>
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

                    <div className="pt-2">
                      <p className="font-bold text-[#1F1A14]">Consultation</p>
                      <p className="text-[#6E6356] mt-0.5">
                        {overview.alerts.bridalAppointmentsToday} Bridal Appointments Today
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Orders & Fulfillment Desk (PRD §3.2) */}
          {section === "orders" && (
            <div className="space-y-5">
              <h1 className="font-serif text-3xl font-medium">
                Fulfillment &amp; Shiprocket Dispatch Desk
              </h1>
              <div className="devi-card overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EDE6D6] bg-[#FAF7F0] font-semibold">
                    <tr>
                      <th className="p-4">Order</th>
                      <th className="p-4">Client</th>
                      <th className="p-4">Total</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">AWB / Courier</th>
                      <th className="p-4 text-right">Fulfillment Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E9D8]">
                    {adminOrders
                      .filter(
                        (o) =>
                          !searchTerm ||
                          o.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          o.user.name.toLowerCase().includes(searchTerm.toLowerCase())
                      )
                      .map((o) => {
                        const ship = o.shipments[0];
                        return (
                          <tr key={o.id}>
                            <td className="p-4 font-bold">{o.orderNumber}</td>
                            <td className="p-4">
                              {o.user.name} <span className="text-[#6E6356]">({o.user.phone})</span>
                            </td>
                            <td className="p-4 font-semibold">{formatINR(o.totalAmount)}</td>
                            <td className="p-4">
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
                                {["pending", "paid", "shipped", "delivered", "cancelled"].map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-4">
                              {ship?.awbCode ? (
                                <span className="text-[#216B42] font-medium">
                                  {ship.awbCode} ({ship.courierName})
                                </span>
                              ) : (
                                <span className="text-[#6E6356]">Not Dispatched</span>
                              )}
                            </td>
                            <td className="p-4 text-right space-x-2">
                              {!ship?.awbCode && o.status !== "cancelled" && (
                                <button
                                  type="button"
                                  onClick={() => handleDispatchShiprocket(o.id)}
                                  className="devi-gold-btn px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Truck className="w-3.5 h-3.5" /> Generate AWB &amp; Ship
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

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

          {section === "customers" && (
            <div className="space-y-4">
              <h1 className="font-serif text-3xl font-medium">Customers &amp; CRM</h1>
              <div className="devi-card overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EDE6D6] bg-[#FAF7F0] font-semibold">
                    <tr>
                      <th className="p-4">Client</th>
                      <th className="p-4">Phone</th>
                      <th className="p-4">Tier</th>
                      <th className="p-4">Rewards</th>
                      <th className="p-4">Orders</th>
                      <th className="p-4">Lifetime Spend</th>
                      <th className="p-4 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E9D8]">
                    {customers.map((c) => (
                      <tr key={c.id}>
                        <td className="p-4 font-semibold">
                          {editingCustomerId === c.id ? (
                            <input
                              value={custEditForm.name}
                              onChange={(e) =>
                                setCustEditForm({ ...custEditForm, name: e.target.value })
                              }
                              className="bg-[#FAF7F0] border border-[#DED4BE] rounded px-2 py-1"
                            />
                          ) : (
                            c.name
                          )}
                        </td>
                        <td className="p-4">{c.phone}</td>
                        <td className="p-4">
                          {editingCustomerId === c.id ? (
                            <input
                              value={custEditForm.tier}
                              onChange={(e) =>
                                setCustEditForm({ ...custEditForm, tier: e.target.value })
                              }
                              className="bg-[#FAF7F0] border border-[#DED4BE] rounded px-2 py-1 w-28"
                            />
                          ) : (
                            c.tier
                          )}
                        </td>
                        <td className="p-4">
                          {editingCustomerId === c.id ? (
                            <input
                              type="number"
                              value={custEditForm.rewardPoints}
                              onChange={(e) =>
                                setCustEditForm({
                                  ...custEditForm,
                                  rewardPoints: e.target.value,
                                })
                              }
                              className="bg-[#FAF7F0] border border-[#DED4BE] rounded px-2 py-1 w-20"
                            />
                          ) : (
                            `${c.rewardPoints} pts`
                          )}
                        </td>
                        <td className="p-4">{c.ordersCount}</td>
                        <td className="p-4 font-semibold">{formatINR(c.lifetimeSpend)}</td>
                        <td className="p-4 text-right">
                          {editingCustomerId === c.id ? (
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/admin/customers/${c.id}`, {
                                    method: "PATCH",
                                    body: JSON.stringify({
                                      name: custEditForm.name,
                                      tier: custEditForm.tier,
                                      rewardPoints: Number(custEditForm.rewardPoints),
                                    }),
                                  });
                                  setEditingCustomerId(null);
                                  await loadAll();
                                }}
                                className="px-2.5 py-1 rounded bg-[#C5A059] font-semibold cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCustomerId(null)}
                                className="px-2 py-1 rounded border border-[#D4C3A3] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCustomerId(c.id);
                                setCustEditForm({
                                  name: c.name,
                                  tier: c.tier,
                                  rewardPoints: String(c.rewardPoints),
                                });
                              }}
                              className="px-2.5 py-1 rounded border border-[#D4C3A3] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === "bespoke" && (
            <div className="space-y-4">
              <h1 className="font-serif text-3xl font-medium">
                Bespoke Consultations &amp; Appointments
              </h1>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {appointments.map((a) => (
                  <div key={a.id} className="devi-card p-5 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm">{a.customerName}</p>
                        <p className="text-[#6E6356]">
                          {a.atelierCity} • {a.preferredDate} • {a.customerPhone}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/admin/appointments/${a.id}`, {
                            method: "DELETE",
                          });
                          await loadAll();
                        }}
                        className="p-1 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                        title="Delete Appointment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p>{a.notes || "Bridal consultation"}</p>
                    <div className="flex items-center gap-2 pt-1">
                      <span className="font-semibold text-[#6E6356]">Status:</span>
                      <select
                        value={a.status}
                        onChange={async (e) => {
                          await apiFetch(`/admin/appointments/${a.id}`, {
                            method: "PATCH",
                            body: JSON.stringify({ status: e.target.value }),
                          });
                          await loadAll();
                        }}
                        className="bg-[#FAF7F0] border border-[#DED4BE] rounded px-2 py-1 font-semibold"
                      >
                        {["Confirmed", "Pending", "Completed", "Cancelled"].map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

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
            <div className="devi-card p-8 space-y-3">
              <h1 className="font-serif text-3xl font-medium">
                Sales &amp; Margin Analytics
              </h1>
              <p className="text-sm text-[#6E6356]">
                Synchronized PostgreSQL / Prisma schema, 3% GST HSN 7117 imitation jewellery tax engine, Razorpay HMAC-SHA256 verification, and Shiprocket insured dispatch are active and serving both the Web Storefront and Kotlin Android app.
              </p>
            </div>
          )}

          {section === "settings" && <StorefrontEditorSection />}
        </main>
      </div>

      <ProductEditorModal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        product={editingProduct}
        categories={categories}
        onSaved={loadAll}
      />

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/45 backdrop-blur-xs flex"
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

              <div className="pt-2 flex items-center justify-end gap-2.5">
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
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
