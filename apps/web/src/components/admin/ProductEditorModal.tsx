"use client";

import React, { useEffect, useState } from "react";
import { X, Upload, Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { apiFetch } from "@/lib/api";

export interface EditableCategory {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
  displayOrder: number;
}

export interface EditableProduct {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  metalType: string;
  purity: string;
  hallmarkCertNo: string;
  hallmarkCenter?: string;
  occasion: string;
  gemstoneType: string;
  collectionTag: string;
  isFeatured: boolean;
  isActive: boolean;
  highlights?: string[];
  specs?: Record<string, string>;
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
  }>;
}

export function ProductEditorModal({
  open,
  onClose,
  product,
  categories,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  product: EditableProduct | null; // null = create mode
  categories: EditableCategory[];
  onSaved: () => Promise<void>;
}) {
  const isEdit = Boolean(product);
  const v = product?.variants?.[0];

  const [categoryId, setCategoryId] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [metalType, setMetalType] = useState("gold-plated");
  const [purity, setPurity] = useState("1g Gold-Plated");
  const [hallmarkCertNo, setHallmarkCertNo] = useState("QC-DEVI-1001");
  const [hallmarkCenter, setHallmarkCenter] = useState(
    "DEVI Quality Studio • Anti-Tarnish & Nickel-Free"
  );
  const [occasion, setOccasion] = useState("Bridal");
  const [gemstoneType, setGemstoneType] = useState("Faux Kundan");
  const [collectionTag, setCollectionTag] = useState("THE BRIDAL COLLECTION");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [returnPolicy, setReturnPolicy] = useState("7 Days Returnable");
  const [highlightsText, setHighlightsText] = useState("");
  const [specsText, setSpecsText] = useState("");

  const [sku, setSku] = useState("");
  const [size, setSize] = useState("Standard");
  const [grossWeightG, setGrossWeightG] = useState("25");
  const [netWeightG, setNetWeightG] = useState("20");
  const [makingChargeType, setMakingChargeType] = useState<"flat" | "percent">("flat");
  const [makingChargeValue, setMakingChargeValue] = useState("500");
  const [stoneCharge, setStoneCharge] = useState("400");
  const [stockQty, setStockQty] = useState("10");
  const [lowStockThreshold, setLowStockThreshold] = useState("2");
  const [mediaUrls, setMediaUrls] = useState<string[]>(["/images/adora-choker-1.jpg"]);
  const [newImgUrl, setNewImgUrl] = useState("");

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (product && v) {
      setCategoryId(product.categoryId);
      setName(product.name);
      setSlug(product.slug);
      setDescription(product.description);
      setMetalType(product.metalType);
      setPurity(product.purity);
      setHallmarkCertNo(product.hallmarkCertNo);
      setHallmarkCenter(
        product.hallmarkCenter || "DEVI Quality Studio • Anti-Tarnish & Nickel-Free"
      );
      setOccasion(product.occasion);
      setGemstoneType(product.gemstoneType);
      setCollectionTag(product.collectionTag);
      setIsFeatured(product.isFeatured);
      setIsActive(product.isActive);
      const savedPolicy = product.specs?.["Return Policy"];
      setReturnPolicy(
        savedPolicy ||
          (product.slug?.toLowerCase().includes("earring")
            ? "7 Days Replacement"
            : "7 Days Returnable")
      );
      setHighlightsText((product.highlights || []).join("\n"));
      setSpecsText(
        Object.entries(product.specs || {})
          .filter(([k]) => k.toLowerCase() !== "return policy")
          .map(([k, val]) => `${k}: ${val}`)
          .join("\n")
      );
      setSku(v.sku);
      setSize(v.size);
      setGrossWeightG(String(v.grossWeightG));
      setNetWeightG(String(v.netWeightG));
      setMakingChargeType(v.makingChargeType === "percent" ? "percent" : "flat");
      setMakingChargeValue(String(v.makingChargeValue));
      setStoneCharge(String(v.stoneCharge));
      setStockQty(String(v.stockQty));
      setLowStockThreshold(String(v.lowStockThreshold ?? 2));
      setMediaUrls(v.mediaUrls?.length ? v.mediaUrls : ["/images/adora-choker-1.jpg"]);
    } else {
      setCategoryId(categories[0]?.id || "");
      setName("");
      setSlug("");
      setDescription("");
      setMetalType("gold-plated");
      setPurity("1g Gold-Plated");
      setHallmarkCertNo(`QC-DEVI-${Math.floor(1000 + Math.random() * 9000)}`);
      setHallmarkCenter("DEVI Quality Studio • Anti-Tarnish & Nickel-Free");
      setOccasion("Bridal");
      setGemstoneType("Faux Kundan");
      setCollectionTag("THE BRIDAL COLLECTION");
      setIsFeatured(false);
      setIsActive(true);
      setReturnPolicy("7 Days Returnable");
      setHighlightsText("1-Gram Micro Gold-Plated\nNickel-Free & Anti-Tarnish");
      setSpecsText("Base Alloy: Artisanal Brass\nClosure: Comfort Fit");
      setSku(`DJ-${Math.floor(1000 + Math.random() * 9000)}`);
      setSize("Standard");
      setGrossWeightG("25");
      setNetWeightG("20");
      setMakingChargeType("flat");
      setMakingChargeValue("500");
      setStoneCharge("400");
      setStockQty("10");
      setLowStockThreshold("2");
      setMediaUrls(["/images/adora-choker-1.jpg"]);
    }
  }, [open, product, v, categories]);

  if (!open) return null;

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch<{ url: string }>("/admin/upload-image", {
        method: "POST",
        body: JSON.stringify({ filename: file.name, dataUrl }),
      });
      setMediaUrls((prev) => [...prev, res.url]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const moveMedia = (idx: number, dir: -1 | 1) => {
    setMediaUrls((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const highlights = highlightsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const specs: Record<string, string> = {};
      specsText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .forEach((line) => {
          const idx = line.indexOf(":");
          if (idx > 0) {
            specs[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
          }
        });
      specs["Return Policy"] = returnPolicy;

      const payload = {
        categoryId,
        name,
        slug:
          slug.trim() ||
          name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, ""),
        description,
        metalType,
        purity,
        hallmarkCertNo,
        hallmarkCenter,
        occasion,
        gemstoneType,
        collectionTag,
        isFeatured,
        isActive,
        highlights,
        specs,
        variant: {
          ...(v?.id ? { id: v.id } : {}),
          sku,
          size,
          grossWeightG: Number(grossWeightG),
          netWeightG: Number(netWeightG),
          makingChargeType,
          makingChargeValue: Number(makingChargeValue),
          stoneCharge: Number(stoneCharge),
          stockQty: Number(stockQty),
          lowStockThreshold: Number(lowStockThreshold),
          mediaUrls: mediaUrls.length ? mediaUrls : ["/images/adora-choker-1.jpg"],
        },
      };

      if (isEdit && product) {
        await apiFetch(`/admin/products/${product.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/admin/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
      <div className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-2xl max-w-3xl w-full p-4 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-[#6E6356] hover:text-[#1F1A14] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="font-serif text-2xl font-semibold mb-4">
          {isEdit ? `Edit Product — ${product?.name}` : "Add New Imitation Jewellery Product"}
        </h2>

        {error && (
          <p className="mb-4 text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-[#4B4237]">Product Name *</label>
              <input
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!isEdit) {
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, "")
                    );
                  }
                }}
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-[#4B4237]">URL Slug *</label>
              <input
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-[#4B4237]">Category *</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-[#4B4237]">Occasion</label>
              <select
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              >
                <option value="Bridal">Bridal</option>
                <option value="Festive">Festive</option>
                <option value="Everyday Luxury">Everyday Luxury</option>
                <option value="Gifting">Gifting</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-[#4B4237]">Finish / Base Alloy</label>
              <input
                required
                value={metalType}
                onChange={(e) => setMetalType(e.target.value)}
                placeholder="gold-plated / rhodium / oxidised / brass"
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-[#4B4237]">Plating Grade</label>
              <input
                required
                value={purity}
                onChange={(e) => setPurity(e.target.value)}
                placeholder="1g Gold-Plated / 22K Plated / AD Rhodium"
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-[#4B4237]">Stone Style</label>
              <input
                value={gemstoneType}
                onChange={(e) => setGemstoneType(e.target.value)}
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-[#4B4237]">Collection Tag</label>
              <input
                value={collectionTag}
                onChange={(e) => setCollectionTag(e.target.value)}
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-[#4B4237]">Quality Seal Code</label>
              <input
                value={hallmarkCertNo}
                onChange={(e) => setHallmarkCertNo(e.target.value)}
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-[#4B4237]">Quality Studio Note</label>
              <input
                value={hallmarkCenter}
                onChange={(e) => setHallmarkCenter(e.target.value)}
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-[#4B4237]">
                Return &amp; Replacement Policy
              </label>
              <select
                value={returnPolicy}
                onChange={(e) => setReturnPolicy(e.target.value)}
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              >
                <option value="7 Days Returnable">7 Days Returnable (Returnable Product)</option>
                <option value="7 Days Replacement">7 Days Replacement (Non-Returnable • Swap Only)</option>
                <option value="Non-Returnable">Non-Returnable (Final Sale)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-semibold text-[#4B4237]">Description *</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-[#4B4237]">Highlights (1 per line)</label>
              <textarea
                rows={3}
                value={highlightsText}
                onChange={(e) => setHighlightsText(e.target.value)}
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-[#4B4237]">Specifications (Key: Value per line)</label>
              <textarea
                rows={3}
                value={specsText}
                onChange={(e) => setSpecsText(e.target.value)}
                className="mt-1 w-full bg-white border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </div>
          </div>

          {/* Variant & Pricing */}
          <div className="bg-white border border-[#E6DEC8] rounded-xl p-4 space-y-3">
            <p className="font-bold uppercase tracking-wider text-[#8B6D38]">
              Variant, Pricing &amp; Inventory
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="font-semibold">SKU *</label>
                <input
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold">Size</label>
                <input
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold">Gross Wt (g)</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={grossWeightG}
                  onChange={(e) => setGrossWeightG(e.target.value)}
                  className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold">Net Wt (g)</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={netWeightG}
                  onChange={(e) => setNetWeightG(e.target.value)}
                  className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold">Making Type</label>
                <select
                  value={makingChargeType}
                  onChange={(e) =>
                    setMakingChargeType(e.target.value === "percent" ? "percent" : "flat")
                  }
                  className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                >
                  <option value="flat">Flat (₹)</option>
                  <option value="percent">Percent (%)</option>
                </select>
              </div>
              <div>
                <label className="font-semibold">Making Charge</label>
                <input
                  type="number"
                  required
                  value={makingChargeValue}
                  onChange={(e) => setMakingChargeValue(e.target.value)}
                  className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold">Stone Charge (₹)</label>
                <input
                  type="number"
                  required
                  value={stoneCharge}
                  onChange={(e) => setStoneCharge(e.target.value)}
                  className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold">Stock Qty</label>
                <input
                  type="number"
                  required
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded px-2.5 py-1.5"
                />
              </div>
            </div>
          </div>

          {/* Product Images */}
          <div className="bg-white border border-[#E6DEC8] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold uppercase tracking-wider text-[#8B6D38]">
                Product Images ({mediaUrls.length})
              </p>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4C3A3] bg-[#FAF7F0] hover:bg-[#F3EBD8] font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? "Uploading..." : "Upload Photo"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadFile}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={newImgUrl}
                onChange={(e) => setNewImgUrl(e.target.value)}
                placeholder="Paste image URL (e.g. /images/aura-earrings.jpg)"
                className="flex-1 min-w-0 bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-1.5"
              />
              <button
                type="button"
                onClick={() => {
                  if (newImgUrl.trim()) {
                    setMediaUrls((prev) => [...prev, newImgUrl.trim()]);
                    setNewImgUrl("");
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-[#D4C3A3] bg-[#FAF7F0] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            <div className="space-y-2">
              {mediaUrls.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="flex items-center gap-3 p-2 rounded-lg border border-[#EDE6D6] bg-[#FAF7F0]"
                >
                  <img
                    src={url}
                    alt={`View ${idx + 1}`}
                    className="w-11 h-11 rounded object-cover border border-[#E6DEC8]"
                  />
                  <input
                    value={url}
                    onChange={(e) =>
                      setMediaUrls((prev) =>
                        prev.map((u, i) => (i === idx ? e.target.value : u))
                      )
                    }
                    className="flex-1 bg-white border border-[#DED4BE] rounded px-2 py-1"
                  />
                  <button
                    type="button"
                    onClick={() => moveMedia(idx, -1)}
                    className="p-1 text-[#6E6356] hover:text-[#1F1A14] cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveMedia(idx, 1)}
                    className="p-1 text-[#6E6356] hover:text-[#1F1A14] cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  {mediaUrls.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setMediaUrls((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-1 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="accent-[#8B6D38]"
              />
              <span>Featured on Home Page</span>
            </label>
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-[#8B6D38]"
              />
              <span>Visible in Store</span>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#D4C3A3] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="devi-gold-btn px-6 py-2 rounded-lg font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? "Saving..." : isEdit ? "Save Product Changes" : "Create Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
