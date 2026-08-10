"use client";

import { useCallback, useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft, Package, Truck, CheckCircle, Clock, XCircle, Printer, RotateCcw,
} from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { customerOrderEventNote, customerPaymentMethodLabel } from "@/lib/paymentDisplay";

interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  size: string | null;
  color: string | null;
  imageUrl: string | null;
}

interface OrderStatusEventRecord {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  paymentStatus: string | null;
  actor: string;
  note: string | null;
  createdAt: string;
}

interface OrderRequestRecord {
  id: string;
  type: "CANCELLATION" | "RETURN";
  reason: string;
  details: string | null;
  status: string;
  adminNotes: string | null;
  createdAt: string;
}

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  deliveryMethod: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  giftCardCode: string | null;
  giftCardAmount: number;
  total: number;
  couponCode: string | null;
  trackingNumber: string | null;
  notes: string | null;
  createdAt: string;
  items: OrderItem[];
  requests: OrderRequestRecord[];
  statusEvents: OrderStatusEventRecord[];
}

const STATUS_STEPS = [
  { key: "PENDING",    label: "Ordered",    icon: Clock },
  { key: "CONFIRMED",  label: "Confirmed",  icon: CheckCircle },
  { key: "PROCESSING", label: "Processing", icon: Package },
  { key: "SHIPPED",    label: "Shipped",    icon: Truck },
  { key: "DELIVERED",  label: "Delivered",  icon: CheckCircle },
];

