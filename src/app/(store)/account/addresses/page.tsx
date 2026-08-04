"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Plus, Star, Trash2, X, Check } from "lucide-react";

interface Address {
  id: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  isDefault: boolean;
}

const GHANA_REGIONS = [
  "Greater Accra", "Ashanti", "Western", "Central", "Eastern",
  "Northern", "Upper East", "Upper West", "Volta", "Brong-Ahafo",
  "Savannah", "Bono East", "Ahafo", "North East", "Oti", "Western North",
];

const EMPTY_FORM = { name: "", phone: "", address: "", city: "", region: "Greater Accra", isDefault: false };

export default function AddressesPage() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [guest, setGuest] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/account/addresses")
      .then((r) => {
        if (r.status === 401) { setGuest(true); return null; }
        return r.json();
      })
      .then((data) => {
        if (data?.addresses) setAddresses(data.addresses);
      })
      .finally(() => setLoading(false));
  }, []);

  function openAdd() {
    setForm({ ...EMPTY_FORM });
    setEditId(null);
    setError("");
    setShowForm(true);
  }

  function openEdit(addr: Address) {
    setForm({
      name: addr.name,
      phone: addr.phone,
      address: addr.address,
      city: addr.city ?? "",
      region: addr.region ?? "Greater Accra",
      isDefault: addr.isDefault,
    });
    setEditId(addr.id);
    setError("");
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const url = editId ? `/api/account/addresses/${editId}` : "/api/account/addresses";
      const method = editId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Failed to save address"); return; }
      const refreshed = await fetch("/api/account/addresses").then((r) => r.json());
      setAddresses(refreshed.addresses || []);
      setShowForm(false);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDefault(id: string) {
    await fetch(`/api/account/addresses/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    const refreshed = await fetch("/api/account/addresses").then((r) => r.json());
    setAddresses(refreshed.addresses || []);
  }

  async function handleDelete(id: string) {
    setDeleting(id);
    try {
      await fetch(`/api/account/addresses/${id}`, { method: "DELETE" });
      const refreshed = await fetch("/api/account/addresses").then((r) => r.json());
      setAddresses(refreshed.addresses || []);
    } finally {
      setDeleting(null);
    }
  }

  if (loading) {
    return (
      <div className="container-store py-12 space-y-3 max-w-2xl">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="h-24 bg-gray-100 shimmer" />
        ))}
      </div>
    );
  }

  if (guest) {
    return (
      <div className="container-store py-20 text-center">
        <MapPin size={48} className="mx-auto text-gray-200 mb-4" />
        <p className="font-bold text-lg mb-2">Sign in to manage addresses</p>
        <Link href="/auth/login" className="btn-primary mt-4 inline-flex">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="container-store py-8 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link href="/account" className="text-gray-400 hover:text-gray-600 text-sm">
            Account
          </Link>
          <span className="text-gray-300">/</span>
          <h1 className="font-black text-xl">Saved Addresses</h1>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 btn-primary text-sm py-2 px-4"
        >
          <Plus size={16} />
          Add New
        </button>
      </div>

      {addresses.length === 0 && !showForm ? (
        <div className="py-16 text-center border border-gray-100 bg-gray-50">
          <MapPin size={40} className="mx-auto text-gray-300 mb-3" />
          <p className="font-semibold text-gray-600 mb-1">No saved addresses</p>
          <p className="text-sm text-gray-400 mb-4">
            Addresses you use at checkout will be saved here for faster re-ordering.
          </p>
          <button onClick={openAdd} className="btn-primary text-sm py-2 px-6 inline-flex items-center gap-2">
            <Plus size={16} /> Add Address
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className={`border p-4 transition-colors ${addr.isDefault ? "border-brand-black" : "border-gray-200"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-sm">{addr.name}</p>
                    {addr.isDefault && (
                      <span className="text-xs font-bold bg-brand-black text-white px-2 py-0.5 rounded-full">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-600 mt-0.5">
                    {addr.address}{addr.city ? `, ${addr.city}` : ""}
                  </p>
                  <p className="text-sm text-gray-500">{addr.region}</p>
                  <p className="text-xs text-gray-400 mt-1">{addr.phone}</p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {!addr.isDefault && (
                    <button
                      onClick={() => handleSetDefault(addr.id)}
                      className="p-2 text-gray-400 hover:text-brand-gold transition-colors"
                      title="Set as default"
                    >
                      <Star size={16} />
                    </button>
                  )}
                  {addr.isDefault && (
                    <span className="p-2 text-brand-gold">
                      <Check size={16} />
                    </span>
                  )}
                  <button
                    onClick={() => openEdit(addr)}
                    className="px-3 py-1.5 text-xs font-medium border border-gray-300 hover:border-brand-black transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(addr.id)}
                    disabled={deleting === addr.id}
                    className="p-2 text-gray-400 hover:text-brand-red transition-colors disabled:opacity-40"
                    title="Delete address"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit form */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50">
          <div className="bg-white w-full sm:max-w-md max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-black text-lg">{editId ? "Edit Address" : "Add New Address"}</h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="input-field w-full"
                  placeholder="Kwame Mensah"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const digits = raw.replace(/\D/g, "");
                    let formatted = raw;
                    if (raw.startsWith("+233")) {
                      const rest = digits.slice(3, 12);
                      const p = [rest.slice(0, 2), rest.slice(2, 5), rest.slice(5, 9)].filter(Boolean);
                      formatted = "+233 " + p.join(" ");
                    } else if (raw.startsWith("0") || (!raw.startsWith("+") && digits.startsWith("0"))) {
                      const d = digits.slice(0, 10);
                      const p = [d.slice(0, 4), d.slice(4, 7), d.slice(7, 10)].filter(Boolean);
                      formatted = p.join(" ");
                    } else if (raw === "+" || raw === "") {
                      formatted = raw;
                    }
                    setForm((f) => ({ ...f, phone: formatted }));
                  }}
                  className="input-field w-full"
                  placeholder="0244 000 000"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Street Address *
                </label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  className="input-field w-full"
                  placeholder="12 Osu Badu St, East Legon"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                    className="input-field w-full"
                    placeholder="Accra"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Region
                  </label>
                  <select
                    value={form.region}
                    onChange={(e) => setForm((f) => ({ ...f, region: e.target.value }))}
                    className="input-field w-full"
                  >
                    {GHANA_REGIONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
                  className="w-4 h-4 accent-brand-black"
                />
                <span className="text-sm text-gray-700">Set as default address</span>
              </label>

              {error && <p className="text-red-500 text-sm">{error}</p>}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 btn-outline py-2.5 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 btn-primary py-2.5 text-sm disabled:opacity-60"
                >
                  {saving ? "Saving…" : editId ? "Update Address" : "Save Address"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
