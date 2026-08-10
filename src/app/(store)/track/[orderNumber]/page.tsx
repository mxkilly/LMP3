"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Package, Truck, CheckCircle2, Clock, XCircle, Search, LockKeyhole } from "lucide-react";
import { customerPaymentMethodLabel } from "@/lib/paymentDisplay";
import { formatPrice } from "@/lib/utils";

interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  size: string | null;
  imageUrl: string | null;
}

interface Order {
  orderNumber: string;
  status: string;
  trackingNumber: string | null;
  createdAt: string;
  updatedAt: string;
  limited: boolean;
  name?: string;
  phone?: string;
  city?: string;
  region?: string;
  address?: string;
  items?: OrderItem[];
  subtotal?: number;
  discount?: number;
  deliveryFee?: number;
  giftCardCode?: string | null;
  giftCardAmount?: number;
  total?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  deliveryMethod?: string;
}

const STATUS_STEPS = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];

const STATUS_INFO: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  PENDING:    { label: "Order Placed",    icon: Clock,         color: "text-yellow-600" },
  CONFIRMED:  { label: "Confirmed",       icon: CheckCircle2,  color: "text-blue-600"   },
  PROCESSING: { label: "Processing",      icon: Package,       color: "text-indigo-600" },
  SHIPPED:    { label: "Shipped",         icon: Truck,         color: "text-purple-600" },
  DELIVERED:  { label: "Delivered",       icon: CheckCircle2,  color: "text-green-600"  },
  CANCELLED:  { label: "Cancelled",       icon: XCircle,       color: "text-red-500"    },
};

type TrackPageProps = {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ access?: string | string[] }>;
};

