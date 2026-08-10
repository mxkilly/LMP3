"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { Bell, Mail, Trash2, Send, RefreshCw, ChevronDown, ChevronUp } from "lucide-react";

interface Notification {
  id: string;
  email: string;
  productId: string;
  size: string | null;
  createdAt: string;
  product: { id: string; name: string; slug: string } | null;
}

interface ProductGroup {
  product: { id: string; name: string; slug: string } | null;
  count: number;
  notifications: Notification[];
}

export default function StockNotificationsPage() {
  const router = useRouter();
  const [groups, setGroups]     = useState<ProductGroup[]>([]);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [sending, setSending]   = useState<Record<string, boolean>>({});
  const [sentMsg, setSentMsg]   = useState<Record<string, string>>({});

  function load() {
    setLoading(true);
    fetch("/api/admin/stock-notifications")
      .then((r) => {
        if (r.status === 401) { router.push("/admin/login"); return null; }
        return r.json();
      })
      .then((d) => {
        if (d) { setGroups(d.byProduct || []); setTotal(d.total || 0); }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function triggerNotification(productId: string) {
    setSending((p) => ({ ...p, [productId]: true }));
    setSentMsg((p) => ({ ...p, [productId]: "" }));
    try {
      const res = await fetch("/api/admin/stock-notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = await res.json();
      setSentMsg((p) => ({ ...p, [productId]: data.message }));
      // Refresh list after sending
      setTimeout(() => load(), 800);
    } finally {
      setSending((p) => ({ ...p, [productId]: false }));
    }
  }

  async function deleteNotification(id: string, productId: string) {
    await fetch("/api/admin/stock-notifications", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setGroups((prev) =>
      prev.map((g) =>
        g.product?.id === productId
          ? { ...g, count: g.count - 1, notifications: g.notifications.filter((n) => n.id !== id) }
          : g
      ).filter((g) => g.count > 0)
    );
    setTotal((t) => t - 1);
  }

  return (
    <AdminShell>
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-black flex items-center gap-2">
              <Bell size={22} />
              Back-in-Stock Notifications
            </h1>
            <p className="text-sm text-gray-500 mt-1">{total} subscriber{total !== 1 ? "s" : ""} waiting</p>
          </div>
          <button onClick={load} className="p-2 border border-gray-300 hover:bg-gray-50">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        {/* Explanation box */}
        <div className="bg-blue-50 border border-blue-100 p-4 text-sm text-blue-800 mb-6">
          <p className="font-semibold mb-1">How it works</p>
          <p>Customers who clicked &quot;Notify Me&quot; on out-of-stock products are listed here.
          When you restock a product, click <strong>Send Notifications</strong> to email all subscribers.
          Emails require <code className="font-mono text-xs bg-blue-100 px-1">RESEND_API_KEY</code> in your .env.</p>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 bg-gray-100 shimmer" />)}
          </div>
        ) : groups.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <Bell size={48} className="mx-auto mb-4 opacity-20" />
            <p className="text-lg font-semibold">No subscribers yet</p>
            <p className="text-sm mt-1">Customers will appear here when they sign up on out-of-stock product pages</p>
          </div>
        ) : (
          <div className="space-y-3">
            {groups.map((group) => {
              const pid = group.product?.id ?? "unknown";
              const isExpanded = expanded[pid];
              const isSending = sending[pid];
              const msg = sentMsg[pid];

              return (
                <div key={pid} className="border border-gray-200 bg-white">
                  {/* Product header */}
                  <div className="flex items-center justify-between px-4 py-3">
                    <button
                      onClick={() => setExpanded((e) => ({ ...e, [pid]: !isExpanded }))}
                      className="flex items-center gap-3 flex-1 text-left"
                    >
                      <span className="font-semibold text-sm">
                        {group.product?.name ?? "Unknown product"}
                      </span>
                      <span className="bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded-full font-bold">
                        {group.count} waiting
                      </span>
                      {isExpanded ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
                    </button>

                    <div className="flex items-center gap-3">
                      {msg && (
                        <span className="text-xs text-green-600 font-semibold">{msg}</span>
                      )}
                      <button
                        onClick={() => triggerNotification(pid)}
                        disabled={isSending}
                        className="flex items-center gap-1.5 bg-brand-black text-white text-xs px-4 py-2 hover:bg-gray-800 transition-colors disabled:opacity-50"
                      >
                        {isSending ? <RefreshCw size={12} className="animate-spin" /> : <Send size={12} />}
                        {isSending ? "Sending…" : "Send Notifications"}
                      </button>
                    </div>
                  </div>

                  {/* Subscriber list */}
                  {isExpanded && (
                      <div className="max-w-full overflow-x-auto overscroll-x-contain border-t border-gray-100">
                        <table className="w-full min-w-[44rem] text-sm">
                        <thead className="bg-gray-50 text-xs text-gray-400 uppercase tracking-widest">
                          <tr>
                            <th className="text-left px-4 py-2"><Mail size={11} className="inline mr-1" />Email</th>
                            <th className="text-left px-4 py-2">Size</th>
                            <th className="text-left px-4 py-2">Signed Up</th>
                            <th className="px-4 py-2" />
                          </tr>
                        </thead>
                        <tbody>
                          {group.notifications.map((n) => (
                            <tr key={n.id} className="border-t border-gray-50 hover:bg-gray-50">
                              <td className="px-4 py-2 font-mono text-xs">{n.email}</td>
                              <td className="px-4 py-2 text-xs text-gray-500">{n.size ?? "Any"}</td>
                              <td className="px-4 py-2 text-xs text-gray-400">
                                {new Date(n.createdAt).toLocaleDateString("en-GH")}
                              </td>
                              <td className="px-4 py-2 text-right">
                                <button
                                  onClick={() => deleteNotification(n.id, pid)}
                                  className="text-gray-300 hover:text-red-500 transition-colors"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
    </AdminShell>
  );
}
