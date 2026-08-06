"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";
import { Gift, Copy, Plus, Trash2, RefreshCw, CheckCircle, XCircle } from "lucide-react";
import { formatPrice } from "@/lib/utils";

interface GiftCard {
  id: string;
  code: string;
  initialValue: number;
  balance: number;
  purchasedBy: string | null;
  redeemedBy: string | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
  transactions?: Array<{ id: string; type: string; amount: number; balanceAfter: number; note: string | null; createdAt: string }>;
}

export default function GiftCardsPage() {
  const router = useRouter();
  const [cards, setCards]       = useState<GiftCard[]>([]);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(true);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied]     = useState<string | null>(null);
  const [message, setMessage]   = useState("");

  const [form, setForm] = useState({
    value: "",
    purchasedBy: "",
    expiresAt: "",
    count: "1",
  });

  function load() {
    setLoading(true);
    fetch("/api/admin/gift-cards")
      .then((r) => {
        if (r.status === 401) { router.push("/admin/login"); return null; }
        return r.json();
      })
      .then((d) => { if (d) { setCards(d.cards || []); setTotal(d.total || 0); } })
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/gift-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          value: parseFloat(form.value),
          purchasedBy: form.purchasedBy || undefined,
          expiresAt: form.expiresAt || undefined,
          count: parseInt(form.count) || 1,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || "Unable to create gift card.");
      setForm({ value: "", purchasedBy: "", expiresAt: "", count: "1" });
      setMessage(`Created ${payload.cards?.length || 1} gift card${payload.cards?.length === 1 ? "" : "s"}.`);
      load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create gift card.");
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(id: string, current: boolean) {
    setMessage("");
    const response = await fetch("/api/admin/gift-cards", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: !current }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(payload.error || "Unable to update gift card.");
      return;
    }
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, isActive: !current } : c)));
  }

  async function deleteCard(id: string) {
    if (!confirm("Delete this unused gift card? Cards with transaction history will be disabled instead.")) return;
    setMessage("");
    const response = await fetch("/api/admin/gift-cards", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(payload.error || "Unable to remove gift card.");
      return;
    }
    if (payload.deleted) {
      setCards((prev) => prev.filter((card) => card.id !== id));
      setTotal((total) => Math.max(0, total - 1));
      setMessage("Unused gift card deleted.");
    } else {
      setCards((prev) => prev.map((card) => card.id === id ? { ...card, isActive: false } : card));
      setMessage("Gift card has transaction history and was disabled instead of deleted.");
    }
  }

  function copyCode(code: string) {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopied(code);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8 overflow-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-black flex items-center gap-2">
              <Gift size={22} />
              Gift Cards
            </h1>
            <p className="text-sm text-gray-500 mt-1">{total} card{total !== 1 ? "s" : ""} generated</p>
          </div>
          <button onClick={load} className="p-2 border border-gray-300 hover:bg-gray-50 cursor-pointer">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        {/* Create form */}
        <div className="bg-white border border-gray-200 p-5 mb-6">
          <h2 className="font-bold text-sm uppercase tracking-widest mb-4">Generate Gift Cards</h2>
          <form onSubmit={handleCreate} className="grid sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Value (GH₵) <span className="text-brand-red">*</span>
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                placeholder="e.g. 50"
                value={form.value}
                onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Purchased By (email)</label>
              <input
                type="email"
                placeholder="Optional"
                value={form.purchasedBy}
                onChange={(e) => setForm((f) => ({ ...f, purchasedBy: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Expires</label>
              <input
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                className="input-field"
              />
            </div>
            <div className="flex gap-2">
              <div className="w-16 flex-shrink-0">
                <label className="block text-xs font-semibold mb-1">Qty</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={form.count}
                  onChange={(e) => setForm((f) => ({ ...f, count: e.target.value }))}
                  className="input-field"
                />
              </div>
              <button
                type="submit"
                disabled={creating || !form.value}
                className="btn-primary flex items-center gap-2 text-sm px-4 py-2.5 self-end flex-1 justify-center disabled:opacity-60"
              >
                <Plus size={15} />
                {creating ? "Creating…" : "Generate"}
              </button>
            </div>
          </form>
        </div>

        {message && <p className="mb-4 border border-gray-200 bg-white px-4 py-3 text-sm">{message}</p>}

        {/* Cards table */}
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-12 bg-gray-100 shimmer" />)}
          </div>
        ) : cards.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <Gift size={48} className="mx-auto mb-4 opacity-20" />
            <p className="text-lg font-semibold">No gift cards yet</p>
            <p className="text-sm mt-1">Generate your first gift card above</p>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-widest">
                <tr>
                  <th className="text-left px-4 py-3">Code</th>
                  <th className="text-left px-4 py-3">Value</th>
                  <th className="text-left px-4 py-3">Balance</th>
                  <th className="text-left px-4 py-3">Purchased By</th>
                  <th className="text-left px-4 py-3">Expires</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Created</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {cards.map((card) => {
                  const used = card.balance < card.initialValue;
                  const depleted = card.balance <= 0;
                  return (
                    <tr key={card.id} className="border-t border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <code className="font-mono text-xs bg-gray-100 px-2 py-0.5">{card.code}</code>
                          <button
                            type="button"
                            onClick={() => copyCode(card.code)}
                            className="text-gray-400 hover:text-brand-black cursor-pointer"
                            title="Copy"
                          >
                            {copied === card.code ? <CheckCircle size={13} className="text-green-500" /> : <Copy size={13} />}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold">{formatPrice(card.initialValue)}</td>
                      <td className="px-4 py-3">
                        <span className={`font-semibold ${depleted ? "text-red-500" : used ? "text-yellow-600" : "text-green-600"}`}>
                          {formatPrice(card.balance)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">{card.purchasedBy ?? "—"}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">
                        {card.expiresAt
                          ? new Date(card.expiresAt).toLocaleDateString("en-GH")
                          : "Never"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleActive(card.id, card.isActive)}
                          className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold border transition-colors cursor-pointer ${
                            card.isActive
                              ? "bg-green-100 text-green-700 border-green-200"
                              : "bg-gray-100 text-gray-500 border-gray-200"
                          }`}
                        >
                          {card.isActive ? <CheckCircle size={10} /> : <XCircle size={10} />}
                          {card.isActive ? "Active" : "Disabled"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400">
                        {new Date(card.createdAt).toLocaleDateString("en-GH")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteCard(card.id)}
                          className="text-gray-300 hover:text-red-500 transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
