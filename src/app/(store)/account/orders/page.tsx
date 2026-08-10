"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Package } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { customerPaymentMethodLabel } from "@/lib/paymentDisplay";
import { customerOrderStatus } from "@/lib/orderDisplay";
import {
  OrderProgressTracker,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/OrderStatusDisplay";
import type { Order } from "@/types";

type CustomerOrder = Order & { trackingNumber?: string | null };

function OrderCard({ order }: { order: CustomerOrder }) {
  const [open, setOpen] = useState(false);
  const status = customerOrderStatus(order.status);

  return (
    <article className="border border-gray-200 bg-white">
      <div className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-widest text-gray-400">Order number</p>
            <h2 className="mt-0.5 break-all text-base font-black sm:break-normal">{order.orderNumber}</h2>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        <p className="mt-3 border-l-2 border-brand-gold pl-3 text-sm font-semibold text-gray-700">
          <span className="uppercase">{status.stageLabel}</span>
          <span className="mt-0.5 block font-normal text-gray-500">{status.description}</span>
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-gray-400">Date placed</dt>
            <dd className="mt-0.5 font-semibold">
              {new Date(order.createdAt).toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" })}
            </dd>
          </div>
          <div className="min-w-0 text-right">
            <dt className="text-xs text-gray-400">Total</dt>
            <dd className="mt-0.5 font-black">{formatPrice(order.total)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-gray-400">Payment method</dt>
            <dd className="mt-0.5 break-words font-semibold">{customerPaymentMethodLabel(order.paymentMethod)}</dd>
          </div>
          <div className="min-w-0 text-right">
            <dt className="mb-1 text-xs text-gray-400">Payment status</dt>
            <dd><PaymentStatusBadge status={order.paymentStatus} /></dd>
          </div>
        </dl>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Link href={`/account/orders/${encodeURIComponent(order.orderNumber)}`} className="btn-primary px-4 py-2.5 text-center text-xs">
            View Order
          </Link>
          <Link href={`/track/${encodeURIComponent(order.orderNumber)}`} className="btn-outline px-4 py-2.5 text-center text-xs">
            Track Order
          </Link>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((current) => !current)}
            className="btn-outline col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:col-auto"
          >
            {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {open ? "Hide Summary" : "Order Summary"}
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-5 border-t border-gray-100 bg-gray-50 p-4 sm:p-5">
          <OrderProgressTracker status={order.status} />

          <div className="space-y-3">
            {order.items?.map((item) => (
              <div key={item.id} className="flex min-w-0 items-center gap-3">
                <div className="relative h-16 w-12 flex-shrink-0 overflow-hidden bg-gray-100">
                  {item.imageUrl && <Image src={item.imageUrl} alt={item.name} fill className="object-cover" sizes="48px" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{item.name}</p>
                  <p className="text-xs text-gray-500">
                    {[item.size, item.color].filter(Boolean).join(" · ")}{(item.size || item.color) ? " · " : ""}Qty: {item.quantity}
                  </p>
                </div>
                <p className="flex-shrink-0 text-sm font-bold">{formatPrice(item.price * item.quantity)}</p>
              </div>
            ))}
          </div>

          <dl className="space-y-1 border-t border-gray-200 pt-3 text-sm">
            <div className="flex justify-between text-gray-500"><dt>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
            {order.discount > 0 && <div className="flex justify-between text-green-700"><dt>Discount</dt><dd>-{formatPrice(order.discount)}</dd></div>}
            <div className="flex justify-between text-gray-500"><dt>Delivery</dt><dd>{order.deliveryFee === 0 ? "FREE" : formatPrice(order.deliveryFee)}</dd></div>
            {(order.giftCardAmount ?? 0) > 0 && <div className="flex justify-between text-green-700"><dt>Gift card</dt><dd>-{formatPrice(order.giftCardAmount ?? 0)}</dd></div>}
            <div className="flex justify-between border-t border-gray-200 pt-2 font-black"><dt>Grand total</dt><dd>{formatPrice(order.total)}</dd></div>
          </dl>

          {order.address && <p className="break-words text-xs text-gray-500">Deliver to: {order.address}{order.city ? `, ${order.city}` : ""}</p>}
        </div>
      )}
    </article>
  );
}

export default function OrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [guest, setGuest] = useState(false);
  const [orderNum, setOrderNum] = useState("");

  useEffect(() => {
    fetch("/api/account/orders")
      .then((response) => {
        if (response.status === 401) { setGuest(true); return null; }
        return response.json();
      })
      .then((data) => { if (data?.orders) setOrders(data.orders); })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="container-store space-y-3 py-12" aria-busy="true" aria-label="Loading orders">
        {Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-32 bg-gray-100 shimmer" />)}
      </div>
    );
  }

  return (
    <div className="container-store max-w-3xl py-8">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/account" className="text-sm text-gray-400 hover:text-gray-600">Account</Link>
        <span className="text-gray-300">/</span>
        <h1 className="text-xl font-black">My Orders</h1>
      </div>

      {!guest && (
        <div className="mb-10">
          {orders.length > 0 ? (
            <div className="space-y-4">{orders.map((order) => <OrderCard key={order.id} order={order} />)}</div>
          ) : (
            <div className="border border-gray-100 bg-gray-50 py-12 text-center">
              <Package size={40} className="mx-auto mb-3 text-gray-300" />
              <p className="mb-1 font-semibold text-gray-600">No orders yet</p>
              <p className="mb-5 text-sm text-gray-400">Your orders will appear here once you make a purchase.</p>
              <Link href="/shop" className="btn-primary px-6 py-2.5 text-sm">Start Shopping</Link>
            </div>
          )}
        </div>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (orderNum.trim()) router.push(`/track/${encodeURIComponent(orderNum.trim())}`);
        }}
        className="border border-gray-200 p-4 sm:p-6"
      >
        <h2 className="text-sm font-bold uppercase tracking-widest">Track an Order</h2>
        <p className="mb-4 mt-1 text-xs text-gray-500">Use the secure tracking link from your confirmation for full order details.</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="order-number">Order number</label>
          <input
            id="order-number"
            value={orderNum}
            onChange={(event) => setOrderNum(event.target.value.toUpperCase().replace(/[^A-Z0-9\-]/g, ""))}
            className="input-field min-w-0 flex-1 uppercase tracking-wider"
            placeholder="LMP-ABC123-XYZ"
            maxLength={80}
          />
          <button type="submit" disabled={!orderNum.trim()} className="btn-primary px-6 py-3 sm:flex-shrink-0">Track Order</button>
        </div>
        {guest && <p className="mt-4 text-xs text-gray-500">Have an account? <Link href="/auth/login" className="font-bold underline">Sign in</Link> to view your complete order history.</p>}
      </form>
    </div>
  );
}
