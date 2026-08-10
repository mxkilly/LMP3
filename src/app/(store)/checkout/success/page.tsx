"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle, Clock3, Package, MessageCircle } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import type { Order } from "@/types";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { normalizeWhatsAppNumber } from "@/lib/publicSettings";
import { customerPaymentMethodLabel } from "@/lib/paymentDisplay";
import { resumeSecurePaymentPopup } from "@/lib/paystackPopup";
import { useCart } from "@/context/CartContext";
import { HOSTED_PAYMENT_ORDER_SESSION_KEY } from "@/lib/checkoutPaymentTransition";

type RetryPayment = {
  attemptId: string;
  reference: string;
  accessCode: string | null;
  authorizationUrl: string;
};

function OrderSuccessContent() {
  const { clearCart } = useCart();
  const settings = usePublicSettings();
  const whatsappNumber = normalizeWhatsAppNumber(settings.contact_whatsapp || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order");
  const accessToken = searchParams.get("access");
  const paymentReference = searchParams.get("payment_reference") ?? searchParams.get("reference") ?? searchParams.get("trxref");
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [verificationMessage, setVerificationMessage] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [activeRetryPayment, setActiveRetryPayment] = useState<RetryPayment | null>(null);
  const [showHostedFallback, setShowHostedFallback] = useState(false);
  const retryLockRef = useRef(false);
  const clearCartRef = useRef(clearCart);
  const hostedCartClearedRef = useRef(false);

  useEffect(() => {
    clearCartRef.current = clearCart;
  }, [clearCart]);

  useEffect(() => {
    if (!orderNumber) {
      setLoading(false);
      return;
    }
    const verifiedOrderNumber = orderNumber;
    let cancelled = false;

    async function loadVerifiedOrder() {
      try {
        if (paymentReference && accessToken) {
          const verification = await fetch("/api/checkout/paystack/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderNumber: verifiedOrderNumber, reference: paymentReference, accessToken }),
          });
          const result = await verification.json();
          if (!cancelled) {
            if (!verification.ok) setVerificationMessage(result.error || "Payment confirmation is still pending.");
            else if (!result.verified) setVerificationMessage("Your online payment is still processing. We will confirm it automatically.");
            else if (result.state === "REFUND_REQUIRED") setVerificationMessage("Payment was received after the reservation ended. A refund is being arranged; the order will not be fulfilled.");
          }
        }
        const response = await fetch(
          `/api/orders/${encodeURIComponent(verifiedOrderNumber)}${accessToken ? `?access=${encodeURIComponent(accessToken)}` : ""}`
        );
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Order details are unavailable");
        if (!cancelled) {
          const verifiedOrder = payload.order ?? null;
          setOrder(verifiedOrder);
          if (verifiedOrder?.paymentStatus === "PAID" && !hostedCartClearedRef.current) {
            try {
              if (window.sessionStorage.getItem(HOSTED_PAYMENT_ORDER_SESSION_KEY) === verifiedOrderNumber) {
                hostedCartClearedRef.current = true;
                window.sessionStorage.removeItem(HOSTED_PAYMENT_ORDER_SESSION_KEY);
                clearCartRef.current();
              }
            } catch {
              // Order confirmation remains independent of session storage availability.
            }
          }
        }
      } catch {
        if (!cancelled) setOrder(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadVerifiedOrder();
    return () => { cancelled = true; };
  }, [orderNumber, accessToken, paymentReference]);

  const isPaid = order?.paymentStatus === "PAID";
  const isPayOnDelivery = order?.paymentMethod === "cash";
  const isOnlinePending = order?.paymentMethod === "paystack" && !isPaid;
  const heading = isPaid ? "Payment Confirmed" : isOnlinePending ? "Payment Pending" : "Order Received";
  const headingMessage = isPaid
    ? "Thank you for shopping with us. Your payment and order are confirmed."
    : isPayOnDelivery
      ? "Your order has been received. Payment is due when your order arrives."
      : isOnlinePending
        ? "Your order is reserved while payment confirmation is pending. Do not place a duplicate order."
        : "Your order has been received.";

  function finishRetry() {
    retryLockRef.current = false;
    setRetrying(false);
  }

  async function verifyRetriedPayment(payment: RetryPayment) {
    if (!orderNumber || !accessToken) return;
    setVerificationMessage("Confirming your payment securely…");
    try {
      const response = await fetch("/api/checkout/paystack/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, accessToken, reference: payment.reference }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Payment verification is temporarily unavailable.");
      if (result.verified && result.state === "PAID") {
        window.location.replace(`/checkout/success?order=${encodeURIComponent(orderNumber)}&access=${encodeURIComponent(accessToken)}`);
        return;
      }
      setVerificationMessage(result.state === "REFUND_REQUIRED"
        ? "Payment arrived after the reservation ended. A refund is being arranged."
        : "Payment is still being confirmed. Please check again shortly.");
    } catch (error) {
      setVerificationMessage(error instanceof Error ? error.message : "Payment verification is temporarily unavailable.");
    } finally {
      finishRetry();
    }
  }

  async function openRetryPopup(payment: RetryPayment) {
    setActiveRetryPayment(payment);
    setShowHostedFallback(false);
    setVerificationMessage("Preparing secure payment…");
    if (!payment.accessCode) {
      setShowHostedFallback(true);
      setVerificationMessage("The secure payment window could not load. Use the hosted payment option below.");
      finishRetry();
      return;
    }
    try {
      let popupCallbackHandled = false;
      await resumeSecurePaymentPopup(payment.accessCode, {
        onLoad: () => setVerificationMessage("Secure payment is ready."),
        onSuccess: () => {
          if (popupCallbackHandled) return;
          popupCallbackHandled = true;
          void verifyRetriedPayment(payment);
        },
        onCancel: () => {
          if (popupCallbackHandled) return;
          popupCallbackHandled = true;
          setVerificationMessage("The payment window was closed. Your reservation was not released; you can open it again.");
          finishRetry();
        },
        onError: (message) => {
          if (popupCallbackHandled) return;
          popupCallbackHandled = true;
          setShowHostedFallback(true);
          setVerificationMessage(`${message} Your reservation remains protected.`);
          finishRetry();
        },
      });
    } catch {
      setShowHostedFallback(true);
      setVerificationMessage("The secure payment window could not load. Your reservation remains protected.");
      finishRetry();
    }
  }

  async function retryPayment() {
    if (!orderNumber || !accessToken || retryLockRef.current) return;
    retryLockRef.current = true;
    setRetrying(true);
    setVerificationMessage("");
    try {
      const retryResponse = await fetch("/api/checkout/paystack/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, accessToken, idempotencyKey: crypto.randomUUID() }),
      });
      const retry = await retryResponse.json();
      if (!retryResponse.ok) throw new Error(retry.error || "Payment retry is unavailable.");
      const initializeResponse = await fetch("/api/checkout/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, attemptId: retry.attemptId, accessToken }),
      });
      const initialized = await initializeResponse.json();
      if (
        !initializeResponse.ok ||
        typeof initialized.authorizationUrl !== "string" ||
        typeof initialized.reference !== "string" ||
        initialized.reference !== retry.reference
      ) {
        throw new Error(initialized.error || "Unable to prepare secure payment.");
      }
      await openRetryPopup({
        attemptId: retry.attemptId,
        reference: initialized.reference,
        accessCode: typeof initialized.accessCode === "string" ? initialized.accessCode : null,
        authorizationUrl: initialized.authorizationUrl,
      });
    } catch (error) {
      setVerificationMessage(error instanceof Error ? error.message : "Payment retry is unavailable.");
      finishRetry();
    }
  }

  function reopenRetryPayment() {
    if (!activeRetryPayment || retryLockRef.current) return;
    retryLockRef.current = true;
    setRetrying(true);
    void openRetryPopup(activeRetryPayment);
  }

  function useHostedRetry() {
    if (!activeRetryPayment?.authorizationUrl || retryLockRef.current) return;
    retryLockRef.current = true;
    setRetrying(true);
    window.location.assign(activeRetryPayment.authorizationUrl);
  }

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
          {isOnlinePending
            ? <Clock3 size={64} className="text-amber-500" aria-hidden="true" />
            : <CheckCircle size={64} className="text-green-500" aria-hidden="true" />}
        </div>
        <h1 className="text-3xl font-black mb-2">{heading}</h1>
        <p className="text-gray-500">{headingMessage}</p>
        {verificationMessage && <p role="status" className="mt-3 text-sm text-amber-700">{verificationMessage}</p>}
      </div>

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
                {customerPaymentMethodLabel(order.paymentMethod)}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Delivery</span>
              <span className="font-medium capitalize">
                {order.deliveryMethod} delivery
              </span>
            </div>
            {(order.giftCardAmount ?? 0) > 0 && (
              <div className="flex justify-between text-sm text-green-700">
                <span>Gift card{order.giftCardCode ? ` (${order.giftCardCode})` : ""}</span>
                <span className="font-medium">-{formatPrice(order.giftCardAmount ?? 0)}</span>
              </div>
            )}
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
      {whatsappNumber && (
        <div className="mb-6 flex items-center gap-3 border border-green-200 bg-green-50 p-4">
          <MessageCircle size={20} className="flex-shrink-0 text-green-600" />
          <div>
            <p className="text-sm font-semibold text-green-800">Need help?</p>
            <p className="text-xs text-green-700">
              <a
                href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hi ${settings.site_name}, my order number is ${orderNumber || ""}.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold underline"
              >
                Contact support on WhatsApp
              </a>
            </p>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3">
        {order?.paymentMethod === "paystack" && order.paymentStatus === "FAILED" && !activeRetryPayment && (
          <button type="button" disabled={retrying} onClick={() => void retryPayment()} className="btn-primary flex-1 py-4 disabled:opacity-60">
            {retrying ? "Preparing Secure Payment…" : "Retry Payment"}
          </button>
        )}
        {activeRetryPayment && !retrying && (
          <button type="button" onClick={reopenRetryPayment} className="btn-outline flex-1 py-4">
            Open Secure Payment Again
          </button>
        )}
        {activeRetryPayment && showHostedFallback && !retrying && (
          <button type="button" onClick={useHostedRetry} className="btn-outline flex-1 py-4">
            Use Secure Hosted Payment
          </button>
        )}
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