const STATUS_ORDER: Record<string, number> = {
  PENDING: 0, CONFIRMED: 1, PROCESSING: 2, SHIPPED: 3, DELIVERED: 4, CANCELLED: -1,
};

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = use(params);
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [requestType, setRequestType] = useState<"CANCELLATION" | "RETURN">("CANCELLATION");
  const [requestReason, setRequestReason] = useState("");
  const [requestDetails, setRequestDetails] = useState("");
  const [requestError, setRequestError] = useState("");
  const [requestSaving, setRequestSaving] = useState(false);

  const loadOrder = useCallback(() => {
    return fetch(`/api/account/orders/${encodeURIComponent(orderNumber)}`, { cache: "no-store" })
      .then((r) => {
        if (r.status === 401) { router.push("/auth/login"); return null; }
        if (r.status === 404) { setNotFound(true); return null; }
        return r.json();
      })
      .then((d) => { if (d?.order) setOrder(d.order); })
      .finally(() => setLoading(false));
  }, [orderNumber, router]);

  useEffect(() => { void loadOrder(); }, [loadOrder]);

  async function submitRequest(event: React.FormEvent) {
    event.preventDefault();
    setRequestError("");
    setRequestSaving(true);
    const response = await fetch(`/api/account/orders/${encodeURIComponent(orderNumber)}/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: order?.status === "DELIVERED" ? "RETURN" : requestType, reason: requestReason, details: requestDetails }),
    });
    const payload = await response.json();
    if (!response.ok) setRequestError(payload.error || "Unable to submit request.");
    else {
      setRequestReason("");
      setRequestDetails("");
      await loadOrder();
    }
    setRequestSaving(false);
  }

  if (loading) {
    return (
      <div className="container-store py-8">
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 shimmer rounded" />
          ))}
        </div>
      </div>
    );
  }

  if (notFound || !order) {
    return (
      <div className="container-store py-20 text-center">
        <p className="text-xl font-bold mb-2">Order not found</p>
        <p className="text-gray-500 mb-6 text-sm">
          This order doesn&apos;t belong to your account or doesn&apos;t exist.
        </p>
        <Link href="/account/orders" className="btn-primary">
          Back to Orders
        </Link>
      </div>
    );
  }

  const statusIdx = STATUS_ORDER[order.status] ?? 0;
  const isCancelled = order.status === "CANCELLED";
  const canCancel = ["PENDING", "CONFIRMED", "PROCESSING"].includes(order.status);
  const canReturn = order.status === "DELIVERED";
  const hasPendingRequest = order.requests?.some((request) => request.status === "PENDING");

  return (
    <div className="container-store py-8 max-w-2xl">
      {/* Back */}
      <Link
        href="/account/orders"
        className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-brand-black mb-6 transition-colors"
      >
        <ArrowLeft size={13} />
        All orders
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3 mb-6">
        <div>
          <h1 className="font-black text-2xl">{order.orderNumber}</h1>
          <p className="text-xs text-gray-400 mt-0.5">
            Placed {new Date(order.createdAt).toLocaleDateString("en-GH", {
              year: "numeric", month: "long", day: "numeric",
            })}
          </p>
        </div>
        <div className="flex gap-2">
          <span
            className={`text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full ${
              order.status === "DELIVERED"  ? "bg-green-100 text-green-700" :
              order.status === "CANCELLED"  ? "bg-red-100 text-red-600"    :
              order.status === "SHIPPED"    ? "bg-blue-100 text-blue-700"  :
                                              "bg-yellow-100 text-yellow-700"
            }`}
          >
            {order.status}
          </span>
          <span
            className={`text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full ${
              order.paymentStatus === "PAID" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
            }`}
          >
            {order.paymentStatus}
          </span>
        </div>
      </div>

      {/* Progress */}
      {!isCancelled && (
        <div className="bg-gray-50 border border-gray-200 p-5 mb-6">
          <div className="flex items-center">
            {STATUS_STEPS.map((step, i) => {
              const active   = i <= statusIdx;
              const current  = i === statusIdx;
              const Icon     = step.icon;
              return (
                <div key={step.key} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center gap-1">
                    <div
                      className={`h-8 w-8 rounded-full flex items-center justify-center transition-colors ${
                        active ? "bg-brand-black text-white" : "bg-gray-200 text-gray-400"
                      } ${current ? "ring-2 ring-brand-black ring-offset-2" : ""}`}
                    >
                      <Icon size={14} />
                    </div>
                    <span className={`text-[9px] font-bold uppercase tracking-wider ${active ? "text-brand-black" : "text-gray-400"}`}>
                      {step.label}
                    </span>
                  </div>
                  {i < STATUS_STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-1 mb-4 ${i < statusIdx ? "bg-brand-black" : "bg-gray-200"}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isCancelled && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-4 py-3 mb-6 text-sm text-red-700">
          <XCircle size={16} />
          This order was cancelled.
        </div>
      )}

      {order.trackingNumber && (
        <div className="bg-blue-50 border border-blue-200 px-4 py-3 mb-6 text-sm text-blue-800 flex items-center gap-2">
          <Truck size={15} />
          <span>Tracking: <strong>{order.trackingNumber}</strong></span>
          <Link href={`/track/${order.orderNumber}`} className="ml-auto underline text-xs">
            Track order →
          </Link>
        </div>
      )}

      {/* Items */}
      <div className="border border-gray-200 bg-white mb-6">
        <div className="px-4 py-3 border-b border-gray-100">
          <p className="font-bold text-sm uppercase tracking-widest">
            Items ({order.items.length})
          </p>
        </div>
        <div className="divide-y divide-gray-100">
          {order.items.map((item) => (
            <div key={item.id} className="flex gap-3 px-4 py-3">
              <div className="relative w-14 h-16 flex-shrink-0 bg-gray-100 overflow-hidden">
                {item.imageUrl ? (
                  <Image
                    src={item.imageUrl}
                    alt={item.name}
                    fill
                    className="object-cover"
                    sizes="56px"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-300">
                    <Package size={20} />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm leading-tight truncate">{item.name}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {[item.size, item.color].filter(Boolean).join(" · ")} × {item.quantity}
                </p>
              </div>
              <p className="font-bold text-sm flex-shrink-0">{formatPrice(item.price * item.quantity)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Summary + Address */}
      <div className="grid sm:grid-cols-2 gap-4 mb-6">
        {/* Totals */}
        <div className="border border-gray-200 bg-white p-4 space-y-2 text-sm">
          <p className="font-bold text-xs uppercase tracking-widest mb-3">Summary</p>
          <div className="flex justify-between">
            <span className="text-gray-500">Subtotal</span>
            <span>{formatPrice(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-green-600">
              <span>Discount {order.couponCode && `(${order.couponCode})`}</span>
              <span>-{formatPrice(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-gray-500">Delivery</span>
            <span>{order.deliveryFee === 0 ? "FREE" : formatPrice(order.deliveryFee)}</span>
          </div>
          {order.giftCardAmount > 0 && (
            <div className="flex justify-between text-green-600">
              <span>Gift card{order.giftCardCode ? ` (${order.giftCardCode})` : ""}</span>
              <span>-{formatPrice(order.giftCardAmount)}</span>
            </div>
          )}
          <div className="flex justify-between font-black border-t border-gray-100 pt-2">
            <span>Total</span>
            <span>{formatPrice(order.total)}</span>
          </div>
          <p className="text-xs text-gray-400 pt-1">
            Via {customerPaymentMethodLabel(order.paymentMethod)}
          </p>
        </div>

        {/* Delivery info */}
        <div className="border border-gray-200 bg-white p-4 text-sm">
          <p className="font-bold text-xs uppercase tracking-widest mb-3">Delivery</p>
          <p className="font-medium">{order.name}</p>
          <p className="text-gray-500 text-xs mt-1 leading-relaxed">
            {order.address}<br />
            {[order.city, order.region].filter(Boolean).join(", ")}
          </p>
          {order.phone && <p className="text-xs text-gray-500 mt-1">{order.phone}</p>}
          <p className="text-xs text-brand-gold-dark font-semibold mt-2 capitalize">
            {order.deliveryMethod} delivery
          </p>
        </div>
      </div>

      {order.notes && (
        <div className="bg-gray-50 border border-gray-200 px-4 py-3 text-sm text-gray-600 mb-6">
          <span className="font-semibold">Note: </span>{order.notes}
        </div>
      )}

      {(order.statusEvents?.length ?? 0) > 0 && (
        <div className="mb-6 border border-gray-200 bg-white p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest">Order Timeline</p>
          <ol className="space-y-3">
            {order.statusEvents.map((event) => (
              <li key={event.id} className="relative border-l-2 border-gray-200 pl-4 text-sm">
                <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-brand-gold" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">{event.toStatus.replace(/_/g, " ")}</span>
                  <time className="text-[11px] text-gray-400" dateTime={event.createdAt}>
                    {new Date(event.createdAt).toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" })}
                  </time>
                </div>
                {event.paymentStatus && <p className="mt-0.5 text-xs text-gray-500">Payment: {event.paymentStatus}</p>}
                {event.note && <p className="mt-1 text-xs text-gray-500">{customerOrderEventNote(event.note)}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}

      {(order.requests?.length ?? 0) > 0 && (
        <div className="mb-6 border border-gray-200 bg-white p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest">Service Requests</p>
          <div className="space-y-3">
            {order.requests.map((request) => (
              <div key={request.id} className="border-l-2 border-brand-gold pl-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{request.type === "RETURN" ? "Return" : "Cancellation"}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${request.status === "APPROVED" ? "bg-green-100 text-green-700" : request.status === "REJECTED" ? "bg-red-100 text-red-700" : "bg-yellow-100 text-yellow-700"}`}>{request.status}</span>
                </div>
                <p className="mt-1 text-gray-600">{request.reason}</p>
                {request.adminNotes && <p className="mt-1 text-xs text-gray-500">Store response: {request.adminNotes}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {(canCancel || canReturn) && !hasPendingRequest && (
        <form onSubmit={submitRequest} className="mb-6 border border-gray-200 bg-gray-50 p-4">
          <div className="mb-3 flex items-center gap-2"><RotateCcw size={15} /><p className="text-xs font-bold uppercase tracking-widest">Request help with this order</p></div>
          {canCancel && canReturn ? (
            <select value={requestType} onChange={(event) => setRequestType(event.target.value as "CANCELLATION" | "RETURN")} className="input-field mb-3 w-full text-sm">
              <option value="CANCELLATION">Cancellation request</option><option value="RETURN">Return request</option>
            </select>
          ) : <p className="mb-3 text-sm font-semibold">{canReturn ? "Return request" : "Cancellation request"}</p>}
          <input value={requestReason} onChange={(event) => setRequestReason(event.target.value)} required minLength={3} maxLength={200} placeholder="Reason" className="input-field mb-3 w-full text-sm" />
          <textarea value={requestDetails} onChange={(event) => setRequestDetails(event.target.value)} maxLength={1500} rows={3} placeholder="Add item names, sizes or other useful details" className="input-field mb-3 w-full resize-y text-sm" />
          {requestError && <p className="mb-3 text-xs text-red-600">{requestError}</p>}
          <button type="submit" disabled={requestSaving} className="btn-primary px-5 py-2.5 text-xs disabled:opacity-60">{requestSaving ? "Submitting…" : "Submit Request"}</button>
          <p className="mt-2 text-[11px] text-gray-400">Submitting a request does not approve it automatically. The store will review it.</p>
        </form>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => window.print()} className="btn-outline flex items-center gap-2 px-4 py-2.5 text-sm"><Printer size={14} /> Print Receipt</button>
        <Link href="/account/orders" className="btn-outline text-sm px-6 py-2.5">
          All Orders
        </Link>
        {order.trackingNumber && (
          <Link href={`/track/${order.orderNumber}`} className="btn-primary text-sm px-6 py-2.5">
            Track Order
          </Link>
        )}
        <Link href="/shop" className="btn-primary text-sm px-6 py-2.5 ml-auto">
          Shop Again
        </Link>
      </div>
    </div>
  );
}
