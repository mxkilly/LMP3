"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Package, ChevronDown, ChevronUp } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { customerPaymentMethodLabel } from "@/lib/paymentDisplay";
import type { Order } from "@/types";

const STATUS_STYLES: Record<string, string> = {
  PENDING:    "bg-yellow-100 text-yellow-700",
  CONFIRMED:  "bg-blue-100 text-blue-700",
  PROCESSING: "bg-blue-100 text-blue-700",
  SHIPPED:    "bg-purple-100 text-purple-700",
  DELIVERED:  "bg-green-100 text-green-700",
  CANCELLED:  "bg-red-100 text-red-600",
};

const ORDER_STEPS = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];

function OrderCard({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const stepIndex = ORDER_STEPS.indexOf(order.status);

  return (
    <div className="border border-gray-200">
      {/* Header */}
      <button
        type="button"
        className="w-full flex items-center justify-between p-4 text-left hover:bg-gray-50 transition-colors"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex items-start gap-4">
          <div>
            <p className="font-bold text-sm">{order.orderNumber}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {new Date(order.createdAt).toLocaleDateString("en-GH", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
          <span
            className={`mt-0.5 px-2.5 py-0.5 text-xs font-bold uppercase rounded-full ${
              STATUS_STYLES[order.status] ?? "bg-gray-100 text-gray-600"
            }`}
          >
            {order.status}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-bold text-sm">{formatPrice(order.total)}</span>
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </button>

      {open && (
        <div className="border-t border-gray-100 p-4 space-y-4">
          {/* Progress bar */}
          {order.status !== "CANCELLED" && (
            <div className="flex items-center gap-1">
              {ORDER_STEPS.map((step, i, arr) => {
                const done = ORDER_STEPS.indexOf(step) <= stepIndex;
                return (
                  <div key={step} className="flex items-center flex-1">
                    <div
                      className={`h-2 w-2 rounded-full flex-shrink-0 transition-colors ${
                        done ? "bg-brand-black" : "bg-gray-200"
                      }`}
                    />
                    {i < arr.length - 1 && (
                      <div
                        className={`flex-1 h-0.5 transition-colors ${
                          ORDER_STEPS.indexOf(step) < stepIndex ? "bg-brand-black" : "bg-gray-200"
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Items */}
          <div className="space-y-3">
            {order.items?.map((item) => (
              <div key={item.id} className="flex items-center gap-3">
                {item.imageUrl ? (
                  <div className="relative w-12 h-16 bg-gray-100 flex-shrink-0 overflow-hidden">
                    <Image
                      src={item.imageUrl}
                      alt={item.name}
                      fill
                      className="object-cover"
                      sizes="48px"
                    />
                  </div>
                ) : (
                  <div className="w-12 h-16 bg-gray-100 flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{item.name}</p>
                  {item.size && (
                    <p className="text-xs text-gray-500">Size: {item.size}</p>
                  )}
                  <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                </div>
                <p className="text-sm font-bold flex-shrink-0">
                  {formatPrice(item.price * item.quantity)}
                </p>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="border-t pt-3 space-y-1 text-sm">
            <div className="flex justify-between text-gray-500">
              <span>Subtotal</span>
              <span>{formatPrice(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Discount</span>
                <span>-{formatPrice(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-500">
              <span>Delivery</span>
              <span>
                {order.deliveryFee === 0 ? "FREE" : formatPrice(order.deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between font-black">
              <span>Total</span>
              <span>{formatPrice(order.total)}</span>
            </div>
          </div>

          {/* Delivery info */}
          <div className="text-xs text-gray-400">
            {order.address && <p>Deliver to: {order.address}{order.city ? `, ${order.city}` : ""}</p>}
            <p>Payment: {customerPaymentMethodLabel(order.paymentMethod)}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  const [orders, setOrders]   = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [guest, setGuest]     = useState(false);

  // Track by order number (for guests)
  const [orderNum, setOrderNum]   = useState("");
  const [tracked, setTracked]     = useState<Order | null>(null);
  const [trackError, setTrackError] = useState("");
  const [tracking, setTracking]   = useState(false);

  useEffect(() => {
    fetch("/api/account/orders")
      .then((r) => {
        if (r.status === 401) { setGuest(true); return null; }
        return r.json();
      })
      .then((data) => {
        if (data?.orders) setOrders(data.orders);
      })
      .finally(() => setLoading(false));
  }, []);

  async function trackOrder() {
    if (!orderNum.trim()) return;
    setTracking(true);
    setTrackError("");
    setTracked(null);
    try {
      const res  = await fetch(`/api/orders/${orderNum.trim().toUpperCase()}`);
      const data = await res.json();
      if (!res.ok) setTrackError("Order not found. Check the order number and try again.");
      else setTracked(data.order);
    } catch {
      setTrackError("Network error. Please try again.");
    } finally {
      setTracking(false);
    }
  }

  if (loading) {
    return (
      <div className="container-store py-12 space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-16 bg-gray-100 shimmer" />
        ))}
      </div>
    );
  }

  return (
    <div className="container-store py-8 max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/account" className="text-gray-400 hover:text-gray-600 text-sm">
          Account
        </Link>
        <span className="text-gray-300">/</span>
        <h1 className="font-black text-xl">My Orders</h1>
      </div>

      {/* Logged-in user orders */}
      {!guest && (
        <div className="mb-10">
          {orders.length > 0 ? (
            <div className="space-y-3">
              {orders.map((order) => (
                <OrderCard key={order.id} order={order} />
              ))}
            </div>
          ) : (
            <div className="py-12 text-center border border-gray-100 bg-gray-50">
              <Package size={40} className="mx-auto text-gray-300 mb-3" />
              <p className="font-semibold text-gray-600 mb-1">No orders yet</p>
              <p className="text-sm text-gray-400 mb-5">
                Your orders will appear here once you make a purchase.
              </p>
              <Link href="/shop" className="btn-primary text-sm px-6 py-2.5">
                Start Shopping
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Track by order number (always visible) */}
      <div className="border border-gray-200 p-6">
        <h2 className="font-bold text-sm uppercase tracking-widest mb-1">
          Track an Order
        </h2>
        <p className="text-xs text-gray-400 mb-4">
          Enter your order number from your confirmation (e.g. LMP-ABC123-XYZ)
        </p>
        <div className="flex gap-3">
          <input
            type="text"
            value={orderNum}
            onChange={(e) => setOrderNum(e.target.value.toUpperCase().replace(/[^A-Z0-9\-]/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && trackOrder()}
            className="input-field flex-1 uppercase tracking-wider"
            placeholder="LMP-ABC123-XYZ"
            maxLength={30}
          />
          <button
            onClick={trackOrder}
            disabled={tracking || !orderNum.trim()}
            className="btn-primary px-6 flex-shrink-0"
          >
            {tracking ? "..." : "Track"}
          </button>
        </div>
        {trackError && (
          <p className="text-brand-red text-sm mt-2">{trackError}</p>
        )}

        {tracked && (
          <div className="mt-4 border-t pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-black">{tracked.orderNumber}</p>
                <p className="text-xs text-gray-500">
                  {new Date(tracked.createdAt).toLocaleDateString("en-GH", {
                    year: "numeric", month: "long", day: "numeric",
                  })}
                </p>
              </div>
              <span
                className={`px-3 py-1 text-xs font-bold uppercase rounded-full ${
                  STATUS_STYLES[tracked.status] ?? "bg-gray-100 text-gray-600"
                }`}
              >
                {tracked.status}
              </span>
            </div>

            {tracked.status !== "CANCELLED" && (
              <div className="flex items-center gap-1">
                {ORDER_STEPS.map((step, i, arr) => {
                  const done = ORDER_STEPS.indexOf(step) <= ORDER_STEPS.indexOf(tracked.status);
                  return (
                    <div key={step} className="flex items-center flex-1">
                      <div className={`h-2 w-2 rounded-full flex-shrink-0 ${done ? "bg-brand-black" : "bg-gray-200"}`} />
                      {i < arr.length - 1 && (
                        <div className={`flex-1 h-0.5 ${ORDER_STEPS.indexOf(step) < ORDER_STEPS.indexOf(tracked.status) ? "bg-brand-black" : "bg-gray-200"}`} />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-between font-bold text-sm">
              <span>Total</span>
              <span>{formatPrice(tracked.total)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
