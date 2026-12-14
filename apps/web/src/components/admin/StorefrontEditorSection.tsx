"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Plus, Trash2, Upload } from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  StoreSettings,
  useStoreSettings,
} from "@/context/StoreSettingsContext";

export function StorefrontEditorSection() {
  const { settings, refreshStoreSettings } = useStoreSettings();
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleUploadImage = async (
    file: File,
    onDone: (url: string) => void
  ) => {
    setError("");
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read file"));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch<{ url: string }>("/admin/upload-image", {
        method: "POST",
        body: JSON.stringify({ filename: file.name, dataUrl }),
      });
      onDone(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    setError("");
    try {
      await apiFetch("/admin/store-settings", {
        method: "PUT",
        body: JSON.stringify({ settings: draft }),
      });
      await refreshStoreSettings();
      setSavedMsg("All storefront settings saved & published live.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-medium">
            Storefront CMS &amp; Store Settings
          </h1>
          <p className="text-xs text-[#6E6356] mt-0.5">
            Edit brand identity, header navigation, hero banner, trust strip, editorial banners, footer, ateliers, and tax settings.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="devi-gold-btn px-6 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          {saving ? "Publishing..." : "Save & Publish Storefront →"}
        </button>
      </div>

      {savedMsg && (
        <p className="text-xs text-[#216B42] bg-[#E6F3EA] px-4 py-2.5 rounded-lg inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> {savedMsg}
        </p>
      )}
      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-4 py-2.5 rounded-lg">
          {error}
        </p>
      )}

      {/* Brand & Header */}
      <div className="devi-card p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold">Brand &amp; Header Bar</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="font-semibold text-[#4B4237]">Brand Wordmark</label>
            <input
              value={draft.brand.name}
              onChange={(e) =>
                setDraft({ ...draft, brand: { ...draft.brand, name: e.target.value } })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">Brand Tagline</label>
            <input
              value={draft.brand.tagline}
              onChange={(e) =>
                setDraft({ ...draft, brand: { ...draft.brand, tagline: e.target.value } })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">Top Bar Announcement</label>
            <input
              value={draft.header.topBarAnnouncement}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  header: { ...draft.header, topBarAnnouncement: e.target.value },
                })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={draft.header.showLocationButton}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  header: { ...draft.header, showLocationButton: e.target.checked },
                })
              }
            />
            <span>Show Location Button</span>
          </label>
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={draft.header.showTrackOrder}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  header: { ...draft.header, showTrackOrder: e.target.checked },
                })
              }
            />
            <span>Show Track Order</span>
          </label>
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={draft.header.showBespokeButton}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  header: { ...draft.header, showBespokeButton: e.target.checked },
                })
              }
            />
            <span>Show Bespoke Consultation</span>
          </label>
        </div>

        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <label className="font-semibold text-[#4B4237]">Navigation Links</label>
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  header: {
                    ...draft.header,
                    navLinks: [...draft.header.navLinks, { label: "NEW LINK", href: "/shop" }],
                  },
                })
              }
              className="px-2.5 py-1 rounded border border-[#D4C3A3] bg-[#FAF7F0] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Nav Link
            </button>
          </div>
          {draft.header.navLinks.map((nav, idx) => (
            <div key={idx} className="flex flex-wrap sm:flex-nowrap gap-2 items-center">
              <input
                value={nav.label}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    header: {
                      ...draft.header,
                      navLinks: draft.header.navLinks.map((n, i) =>
                        i === idx ? { ...n, label: e.target.value } : n
                      ),
                    },
                  })
                }
                placeholder="Label"
                className="w-full sm:w-40 bg-[#FAF7F0] border border-[#DED4BE] rounded px-3 py-1.5"
              />
              <input
                value={nav.href}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    header: {
                      ...draft.header,
                      navLinks: draft.header.navLinks.map((n, i) =>
                        i === idx ? { ...n, href: e.target.value } : n
                      ),
                    },
                  })
                }
                placeholder="/shop"
                className="flex-1 min-w-0 bg-[#FAF7F0] border border-[#DED4BE] rounded px-3 py-1.5"
              />
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    header: {
                      ...draft.header,
                      navLinks: draft.header.navLinks.filter((_, i) => i !== idx),
                    },
                  })
                }
                className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Hero Section */}
      <div className="devi-card p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold">Home Hero Banner</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="font-semibold text-[#4B4237]">Eyebrow Tag</label>
            <input
              value={draft.hero.eyebrow}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, eyebrow: e.target.value } })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">CTA Button Text</label>
            <input
              value={draft.hero.ctaText}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, ctaText: e.target.value } })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">Headline Line 1</label>
            <input
              value={draft.hero.titleLine1}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, titleLine1: e.target.value } })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">Headline Line 2</label>
            <input
              value={draft.hero.titleLine2}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, titleLine2: e.target.value } })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-semibold text-[#4B4237]">Hero Subtitle</label>
            <input
              value={draft.hero.subtitle}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, subtitle: e.target.value } })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">CTA Link</label>
            <input
              value={draft.hero.ctaHref}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, ctaHref: e.target.value } })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">Hero Image URL</label>
            <div className="mt-1 flex gap-2">
              <input
                value={draft.hero.imageUrl}
                onChange={(e) =>
                  setDraft({ ...draft, hero: { ...draft.hero, imageUrl: e.target.value } })
                }
                className="flex-1 bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
              />
              <label className="px-3 py-2 rounded-lg border border-[#D4C3A3] bg-[#FAF7F0] inline-flex items-center gap-1 cursor-pointer font-semibold">
                <Upload className="w-3.5 h-3.5" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      void handleUploadImage(f, (url) =>
                        setDraft((prev) => ({
                          ...prev,
                          hero: { ...prev.hero, imageUrl: url },
                        }))
                      );
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Trust Strip & Section Titles */}
      <div className="devi-card p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold">
          Trust Strip &amp; Section Headings
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i}>
              <label className="font-semibold text-[#4B4237]">Trust Badge {i + 1}</label>
              <input
                value={draft.trustStrip[i] || ""}
                onChange={(e) => {
                  const next = [...draft.trustStrip];
                  next[i] = e.target.value;
                  setDraft({ ...draft, trustStrip: next });
                }}
                className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
              />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="font-semibold text-[#4B4237]">Category Section Title</label>
            <input
              value={draft.sections.shopByCategoryTitle}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  sections: { ...draft.sections, shopByCategoryTitle: e.target.value },
                })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">Featured Title</label>
            <input
              value={draft.sections.featuredCollectionTitle}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  sections: { ...draft.sections, featuredCollectionTitle: e.target.value },
                })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">Shop Catalog Title</label>
            <input
              value={draft.sections.collectionTitle}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  sections: { ...draft.sections, collectionTitle: e.target.value },
                })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">Ateliers Section Heading</label>
            <input
              value={draft.sections.ateliersHeading}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  sections: { ...draft.sections, ateliersHeading: e.target.value },
                })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
        </div>
      </div>

      {/* Editorial Split Banners */}
      <div className="devi-card p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold">Editorial Split Banners</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {(["bridal", "everyday"] as const).map((key) => {
            const b = draft.banners[key];
            return (
              <div key={key} className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-xl p-4 space-y-2.5">
                <p className="font-bold uppercase text-[#8B6D38]">
                  {key === "bridal" ? "Left Banner (Bridal)" : "Right Banner (Everyday)"}
                </p>
                <input
                  value={b.title}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      banners: { ...draft.banners, [key]: { ...b, title: e.target.value } },
                    })
                  }
                  placeholder="Title"
                  className="w-full bg-white border border-[#DED4BE] rounded px-3 py-1.5"
                />
                <input
                  value={b.subtitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      banners: { ...draft.banners, [key]: { ...b, subtitle: e.target.value } },
                    })
                  }
                  placeholder="Subtitle"
                  className="w-full bg-white border border-[#DED4BE] rounded px-3 py-1.5"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={b.ctaText}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        banners: { ...draft.banners, [key]: { ...b, ctaText: e.target.value } },
                      })
                    }
                    placeholder="CTA Label"
                    className="bg-white border border-[#DED4BE] rounded px-3 py-1.5"
                  />
                  <input
                    value={b.href}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        banners: { ...draft.banners, [key]: { ...b, href: e.target.value } },
                      })
                    }
                    placeholder="/shop"
                    className="bg-white border border-[#DED4BE] rounded px-3 py-1.5"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    value={b.imageUrl}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        banners: { ...draft.banners, [key]: { ...b, imageUrl: e.target.value } },
                      })
                    }
                    placeholder="Image URL"
                    className="flex-1 bg-white border border-[#DED4BE] rounded px-3 py-1.5"
                  />
                  <label className="px-3 py-1.5 rounded border border-[#D4C3A3] bg-white inline-flex items-center cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          void handleUploadImage(f, (url) =>
                            setDraft((prev) => ({
                              ...prev,
                              banners: {
                                ...prev.banners,
                                [key]: { ...prev.banners[key], imageUrl: url },
                              },
                            }))
                          );
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer & Commerce */}
      <div className="devi-card p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold">Footer, Tax &amp; Policies</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="font-semibold text-[#4B4237]">Footer About Text</label>
            <textarea
              rows={2}
              value={draft.footer.aboutText}
              onChange={(e) =>
                setDraft({ ...draft, footer: { ...draft.footer, aboutText: e.target.value } })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">Warranty / Quality Copy</label>
            <textarea
              rows={2}
              value={draft.commerce.warrantyText}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  commerce: { ...draft.commerce, warrantyText: e.target.value },
                })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">Newsletter Title</label>
            <input
              value={draft.footer.newsletterTitle}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  footer: { ...draft.footer, newsletterTitle: e.target.value },
                })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">Newsletter Subtitle</label>
            <input
              value={draft.footer.newsletterSubtitle}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  footer: { ...draft.footer, newsletterSubtitle: e.target.value },
                })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-semibold text-[#4B4237]">Footer Bottom Strip</label>
            <input
              value={draft.footer.bottomStrip}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  footer: { ...draft.footer, bottomStrip: e.target.value },
                })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">GST Rate (%)</label>
            <input
              type="number"
              step="0.5"
              value={draft.commerce.gstRatePercent}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  commerce: { ...draft.commerce, gstRatePercent: Number(e.target.value) },
                })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-[#4B4237]">HSN Code</label>
            <input
              value={draft.commerce.hsnCode}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  commerce: { ...draft.commerce, hsnCode: e.target.value },
                })
              }
              className="mt-1 w-full bg-[#FAF7F0] border border-[#DED4BE] rounded-lg px-3 py-2"
            />
          </div>
        </div>
      </div>

      {/* Heritage Ateliers */}
      <div className="devi-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold">Heritage Ateliers</h2>
          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                ateliers: [
                  ...draft.ateliers,
                  {
                    id: `atelier-${Date.now()}`,
                    name: "New Atelier",
                    city: "Kolkata",
                    address: "Park Street, Kolkata",
                    hours: "11:00 AM – 8:00 PM",
                    latitude: 22.5535,
                    longitude: 88.3525,
                  },
                ],
              })
            }
            className="px-3 py-1.5 rounded-lg border border-[#D4C3A3] bg-[#FAF7F0] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Atelier
          </button>
        </div>

        <div className="space-y-3">
          {draft.ateliers.map((a, idx) => (
            <div
              key={a.id}
              className="bg-[#FAF7F0] border border-[#E6DEC8] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-center"
            >
              <input
                value={a.name}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    ateliers: draft.ateliers.map((it, i) =>
                      i === idx ? { ...it, name: e.target.value } : it
                    ),
                  })
                }
                placeholder="Atelier Name"
                className="bg-white border border-[#DED4BE] rounded px-2.5 py-1.5"
              />
              <input
                value={a.city}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    ateliers: draft.ateliers.map((it, i) =>
                      i === idx ? { ...it, city: e.target.value } : it
                    ),
                  })
                }
                placeholder="City"
                className="bg-white border border-[#DED4BE] rounded px-2.5 py-1.5"
              />
              <input
                value={a.address}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    ateliers: draft.ateliers.map((it, i) =>
                      i === idx ? { ...it, address: e.target.value } : it
                    ),
                  })
                }
                placeholder="Full Address"
                className="sm:col-span-2 bg-white border border-[#DED4BE] rounded px-2.5 py-1.5"
              />
              <input
                value={a.hours}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    ateliers: draft.ateliers.map((it, i) =>
                      i === idx ? { ...it, hours: e.target.value } : it
                    ),
                  })
                }
                placeholder="Hours"
                className="bg-white border border-[#DED4BE] rounded px-2.5 py-1.5"
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.0001"
                  value={a.latitude}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      ateliers: draft.ateliers.map((it, i) =>
                        i === idx ? { ...it, latitude: Number(e.target.value) } : it
                      ),
                    })
                  }
                  placeholder="Lat"
                  className="w-20 bg-white border border-[#DED4BE] rounded px-2 py-1.5"
                />
                <input
                  type="number"
                  step="0.0001"
                  value={a.longitude}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      ateliers: draft.ateliers.map((it, i) =>
                        i === idx ? { ...it, longitude: Number(e.target.value) } : it
                      ),
                    })
                  }
                  placeholder="Lng"
                  className="w-20 bg-white border border-[#DED4BE] rounded px-2 py-1.5"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      ateliers: draft.ateliers.filter((_, i) => i !== idx),
                    })
                  }
                  className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </form>
  );
}
