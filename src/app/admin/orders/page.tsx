"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { formatPrice } from "@/lib/utils";
import { canTransitionOrder, canTransitionPayment, type OrderStatus, type PaymentStatus } from "@/lib/commerceRules";
import { Download, ChevronDown, ChevronUp, Truck, StickyNote, AlertCircle, RotateCcw } from "lucide-react";

const STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];
const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUND_PENDING", "REFUNDED", "REVERSED"];
const STATUS_STYLES: Record<string, string> = {
  PENDING: "text-yellow-700 bg-yellow-100", CONFIRMED: "text-blue-700 bg-blue-100",
  PROCESSING: "text-indigo-700 bg-indigo-100", SHIPPED: "text-purple-700 bg-purple-100",
  DELIVERED: "text-green-700 bg-green-100", CANCELLED: "text-red-700 bg-red-100",
};

type RequestRecord = { id: string; type: string; reason: string; details?: string | null; status: string; adminNotes?: string | null; createdAt: string };
type Item = { id: string; name: string; size?: string | null; color?: string | null; quantity: number; price: number };
type Order = {
  id: string; orderNumber: string; name: string; email: string; phone: string; city: string; address: string; region: string;
  paymentMethod: string; paymentStatus: string; total: number; status: string; trackingNumber?: string | null;
  adminNotes?: string | null; cancelReason?: string | null; createdAt: string; items: Item[]; requests: RequestRecord[];
};