export default function TrackOrderPage({ params, searchParams }: TrackPageProps) {
  const { orderNumber } = use(params);
  const query = use(searchParams);
  const accessToken = Array.isArray(query.access) ? query.access[0] : query.access;
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchInput, setSearchInput] = useState("");

  useEffect(() => {
    if (!orderNumber || orderNumber === "search") {
      setLoading(false);
      return;
    }

    const accessQuery = accessToken ? `?access=${encodeURIComponent(accessToken)}` : "";
    fetch(`/api/orders/${encodeURIComponent(orderNumber)}${accessQuery}`)
      .then((r) => r.json())
      .then(({ order: foundOrder, error: responseError }) => {
        if (responseError || !foundOrder) {
          setError("Order not found. Check your order number and try again.");
        } else {
          setOrder(foundOrder);
        }
      })
      .catch(() => setError("Failed to load order. Please try again."))
      .finally(() => setLoading(false));
  }, [orderNumber, accessToken]);

  if (loading) {
    return (
      <div className="container-store py-12 max-w-xl">
        <div className="h-8 bg-gray-100 shimmer w-56 mb-4" />
        <div className="h-48 bg-gray-100 shimmer" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="container-store py-16 max-w-md mx-auto text-center">
        <Package size={56} className="mx-auto text-gray-200 mb-4" />
        <h1 className="text-2xl font-black mb-2">Track Your Order</h1>
        <p className="text-gray-500 text-sm mb-8">Enter your order number to check delivery status</p>

        {error && <p className="text-red-500 text-sm mb-4">{error}</p>}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (searchInput.trim()) router.push(`/track/${encodeURIComponent(searchInput.trim())}`);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="e.g. LMP-ABC123-001122AABBCC"
            className="input-field flex-1"
            maxLength={80}
          />
          <button type="submit" className="btn-primary px-5 flex items-center gap-2">
            <Search size={16} />
            Track
          </button>
        </form>
        <p className="text-xs text-gray-400 mt-3">Your confirmation email contains a secure link with full order details.</p>
      </div>
    );
  }

  const currentStepIndex = STATUS_STEPS.indexOf(order.status);
  const isCancelled = order.status === "CANCELLED";
  const statusInfo = STATUS_INFO[order.status] || STATUS_INFO.PENDING;
  const StatusIcon = statusInfo.icon;

  return (
    <div className="container-store py-8 max-w-2xl">
      <div className="mb-8">
        <p className="text-xs text-gray-500 uppercase tracking-widest mb-1">Order</p>
        <h1 className="text-2xl font-black mb-0.5">{order.orderNumber}</h1>
        <p className="text-sm text-gray-500">
          Placed {new Date(order.createdAt).toLocaleDateString("en-GH", { dateStyle: "long" })}
        </p>
      </div>

      <div className={`flex items-center gap-3 p-4 mb-6 border ${isCancelled ? "border-red-200 bg-red-50" : "border-gray-200 bg-gray-50"}`}>
        <StatusIcon size={22} className={statusInfo.color} />
        <div>
          <p className="font-bold text-sm">{statusInfo.label}</p>
          {order.trackingNumber && (
            <p className="text-xs text-gray-500 mt-0.5">Tracking: <span className="font-mono font-bold">{order.trackingNumber}</span></p>
          )}
        </div>
      </div>

      {!isCancelled && (
        <div className="mb-8">
          <div className="flex items-center justify-between relative">
            <div className="absolute top-4 left-0 right-0 h-0.5 bg-gray-200 z-0">
              <div
                className="h-full bg-brand-black transition-all duration-500"
                style={{ width: currentStepIndex >= 0 ? `${(currentStepIndex / (STATUS_STEPS.length - 1)) * 100}%` : "0%" }}
              />
            </div>

            {STATUS_STEPS.map((step, index) => {
              const done = index < currentStepIndex;
              const active = index === currentStepIndex;
              return (
                <div key={step} className="relative z-10 flex flex-col items-center gap-1">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-colors ${
                    done ? "bg-brand-black border-brand-black text-white"
                      : active ? "bg-white border-brand-black text-brand-black"
                      : "bg-white border-gray-300 text-gray-300"
                  }`}>
                    {done ? <CheckCircle2 size={14} /> : <span className="text-xs font-bold">{index + 1}</span>}
                  </div>
                  <span className={`text-xs hidden sm:block ${active ? "font-bold text-brand-black" : done ? "text-gray-600" : "text-gray-400"}`}>
                    {STATUS_INFO[step]?.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {order.limited ? (
        <div className="border border-gray-200 bg-gray-50 p-5 flex gap-3">
          <LockKeyhole size={20} className="flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">Private order details are protected</p>
            <p className="text-sm text-gray-500 mt-1">
              Open the secure tracking link from your confirmation email or sign in to view items, totals, and delivery information.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="border border-gray-200 mb-6">
            <div className="border-b border-gray-100 px-4 py-3 bg-gray-50">
              <p className="text-xs font-bold uppercase tracking-widest">Items ({order.items?.length ?? 0})</p>
            </div>
            <div className="divide-y divide-gray-100">
              {(order.items ?? []).map((item) => (
                <div key={item.id} className="flex gap-3 px-4 py-3">
                  {item.imageUrl && (
                    <div className="relative w-14 h-14 flex-shrink-0 bg-gray-100">
                      <Image src={item.imageUrl} alt={item.name} fill className="object-cover" sizes="56px" unoptimized />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{item.name}</p>
                    {item.size && <p className="text-xs text-gray-400">Size: {item.size}</p>}
                    <p className="text-xs text-gray-500 mt-0.5">Qty: {item.quantity}</p>
                  </div>
                  <p className="font-semibold text-sm">{formatPrice(item.price * item.quantity)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-gray-200 p-4 mb-6 space-y-2 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{formatPrice(order.subtotal ?? 0)}</span>
            </div>
            {(order.discount ?? 0) > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Discount</span>
                <span>-{formatPrice(order.discount ?? 0)}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-600">
              <span>Delivery</span>
              <span>{(order.deliveryFee ?? 0) > 0 ? formatPrice(order.deliveryFee ?? 0) : "Free"}</span>
            </div>
            {(order.giftCardAmount ?? 0) > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Gift card{order.giftCardCode ? ` (${order.giftCardCode})` : ""}</span>
                <span>-{formatPrice(order.giftCardAmount ?? 0)}</span>
              </div>
            )}
            <div className="flex justify-between font-black text-base border-t border-gray-200 pt-2">
              <span>Total</span>
              <span>{formatPrice(order.total ?? 0)}</span>
            </div>
          </div>

          <div className="border border-gray-200 p-4 text-sm space-y-1 text-gray-600">
            <p className="font-bold text-brand-black text-xs uppercase tracking-widest mb-2">Delivery Details</p>
            <p>{order.name}</p>
            <p>{order.phone}</p>
            <p>{order.address}</p>
            <p>{order.city}, {order.region}</p>
            <p className="text-gray-400 text-xs mt-2">
              {order.deliveryMethod} &mdash; Payment: {customerPaymentMethodLabel(order.paymentMethod)}
              {order.paymentStatus === "PAID" && " ✓"}
            </p>
          </div>
        </>
      )}

      <div className="mt-8 text-center">
        <Link href="/shop" className="btn-outline px-10">Continue Shopping</Link>
      </div>
    </div>
  );
}
