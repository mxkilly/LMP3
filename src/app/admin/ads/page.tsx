"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Trash2, Plus, ToggleLeft, ToggleRight, Pencil, X } from "lucide-react";
import AdminNav from "@/components/admin/AdminNav";

interface Ad {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  ctaText: string;
  targetUrl: string;
  sponsorName: string;
  position: string;
  sortOrder: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

const EMPTY_FORM = {
  title: "", subtitle: "", imageUrl: "", ctaText: "Learn More",
  targetUrl: "", sponsorName: "", position: "before_footer", sortOrder: 0,
  startsAt: "", endsAt: "",
};

type AdForm = typeof EMPTY_FORM;

function AdFormFields({ form, onChange }: { form: AdForm; onChange: (f: AdForm) => void }) {
  function set(key: keyof AdForm, value: string | number) {
    onChange({ ...form, [key]: value });
  }
  return (
    <div className="grid sm:grid-cols-2 gap-4">
      <div>
        <label className="block text-xs font-semibold mb-1">Sponsor Name *</label>
        <input required className="input-field" value={form.sponsorName} onChange={(e) => set("sponsorName", e.target.value)} placeholder="e.g. Vodafone GH" />
      </div>
      <div>
        <label className="block text-xs font-semibold mb-1">Title *</label>
        <input required className="input-field" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Ad headline" />
      </div>
      <div>
        <label className="block text-xs font-semibold mb-1">Subtitle</label>
        <input className="input-field" value={form.subtitle ?? ""} onChange={(e) => set("subtitle", e.target.value)} placeholder="Short description" />
      </div>
      <div>
        <label className="block text-xs font-semibold mb-1">CTA Button Text</label>
        <input className="input-field" value={form.ctaText} onChange={(e) => set("ctaText", e.target.value)} placeholder="Learn More" />
      </div>
      <div>
        <label className="block text-xs font-semibold mb-1">Image URL *</label>
        <input required type="url" className="input-field" value={form.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} placeholder="https://..." />
      </div>
      <div>
        <label className="block text-xs font-semibold mb-1">Target URL *</label>
        <input required type="url" className="input-field" value={form.targetUrl} onChange={(e) => set("targetUrl", e.target.value)} placeholder="https://..." />
      </div>
      <div>
        <label className="block text-xs font-semibold mb-1">Position</label>
        <select className="input-field" value={form.position} onChange={(e) => set("position", e.target.value)}>
          <option value="before_footer">Before Footer</option>
          <option value="sidebar">Sidebar</option>
          <option value="homepage_top">Homepage Top</option>
          <option value="category_banner">Category Banner</option>
        </select>
      </div>
      <div>
        <label className="block text-xs font-semibold mb-1">Sort Order</label>
        <input type="number" className="input-field" value={form.sortOrder} onChange={(e) => set("sortOrder", parseInt(e.target.value) || 0)} />
      </div>
      <div>
        <label className="block text-xs font-semibold mb-1">Start Date (optional)</label>
        <input type="datetime-local" className="input-field" value={form.startsAt ?? ""} onChange={(e) => set("startsAt", e.target.value)} />
      </div>
      <div>
        <label className="block text-xs font-semibold mb-1">End Date (optional)</label>
        <input type="datetime-local" className="input-field" value={form.endsAt ?? ""} onChange={(e) => set("endsAt", e.target.value)} />
      </div>
    </div>
  );
}

export default function AdsPage() {
  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);

  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function load() {
    const r = await fetch("/api/admin/ads");
    const { ads: a } = await r.json();
    setAds(a ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    await fetch("/api/admin/ads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...createForm,
        startsAt: createForm.startsAt || null,
        endsAt: createForm.endsAt || null,
      }),
    });
    setCreateForm(EMPTY_FORM);
    setShowCreate(false);
    setCreating(false);
    load();
  }

  function startEdit(ad: Ad) {
    setEditId(ad.id);
    setEditForm({
      title: ad.title,
      subtitle: ad.subtitle ?? "",
      imageUrl: ad.imageUrl,
      ctaText: ad.ctaText,
      targetUrl: ad.targetUrl,
      sponsorName: ad.sponsorName,
      position: ad.position,
      sortOrder: ad.sortOrder,
      startsAt: ad.startsAt ? ad.startsAt.slice(0, 16) : "",
      endsAt: ad.endsAt ? ad.endsAt.slice(0, 16) : "",
    });
  }

  async function handleEditSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editId) return;
    setSaving(true);
    await fetch(`/api/admin/ads/${editId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...editForm,
        startsAt: editForm.startsAt || null,
        endsAt: editForm.endsAt || null,
      }),
    });
    setSaving(false);
    setEditId(null);
    load();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this ad?")) return;
    await fetch(`/api/admin/ads/${id}`, { method: "DELETE" });
    load();
  }

  async function handleToggle(ad: Ad) {
    await fetch(`/api/admin/ads/${ad.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !ad.isActive }),
    });
    load();
  }

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8 overflow-auto">
        <div className="max-w-4xl">
          <div className="flex items-center justify-between mb-1">
            <h1 className="text-2xl font-black">Ad Placements</h1>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="btn-primary flex items-center gap-2"
            >
              <Plus size={14} /> New Ad
            </button>
          </div>
          <p className="text-gray-500 text-sm mb-8">
            Manage sponsored ad cards shown before the footer. Ads must be active and within date range to display.
          </p>

          {/* Create form */}
          {showCreate && (
            <form onSubmit={handleCreate} className="border border-gray-200 bg-gray-50 p-6 mb-8 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-widest mb-4">New Ad Placement</h2>
              <AdFormFields form={createForm} onChange={setCreateForm} />
              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={creating} className="btn-primary">
                  {creating ? "Creating..." : "Create Ad"}
                </button>
                <button type="button" onClick={() => setShowCreate(false)} className="btn-outline">
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Edit modal */}
          {editId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <form
                onSubmit={handleEditSave}
                className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4 relative"
              >
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold uppercase tracking-widest">Edit Ad</h2>
                  <button
                    type="button"
                    onClick={() => setEditId(null)}
                    className="text-gray-400 hover:text-gray-700 cursor-pointer"
                    aria-label="Close"
                  >
                    <X size={18} />
                  </button>
                </div>
                <AdFormFields form={editForm} onChange={setEditForm} />
                <div className="flex gap-3 pt-2">
                  <button type="submit" disabled={saving} className="btn-primary">
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                  <button type="button" onClick={() => setEditId(null)} className="btn-outline">
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {loading ? (
            <div className="text-gray-400 text-sm">Loading...</div>
          ) : ads.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-sm">No ad placements yet.</p>
              <p className="text-xs mt-1">Click &quot;New Ad&quot; to create the first sponsored placement.</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {ads.map((ad) => (
                <div key={ad.id} className={`border bg-white overflow-hidden ${!ad.isActive ? "opacity-60" : ""}`}>
                  <div className="relative h-36">
                    <Image src={ad.imageUrl} alt={ad.title} fill className="object-cover" sizes="400px" unoptimized />
                    <span className="absolute top-2 left-2 bg-black/70 text-white text-[9px] px-2 py-0.5 uppercase tracking-wide">
                      {ad.sponsorName}
                    </span>
                    {ad.position !== "before_footer" && (
                      <span className="absolute top-2 right-2 bg-brand-pink/90 text-white text-[9px] px-2 py-0.5 uppercase tracking-wide">
                        {ad.position.replace(/_/g, " ")}
                      </span>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="font-bold text-sm">{ad.title}</p>
                    {ad.subtitle && <p className="text-xs text-gray-500 mt-0.5 truncate">{ad.subtitle}</p>}
                    <p className="text-xs text-gray-400 mt-1 truncate">{ad.targetUrl}</p>
                    {(ad.startsAt || ad.endsAt) && (
                      <p className="text-xs text-gray-400 mt-1">
                        {ad.startsAt && <>From {new Date(ad.startsAt).toLocaleDateString("en-GH")}</>}
                        {ad.startsAt && ad.endsAt && " – "}
                        {ad.endsAt && <>Until {new Date(ad.endsAt).toLocaleDateString("en-GH")}</>}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 px-3 pb-3">
                    <button
                      type="button"
                      onClick={() => handleToggle(ad)}
                      className={`flex items-center gap-1.5 text-xs px-2 py-1 border cursor-pointer transition-colors ${
                        ad.isActive ? "text-green-700 border-green-300" : "text-gray-500 border-gray-300"
                      }`}
                    >
                      {ad.isActive ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                      {ad.isActive ? "Active" : "Hidden"}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(ad)}
                      className="flex items-center gap-1.5 text-xs px-2 py-1 border border-gray-300 text-gray-600 hover:bg-gray-50 cursor-pointer transition-colors"
                    >
                      <Pencil size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(ad.id)}
                      className="ml-auto text-red-400 hover:text-red-600 transition-colors cursor-pointer"
                      aria-label="Delete ad"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