export default function AdminOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingTracking, setEditingTracking] = useState<Record<string, string>>({});
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});
  const [requestNotes, setRequestNotes] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page) });
    if (filterStatus) params.set("status", filterStatus);
    const response = await fetch(`/api/admin/orders?${params}`);
    if (response.status === 401) { router.push("/admin/login"); return; }
    const payload = await response.json();
    if (!response.ok) setError(payload.error || "Unable to load orders.");
    else { setOrders(payload.orders || []); setTotal(payload.total || 0); }
    setLoading(false);
  }, [filterStatus, page, router]);

  useEffect(() => { void loadOrders(); }, [loadOrders]);

  async function patchOrder(id: string, changes: Record<string, unknown>) {
    setError(""); setSavingId(id);
    const response = await fetch("/api/admin/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...changes }) });
    const payload = await response.json();
    if (!response.ok) setError(payload.error || "Unable to update order.");
    else await loadOrders();
    setSavingId(null);
    return response.ok;
  }

  async function updateStatus(order: Order, status: string) {
    const cancelReason = status === "CANCELLED" && order.status !== "CANCELLED"
      ? window.prompt("Enter the cancellation reason. Stock will be restored after confirmation:")?.trim()
      : undefined;
    if (status === "CANCELLED" && !cancelReason) return;
    await patchOrder(order.id, { status, ...(cancelReason ? { cancelReason } : {}) });
  }

  async function saveOrderDetails(order: Order) {
    await patchOrder(order.id, { trackingNumber: editingTracking[order.id] ?? "", adminNotes: editingNotes[order.id] ?? "" });
  }

  async function reviewRequest(orderId: string, requestId: string, status: "APPROVED" | "REJECTED" | "COMPLETED") {
    setError(""); setSavingId(requestId);
    const response = await fetch("/api/admin/order-requests", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, status, adminNotes: requestNotes[requestId] ?? "" }),
    });
    const payload = await response.json();
    if (!response.ok) setError(payload.error || "Unable to review request.");
    else await loadOrders();
    setSavingId(null);
    void orderId;
  }

  function toggleExpand(order: Order) {
    setExpandedId((current) => current === order.id ? null : order.id);
    setEditingTracking((current) => ({ ...current, [order.id]: current[order.id] ?? order.trackingNumber ?? "" }));
    setEditingNotes((current) => ({ ...current, [order.id]: current[order.id] ?? order.adminNotes ?? "" }));
  }

  return (
    <AdminShell>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-black">Orders ({total})</h1>
          <div className="flex items-center gap-3">
            <select value={filterStatus} onChange={(event) => { setFilterStatus(event.target.value); setPage(1); }} className="border border-gray-300 px-3 py-2 text-sm">
              <option value="">All Statuses</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}
            </select>
            <a href={`/api/admin/export/orders${filterStatus ? `?status=${filterStatus}` : ""}`} className="flex items-center gap-2 border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"><Download size={15} /> Export CSV</a>
          </div>
        </div>
        {error && <div className="mb-4 flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5" />{error}</div>}

        {loading ? <div className="space-y-3">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-16 rounded bg-gray-100 shimmer" />)}</div> : (
          <div className="overflow-x-auto rounded-sm border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-widest text-gray-500"><tr>
                <th className="w-8 px-4 py-3" /><th className="px-4 py-3 text-left">Order #</th><th className="px-4 py-3 text-left">Customer</th><th className="px-4 py-3 text-left">Payment</th><th className="px-4 py-3 text-left">Total</th><th className="px-4 py-3 text-left">Status</th><th className="px-4 py-3 text-left">Date</th>
              </tr></thead>
              <tbody>
                {orders.map((order) => (
                  <Fragment key={order.id}>
                    <tr className="border-t border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-3"><button type="button" onClick={() => toggleExpand(order)} className="text-gray-400 hover:text-brand-black">{expandedId === order.id ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</button></td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-600">{order.orderNumber}{order.requests?.some((entry) => entry.status === "PENDING") && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-700">REQUEST</span>}</td>
                      <td className="px-4 py-3"><div className="font-medium">{order.name}</div><div className="text-xs text-gray-400">{order.phone}</div></td>
                      <td className="px-4 py-3"><div className="text-xs capitalize">{order.paymentMethod?.replace(/-/g, " ")}</div><select value={order.paymentStatus} disabled={savingId === order.id || order.paymentMethod === "paystack"} aria-label={`Payment status for ${order.orderNumber}`} title={order.paymentMethod === "paystack" ? "Managed by verified Paystack events" : undefined} onChange={(event) => void patchOrder(order.id, { paymentStatus: event.target.value })} className="mt-1 rounded border border-gray-200 bg-white px-1 py-0.5 text-[10px] font-bold disabled:cursor-not-allowed disabled:bg-gray-100">{PAYMENT_STATUSES.filter((status) => canTransitionPayment(order.paymentStatus as PaymentStatus, status as PaymentStatus)).map((status) => <option key={status}>{status}</option>)}</select></td>
                      <td className="px-4 py-3 font-semibold">{formatPrice(order.total)}</td>
                      <td className="px-4 py-3"><select value={order.status} disabled={savingId === order.id} onChange={(event) => void updateStatus(order, event.target.value)} className={`cursor-pointer rounded-full border-0 px-2 py-1 text-xs font-bold ${STATUS_STYLES[order.status] || "bg-gray-100 text-gray-600"}`}>{STATUSES.filter((status) => canTransitionOrder(order.status as OrderStatus, status as OrderStatus)).map((status) => <option key={status}>{status}</option>)}</select></td>
                      <td className="px-4 py-3 text-xs text-gray-400">{new Date(order.createdAt).toLocaleDateString("en-GH")}</td>
                    </tr>
                    {expandedId === order.id && (
                      <tr className="border-t border-gray-100 bg-gray-50"><td /><td colSpan={6} className="px-4 py-5">
                        <div className="grid gap-5 lg:grid-cols-2">
                          <div className="space-y-4">
                            <div className="grid gap-3 sm:grid-cols-2">
                              <label className="text-xs font-bold uppercase tracking-widest"><span className="mb-1 flex items-center gap-1"><Truck size={12} /> Tracking Number</span><input value={editingTracking[order.id] ?? ""} onChange={(event) => setEditingTracking((current) => ({ ...current, [order.id]: event.target.value }))} className="w-full border border-gray-300 px-3 py-2 text-sm font-mono normal-case tracking-normal" /></label>
                              <label className="text-xs font-bold uppercase tracking-widest"><span className="mb-1 flex items-center gap-1"><StickyNote size={12} /> Internal Notes</span><input value={editingNotes[order.id] ?? ""} onChange={(event) => setEditingNotes((current) => ({ ...current, [order.id]: event.target.value }))} className="w-full border border-gray-300 px-3 py-2 text-sm normal-case tracking-normal" /></label>
                            </div>
                            <button type="button" onClick={() => void saveOrderDetails(order)} disabled={savingId === order.id} className="btn-primary px-5 py-2 text-xs disabled:opacity-60">Save Details</button>
                            <div><p className="mb-2 text-xs font-bold uppercase tracking-widest">Items</p>{order.items.map((item) => <p key={item.id} className="text-xs text-gray-600">{item.quantity} × {item.name}{item.size ? ` · ${item.size}` : ""}{item.color ? ` · ${item.color}` : ""}</p>)}</div>
                          </div>
                          <div>
                            <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest"><RotateCcw size={13} /> Customer Requests</p>
                            {order.requests?.length ? <div className="space-y-3">{order.requests.map((request) => <div key={request.id} className="border border-gray-200 bg-white p-3 text-sm"><div className="flex items-center justify-between"><strong>{request.type === "RETURN" ? "Return" : "Cancellation"}</strong><span className="text-[10px] font-bold">{request.status}</span></div><p className="mt-1 text-gray-600">{request.reason}</p>{request.details && <p className="mt-1 text-xs text-gray-400">{request.details}</p>}{request.status === "PENDING" && <><textarea value={requestNotes[request.id] ?? ""} onChange={(event) => setRequestNotes((current) => ({ ...current, [request.id]: event.target.value }))} placeholder="Response or internal review note" rows={2} className="mt-3 w-full border border-gray-300 p-2 text-xs" /><div className="mt-2 flex gap-2"><button type="button" disabled={savingId === request.id} onClick={() => void reviewRequest(order.id, request.id, "APPROVED")} className="bg-green-700 px-3 py-1.5 text-xs font-bold text-white">Approve</button><button type="button" disabled={savingId === request.id} onClick={() => void reviewRequest(order.id, request.id, "REJECTED")} className="bg-red-700 px-3 py-1.5 text-xs font-bold text-white">Reject</button></div></>}{request.type === "RETURN" && request.status === "APPROVED" && <><textarea value={requestNotes[request.id] ?? request.adminNotes ?? ""} onChange={(event) => setRequestNotes((current) => ({ ...current, [request.id]: event.target.value }))} placeholder="Record the completed refund, exchange or other resolution" rows={2} className="mt-3 w-full border border-gray-300 p-2 text-xs" /><button type="button" disabled={savingId === request.id} onClick={() => void reviewRequest(order.id, request.id, "COMPLETED")} className="mt-2 bg-brand-black px-3 py-1.5 text-xs font-bold text-white">Mark return completed</button></>}</div>)}</div> : <p className="text-xs text-gray-400">No customer requests.</p>}
                          </div>
                        </div>
                      </td></tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > 20 && <div className="mt-4 flex flex-wrap gap-2">{Array.from({ length: Math.ceil(total / 20) }).map((_, index) => <button key={index} type="button" onClick={() => setPage(index + 1)} className={`border px-3 py-1.5 text-sm ${page === index + 1 ? "border-brand-black bg-brand-black text-white" : "border-gray-300"}`}>{index + 1}</button>)}</div>}
    </AdminShell>
  );
}
