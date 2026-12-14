"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2, ShoppingBag } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { AccountSidebar } from "@/components/AccountSidebar";
import { apiFetch, formatINR } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

interface WishlistItem {
  id: string;
  productId: string;
  slug: string;
  name: string;
  purity: string;
  categoryName: string;
  primaryImage: string;
  displayPrice: number;
  variantId?: string;
}

export default function AccountWishlistPage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<WishlistItem[]>([]);

  const loadWishlist = async () => {
    const res = await apiFetch<{ items: WishlistItem[] }>("/wishlist");
    setItems(res.items);
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login?next=/account/wishlist");
      return;
    }
    if (user) loadWishlist();
  }, [user, authLoading, router]);

  const remove = async (productId: string) => {
    await apiFetch(`/wishlist/${productId}`, { method: "DELETE" });
    await loadWishlist();
    await refreshUser();
  };

  const moveToBag = async (item: WishlistItem) => {
    if (!item.variantId) return;
    await apiFetch("/cart/items", {
      method: "POST",
      body: JSON.stringify({ variantId: item.variantId, quantity: 1 }),
    });
    await remove(item.productId);
    router.push("/bag");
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
            <h1 className="font-serif text-3xl font-medium">Saved Wishlist</h1>
            {items.length === 0 ? (
              <div className="devi-card p-8 text-center text-sm text-[#6E6356]">
                Your wishlist is empty. Explore creations in{" "}
                <Link href="/shop" className="text-[#8B6D38] underline">
                  The Atelier
                </Link>
                .
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {items.map((item) => (
                  <div key={item.id} className="devi-card p-3.5 space-y-3">
                    <Link href={`/products/${item.slug}`} className="block aspect-square rounded-lg overflow-hidden bg-[#F5F0E6]">
                      <img src={item.primaryImage} alt={item.name} className="w-full h-full object-cover" />
                    </Link>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#8B6D38]">
                        {item.categoryName} • {item.purity}
                      </p>
                      <Link href={`/products/${item.slug}`} className="font-medium text-sm hover:text-[#8B6D38] line-clamp-1">
                        {item.name}
                      </Link>
                      <p className="font-bold text-sm mt-0.5">{formatINR(item.displayPrice)}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => moveToBag(item)}
                        className="flex-1 devi-gold-btn py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" /> Move to Bag
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(item.productId)}
                        className="px-2.5 py-2 rounded-lg border border-[#E6DEC8] text-[#6E6356] hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
