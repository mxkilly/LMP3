"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, CheckCircle, Package, MessageCircle } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import type { Order } from "@/types";

function OrderSuccessContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order");
  const paystackReturn = searchParams.get("paystack") === "1";
  const accessToken = searchParams.get("access");
  const paystackRef = searchParams.get("reference");
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [paymentVerified, setPaymentVerified] = useState<boolean | null>(null);

  useEffect(() => {
    if (!orderNumber) {
      setLoading(false);
      return;
    }

    // Verify Paystack payment if returning from Paystack
    const verifyPaystack = paystackReturn && paystackRef
      ? fetch(`/api/checkout/paystack/verify?reference=${paystackRef}`)
          .then((r) => r.json())
          .then((d) => setPaymentVerified(d.verified === true))
          .catch(() => setPaymentVerified(null))
      : Promise.resolve();

    Promise.all([
      fetch(
        `/api/orders/${encodeURIComponent(orderNumber)}${accessToken ? `?access=${encodeURIComponent(accessToken)}` : ""}`
      ).then((r) => r.json()).then(({ order }) => setOrder(order)),
      verifyPaystack,
    ]).finally(() => setLoading(false));
  }, [orderNumber, paystackReturn, paystackRef, accessToken]);

  const isPaid = paymentVerified === true || order?.paymentStatus === "PAID";
  const isPayOnDelivery = order?.paymentMethod === "cash";
  const paymentFailed = paystackReturn && paymentVerified === false;

  const heading = paymentFailed
    ? "Payment Not Confirmed"
    : isPaid
      ? "Payment Confirmed"
      : "Order Received";
  const headingMessage = paymentFailed
    ? "Your order exists, but the online payment was not verified. Contact support before placing another order."
    : isPaid
      ? "Thank you for shopping with LAMPSI. Your payment and order are confirmed."
      : isPayOnDelivery
        ? "Your order has been received. Payment is due when your order arrives."
        : "Your order has been received and is awaiting payment confirmation.";

  if (loading) {
    return (
      <div className="container-store py-20 text-center">
        <div className="animate-pulse space-y-4 max-w-md mx-auto">
          <div className="h-16 w-16 bg-gray-100 rounded-full mx-auto" />
          <div className="h-6 bg-gray-100 rounded w-2/3 mx-auto" />
          <div className="h-4 bg-gray-100 rounded w-1/2 mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="container-store py-16 max-w-2xl mx-auto">
      {/* Order/payment header */}
      <div className="text-center mb-10">
        <div className="flex justify-center mb-4">
          {paymentFailed ? (
            <AlertCircle size={64} className="text-red-500" />
          ) : (
            <CheckCircle size={64} className="text-green-500" />
          )}
        </div>
        <h1 className="text-3xl font-black mb-2">{heading}</h1>
        <p className="text-gray-500">{headingMessage}</p>
      </div>

      {/* Paystack payment status */}
      {paystackReturn && (
        <div className={`p-4 mb-6 flex items-center gap-3 border ${
          paymentVerified === true
            ? "bg-green-50 border-green-200 text-green-800"
            : paymentVerified === false
            ? "bg-red-50 border-red-200 text-red-800"
            : "bg-gray-50 border-gray-200 text-gray-600"
        }`}>
          <CheckCircle size={18} className="flex-shrink-0" />
          <p className="text-sm font-semibold">
            {paymentVerified === true
              ? "Payment verified successfully via Paystack."
              : paymentVerified === false
              ? "Payment was not verified. Contact support with your order number before trying again."
              : "Payment verification could not be completed automatically."}
          </p>
        </div>
      )}

      {order ? (
        <>
          {/* Order number */}
          <div className="bg-brand-gold/10 border border-brand-gold/30 p-5 text-center mb-6">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-gold-dark mb-1">
              Order Number
            </p>
            <p className="text-2xl font-black tracking-wider">{order.orderNumber}</p>
            <p className="text-xs text-gray-500 mt-1">
              Save this number to track your order
            </p>
          </div>

          {/* Order details */}
          <div className="border border-gray-200 p-5 mb-6 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Name</span>
              <span className="font-medium">{order.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Delivery to</span>
              <span className="font-medium text-right">
                {order.address}, {order.city}, {order.region}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Payment</span>
              <span className="font-medium capitalize">
                {order.paymentMethod.replace(/-/g, " ")}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Delivery</span>
              <span className="font-medium capitalize">
                {order.deliveryMethod} delivery
              </span>
            </div>
            <div className="flex justify-between font-bold border-t pt-3">
              <span>{isPaid ? "Total Paid" : isPayOnDelivery ? "Amount Due on Delivery" : "Order Total"}</span>
              <span>{formatPrice(order.total)}</span>
            </div>
          </div>

          {/* Items */}
          <div className="border border-gray-200 p-5 mb-6">
            <h3 className="font-bold text-sm uppercase tracking-widest mb-3">
              Items Ordered
            </h3>
            <div className="space-y-2">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <span className="text-gray-700">
                    {item.name}
                    {item.size && ` — ${item.size}`}
                    {item.color && ` / ${item.color}`}
                    <span className="ml-1 text-gray-400">×{item.quantity}</span>
                  </span>
                  <span className="font-medium">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="text-center py-8 text-gray-400">
          <Package size={40} className="mx-auto mb-3 opacity-30" />
          <p>Order details not found, but your order was placed!</p>
        </div>
      )}

      {/* WhatsApp support */}
      <div className="bg-green-50 border border-green-200 p-4 flex items-center gap-3 mb-6">
        <MessageCircle size={20} className="text-green-600 flex-shrink-0" />
        <div>
          <p className="text-sm font-semibold text-green-800">Need help?</p>
          <p className="text-xs text-green-700">
            Chat us on{" "}
            <a
              href={`https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "233244000000"}?text=Hi, my order number is ${orderNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-bold"
            >
              WhatsApp
            </a>{" "}
            with your order number
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Link href="/shop" className="btn-primary flex-1 text-center py-4">
          Continue Shopping
        </Link>
        {orderNumber && (
          <Link
            href={`/track/${encodeURIComponent(orderNumber)}${accessToken ? `?access=${encodeURIComponent(accessToken)}` : ""}`}
            className="btn-outline flex-1 text-center py-4"
          >
            Track Order
          </Link>
        )}
      </div>
    </div>
  );
}

export default function OrderSuccessPage() {
  return (
    <Suspense fallback={<div className="container-store py-16 text-center"><div className="h-16 w-16 bg-gray-100 shimmer rounded-full mx-auto" /></div>}>
      <OrderSuccessContent />
    </Suspense>
  );
}
