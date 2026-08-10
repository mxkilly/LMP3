"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useCart } from "@/context/CartContext";
import { formatPrice, GHANA_REGIONS } from "@/lib/utils";
import { calculateDeliveryFee, roundMoney } from "@/lib/commerceRules";
import { settingNumber } from "@/lib/publicSettings";
import { preloadSecurePaymentPopup, resumeSecurePaymentPopup } from "@/lib/paystackPopup";
import {
  buildCheckoutSuccessUrl,
  completeVerifiedPaymentTransition,
  HOSTED_PAYMENT_ORDER_SESSION_KEY,
} from "@/lib/checkoutPaymentTransition";
import type { Product } from "@/types";

// Load address autocomplete client-only (uses fetch + document APIs)
const AddressAutocomplete = dynamic(
  () => import("@/components/ui/AddressAutocomplete"),
  {
    ssr: false,
    loading: () => (
      <input
        type="text"
        className="input-field"
        placeholder="e.g. 12 Osu Badu St, East Legon"
      />
    ),
  }
);

const PAYMENT_METHODS = [
  { id: "cash", label: "Pay on Delivery", dot: "#15803D", dotText: "#fff", abbr: "₵", desc: "Pay when your order arrives. The store will confirm the accepted payment options before delivery." },
  { id: "paystack", label: "Secure Online Payment", dot: "#0BA4DB", dotText: "#fff", abbr: "CARD", desc: "Secure online payment — pay with Card or Mobile Money." },
];

type PaymentAvailability = {
  payOnDelivery: boolean;
  onlinePayment: boolean;
  anyAvailable: boolean;
};

type ActivePayment = {
  orderNumber: string;
  accessToken: string;
  attemptId: string;
  reference: string;
  accessCode: string | null;
  authorizationUrl: string;
};

type PaymentPhase = "idle" | "preparing" | "popup" | "verifying" | "cancelled" | "pending" | "fallback" | "navigating";

interface DeliveryFees {
  delivery_standard: number;
  delivery_express: number;
  delivery_pickup: number;
  free_delivery_threshold: number;
}

const FEE_DEFAULTS: DeliveryFees = {
  delivery_standard: 25,
  delivery_express: 50,
  delivery_pickup: 0,
  free_delivery_threshold: 300,
};

const DELIVERY_COPY_DEFAULTS = {
  delivery_standard_estimate: "Estimated 2–5 business days",
  delivery_express_estimate: "Same-day or next-business-day where available",
  pickup_instructions: "Pickup is available after the store confirms the order is ready.",
  pay_on_delivery_instructions: "Pay when your order arrives. The store will confirm the accepted payment options before delivery.",
  returns_window_days: 7,
};

const METHOD_FEE_KEY: Record<string, keyof DeliveryFees> = {
  standard: "delivery_standard",
  express:  "delivery_express",
  pickup:   "delivery_pickup",
};

interface SavedAddress {
  id: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  isDefault: boolean;
}

export default function CheckoutPage() {
  const { items, clearCart } = useCart();
  const router = useRouter();

  const [products, setProducts]         = useState<Record<string, Product>>({});
  const [loading, setLoading]           = useState(true);
  const [submitting, setSubmitting]     = useState(false);
  const [error, setError]               = useState("");
  const [fees, setFees]                 = useState<DeliveryFees>(FEE_DEFAULTS);
  const [deliveryCopy, setDeliveryCopy] = useState(DELIVERY_COPY_DEFAULTS);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [userEmail, setUserEmail]       = useState("");
  const [paymentAvailability, setPaymentAvailability] = useState<PaymentAvailability>({
    payOnDelivery: false,
    onlinePayment: false,
    anyAvailable: false,
  });
  const [paymentPhase, setPaymentPhase] = useState<PaymentPhase>("idle");
  const [activePayment, setActivePayment] = useState<ActivePayment | null>(null);

  const [form, setForm] = useState({
    name:           "",
    email:          "",
    phone:          "",
    whatsappUpdatesOptIn: false,
    address:        "",
    city:           "",
    region:         "Greater Accra",
    deliveryMethod: "standard",
    paymentMethod:  "cash",
    notes:          "",
    couponCode:     "",
    giftCardCode:   "",
  });

  const [couponStatus, setCouponStatus] = useState<{
    validating: boolean;
    valid: boolean | null;
    message: string;
    discount: number;
  }>({ validating: false, valid: null, message: "", discount: 0 });

  const [giftCardStatus, setGiftCardStatus] = useState<{
    validating: boolean;
    valid: boolean | null;
    message: string;
    balance: number;
    applied: number;
  }>({ validating: false, valid: null, message: "", balance: 0, applied: 0 });

  const couponDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const giftCardDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkoutIdempotencyKeyRef = useRef<string | null>(null);
  const submitLockRef = useRef(false);
  const verificationInFlightRef = useRef(false);
  const checkoutTerminalRef = useRef(false);

  // Fetch products, delivery fees, and user saved addresses on mount
  useEffect(() => {
    if (items.length === 0) {
      if (!checkoutTerminalRef.current) router.replace("/cart");
      return;
    }
    const ids = [...new Set(items.map((i) => i.productId))];
    // Use allSettled so auth/addresses failures don't block product loading
    Promise.allSettled([
      Promise.all(ids.map((id) => fetch(`/api/products/${id}`).then((r) => r.json()))),
      fetch("/api/settings").then((r) => r.json()),
      fetch("/api/auth/me").then((r) => r.ok ? r.json() : null),
      fetch("/api/account/addresses").then((r) => r.ok ? r.json() : null),
    ]).then(([productsRes, settingsRes, meRes, addrRes]) => {
        if (productsRes.status === "fulfilled") {
          const map: Record<string, Product> = {};
          (productsRes.value as { product?: Product }[]).forEach(({ product }) => {
            if (product) map[product.id] = product;
          });
          setProducts(map);
        }
        if (settingsRes.status === "fulfilled") {
          const s = settingsRes.value?.settings ?? {};
          const methods: PaymentAvailability = settingsRes.value?.paymentMethods ?? {
            payOnDelivery: false,
            onlinePayment: false,
            anyAvailable: false,
          };
          setPaymentAvailability(methods);
          setForm((current) => {
            const currentAvailable = current.paymentMethod === "cash"
              ? methods.payOnDelivery
              : current.paymentMethod === "paystack" && methods.onlinePayment;
            if (currentAvailable) return current;
            return {
              ...current,
              paymentMethod: methods.payOnDelivery ? "cash" : methods.onlinePayment ? "paystack" : "",
            };
          });
          setFees({
            delivery_standard: settingNumber(s.delivery_standard, FEE_DEFAULTS.delivery_standard, { min: 0 }),
            delivery_express: settingNumber(s.delivery_express, FEE_DEFAULTS.delivery_express, { min: 0 }),
            delivery_pickup: settingNumber(s.delivery_pickup, FEE_DEFAULTS.delivery_pickup, { min: 0 }),
            free_delivery_threshold: settingNumber(s.free_delivery_threshold, FEE_DEFAULTS.free_delivery_threshold, { min: 0 }),
          });
          setDeliveryCopy({
            delivery_standard_estimate: s.delivery_standard_estimate || DELIVERY_COPY_DEFAULTS.delivery_standard_estimate,
            delivery_express_estimate: s.delivery_express_estimate || DELIVERY_COPY_DEFAULTS.delivery_express_estimate,
            pickup_instructions: s.pickup_instructions || DELIVERY_COPY_DEFAULTS.pickup_instructions,
            pay_on_delivery_instructions: s.pay_on_delivery_instructions || DELIVERY_COPY_DEFAULTS.pay_on_delivery_instructions,
            returns_window_days: settingNumber(s.returns_window_days, DELIVERY_COPY_DEFAULTS.returns_window_days, { min: 1, max: 90 }),
          });
        }
        const meData  = meRes.status  === "fulfilled" ? meRes.value  : null;
        const addrData = addrRes.status === "fulfilled" ? addrRes.value : null;
        if (meData?.user?.email) setUserEmail(meData.user.email);
        if (addrData?.addresses?.length) {
          const addrs: SavedAddress[] = addrData.addresses;
          setSavedAddresses(addrs);
          const def = addrs.find((a: SavedAddress) => a.isDefault) ?? addrs[0];
          setForm((f) => ({
            ...f,
            name:    def.name    || f.name,
            phone:   def.phone   || f.phone,
            address: def.address || f.address,
            city:    def.city    || f.city,
            region:  def.region  || f.region,
          }));
        } else if (meData?.user) {
          setForm((f) => ({ ...f, name: meData.user.name || f.name, email: meData.user.email || f.email }));
        }
      }).finally(() => setLoading(false));
  }, [items, router]);

  useEffect(() => {
    if (!paymentAvailability.onlinePayment) return;
    void preloadSecurePaymentPopup().catch(() => {
      // resumeSecurePaymentPopup retries the import and offers the hosted fallback on failure.
    });
  }, [paymentAvailability.onlinePayment]);

  function update(field: string, value: string | boolean) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function selectPaymentMethod(paymentMethod: string) {
    update("paymentMethod", paymentMethod);
    if (paymentMethod === "paystack") {
      void preloadSecurePaymentPopup().catch(() => {});
    }
  }

  function handleCouponChange(value: string) {
    const code = value.toUpperCase().replace(/[^A-Z0-9\-_]/g, "");
    update("couponCode", code);
    setCouponStatus({ validating: false, valid: null, message: "", discount: 0 });
    if (couponDebounceRef.current) clearTimeout(couponDebounceRef.current);
    if (!code) return;
    couponDebounceRef.current = setTimeout(() => {
      setCouponStatus((s) => ({ ...s, validating: true }));
      fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      })
        .then((r) => r.json().then((d) => ({ ok: r.ok, ...d })))
        .then((data) => {
          if (data.ok) {
            setCouponStatus({
              validating: false,
              valid: true,
              message: data.description
                ? `${data.description} — saving ${data.type === "PERCENTAGE" ? `${data.value}%` : `GH₵${data.discount.toFixed(2)}`}`
                : `${data.type === "PERCENTAGE" ? `${data.value}% off` : `GH₵${data.discount.toFixed(2)} off`} applied!`,
              discount: data.discount,
            });
          } else {
            setCouponStatus({ validating: false, valid: false, message: data.error || "Invalid code", discount: 0 });
          }
        })
        .catch(() => setCouponStatus({ validating: false, valid: false, message: "Could not validate coupon", discount: 0 }));
    }, 600);
  }


  function handleGiftCardChange(value: string) {
    const code = value.toUpperCase().replace(/[^A-Z0-9\-_]/g, "");
    update("giftCardCode", code);
    setGiftCardStatus({ validating: false, valid: null, message: "", balance: 0, applied: 0 });
    if (giftCardDebounceRef.current) clearTimeout(giftCardDebounceRef.current);
    if (!code) return;
    giftCardDebounceRef.current = setTimeout(() => {
      setGiftCardStatus((state) => ({ ...state, validating: true }));
      fetch("/api/gift-cards/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, amount: Math.max(0, subtotal - couponDiscount + deliveryFee) }),
      })
        .then((response) => response.json().then((payload) => ({ ok: response.ok, ...payload })))
        .then((payload) => {
          if (!payload.ok) {
            setGiftCardStatus({ validating: false, valid: false, message: payload.error || "Invalid gift card", balance: 0, applied: 0 });
            return;
          }
          setGiftCardStatus({
            validating: false,
            valid: true,
            message: `Available balance: ${formatPrice(Number(payload.balance))}. The final amount is recalculated when you place the order.`,
            balance: Number(payload.balance),
            applied: Number(payload.applied),
          });
        })
        .catch(() => setGiftCardStatus({ validating: false, valid: false, message: "Could not validate gift card", balance: 0, applied: 0 }));
    }, 500);
  }

  // Format Ghana phone as user types: 0XXX XXX XXX  or  +233 XX XXX XXXX
  function handlePhoneChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    const digits = raw.replace(/\D/g, "");

    let formatted = raw;
    if (raw.startsWith("+233")) {
      const rest = digits.slice(3, 12); // up to 9 digits after 233
      const p = [rest.slice(0, 2), rest.slice(2, 5), rest.slice(5, 9)].filter(Boolean);
      formatted = "+233 " + p.join(" ");
    } else if (raw.startsWith("0") || (!raw.startsWith("+") && digits.startsWith("0"))) {
      const d = digits.slice(0, 10);
      const p = [d.slice(0, 4), d.slice(4, 7), d.slice(7, 10)].filter(Boolean);
      formatted = p.join(" ");
    } else if (raw === "+" || raw === "") {
      formatted = raw;
    }
    update("phone", formatted);
  }

  // Auto-fill city + region from address autocomplete
  function handleAddressSelect(_addr: string, city: string, region: string) {
    if (city)   update("city", city);
    if (region) update("region", region);
  }

  const subtotal = roundMoney(items.reduce((sum, item) => {
    const product = products[item.productId];
    if (!product) return sum;
    const variant = product.variants.find((v) => v.id === item.variantId);
    return sum + Number(variant?.price ?? product.price) * item.quantity;
  }, 0));

  const deliveryFee = calculateDeliveryFee({
    subtotal,
    deliveryMethod: form.deliveryMethod as "standard" | "express" | "pickup",
    standardFee: fees.delivery_standard,
    expressFee: fees.delivery_express,
    pickupFee: fees.delivery_pickup,
    freeDeliveryThreshold: fees.free_delivery_threshold,
  });
  const deliveryMethods = [
    { id: "standard", label: "Standard Delivery", desc: deliveryCopy.delivery_standard_estimate },
    { id: "express", label: "Express Delivery", desc: deliveryCopy.delivery_express_estimate },
    { id: "pickup", label: "Pickup Point", desc: deliveryCopy.pickup_instructions },
  ];
  const paymentMethods = PAYMENT_METHODS
    .filter((method) => method.id === "cash" ? paymentAvailability.payOnDelivery : paymentAvailability.onlinePayment)
    .map((method) => method.id === "cash"
      ? { ...method, desc: deliveryCopy.pay_on_delivery_instructions }
      : method);
  const couponDiscount = couponStatus.valid ? roundMoney(couponStatus.discount) : 0;
  const amountBeforeGiftCard = roundMoney(Math.max(0, subtotal - couponDiscount + deliveryFee));
  const giftCardApplied = giftCardStatus.valid
    ? roundMoney(Math.min(giftCardStatus.balance, amountBeforeGiftCard))
    : 0;
  const total = roundMoney(Math.max(0, amountBeforeGiftCard - giftCardApplied));

  function releaseSubmission() {
    submitLockRef.current = false;
    setSubmitting(false);
  }

  async function verifyActivePayment(payment: ActivePayment) {
    if (checkoutTerminalRef.current || verificationInFlightRef.current) return;
    verificationInFlightRef.current = true;
    submitLockRef.current = true;
    setSubmitting(true);
    setPaymentPhase("verifying");
    setError("");
    let confirmed = false;
    try {
      const response = await fetch("/api/checkout/paystack/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: payment.orderNumber,
          reference: payment.reference,
          accessToken: payment.accessToken,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Payment verification is temporarily unavailable.");
      if (completeVerifiedPaymentTransition({
        result,
        expectedOrderNumber: payment.orderNumber,
        accessToken: payment.accessToken,
        isTransitioning: () => checkoutTerminalRef.current,
        markTransitioning: () => {
          checkoutTerminalRef.current = true;
          setPaymentPhase("navigating");
          setSubmitting(true);
        },
        clearCart,
        navigate: (url) => window.location.assign(url),
      })) {
        confirmed = true;
        return;
      }
      setPaymentPhase("pending");
      setError(result.state === "REFUND_REQUIRED"
        ? "Payment arrived after the reservation ended. The order cannot be fulfilled and a refund is being arranged."
        : "Payment is still being confirmed. Your reservation remains protected; check again shortly.");
    } catch (verificationError) {
      setPaymentPhase("pending");
      setError(verificationError instanceof Error
        ? verificationError.message
        : "Payment verification is temporarily unavailable. Your reservation remains protected.");
    } finally {
      verificationInFlightRef.current = false;
      if (!confirmed) releaseSubmission();
    }
  }

  async function launchPaymentPopup(payment: ActivePayment) {
    setActivePayment(payment);
    setPaymentPhase("preparing");
    setError("");
    if (!payment.accessCode) {
      setPaymentPhase("fallback");
      setError("The secure payment window could not load. Use the secure hosted payment option below.");
      releaseSubmission();
      return;
    }
    try {
      let popupCallbackHandled = false;
      await resumeSecurePaymentPopup(payment.accessCode, {
        onLoad: () => setPaymentPhase("popup"),
        onSuccess: () => {
          if (popupCallbackHandled) return;
          popupCallbackHandled = true;
          void verifyActivePayment(payment);
        },
        onCancel: () => {
          if (popupCallbackHandled) return;
          popupCallbackHandled = true;
          setPaymentPhase("cancelled");
          setError("The payment window was closed. Your reservation is still active; you can open secure payment again.");
          releaseSubmission();
        },
        onError: (message) => {
          if (popupCallbackHandled) return;
          popupCallbackHandled = true;
          setPaymentPhase("fallback");
          setError(`${message} Your reservation is still active.`);
          releaseSubmission();
        },
      });
    } catch {
      setPaymentPhase("fallback");
      setError("The secure payment window could not load. Your reservation is still active.");
      releaseSubmission();
    }
  }

  function reopenActivePayment() {
    if (!activePayment || submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);
    void launchPaymentPopup(activePayment);
  }

  function continueWithHostedPayment() {
    if (!activePayment?.authorizationUrl || submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);
    try {
      window.sessionStorage.setItem(HOSTED_PAYMENT_ORDER_SESSION_KEY, activePayment.orderNumber);
    } catch {
      // Session storage is only used to clear the cart after a verified hosted return.
    }
    window.location.assign(activePayment.authorizationUrl);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitLockRef.current) return;
    if (!paymentAvailability.anyAvailable || !form.paymentMethod) {
      setError("No payment methods are currently available. Please contact the store.");
      return;
    }
    submitLockRef.current = true;
    setSubmitting(true);
    setPaymentPhase(form.paymentMethod === "paystack" ? "preparing" : "idle");
    setError("");

    try {
      if (form.paymentMethod === "paystack" && !checkoutIdempotencyKeyRef.current) {
        checkoutIdempotencyKeyRef.current = crypto.randomUUID();
      }
      const payload = {
        ...form,
        email: form.email.trim() || undefined,
        checkoutIdempotencyKey: form.paymentMethod === "paystack"
          ? checkoutIdempotencyKeyRef.current
          : undefined,
        items: items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          quantity:  i.quantity,
          size:      i.size,
          color:     i.color,
        })),
      };

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed");

      if (data.payment?.required) {
        const initializeResponse = await fetch("/api/checkout/paystack/initialize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderNumber: data.order.orderNumber,
            attemptId: data.payment.attemptId,
            accessToken: data.accessToken,
          }),
        });
        const initialized = await initializeResponse.json();
        if (
          !initializeResponse.ok ||
          typeof initialized.authorizationUrl !== "string" ||
          typeof initialized.reference !== "string" ||
          initialized.reference !== data.payment.reference
        ) {
          throw new Error(initialized.error || "Unable to prepare secure payment. Your reservation is safe; retry shortly.");
        }
        await launchPaymentPopup({
          orderNumber: data.order.orderNumber,
          accessToken: data.accessToken,
          attemptId: data.payment.attemptId,
          reference: initialized.reference,
          accessCode: typeof initialized.accessCode === "string" ? initialized.accessCode : null,
          authorizationUrl: initialized.authorizationUrl,
        });
        return;
      }

      if (userEmail && form.address && form.phone) {
        const alreadySaved = savedAddresses.some(
          (a) => a.address === form.address && a.phone === form.phone
        );
        if (!alreadySaved) {
          fetch("/api/account/addresses", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name:      form.name,
              phone:     form.phone,
              address:   form.address,
              city:      form.city,
              region:    form.region,
              isDefault: savedAddresses.length === 0,
            }),
          }).catch(() => {});
        }
      }

      checkoutTerminalRef.current = true;
      setPaymentPhase("navigating");
      clearCart();
      window.location.assign(buildCheckoutSuccessUrl(data.order.orderNumber, data.accessToken));
    } catch (checkoutError) {
      setPaymentPhase("idle");
      setError(checkoutError instanceof Error ? checkoutError.message : "Network error. Please try again.");
      releaseSubmission();
    }
  }

  if (loading) {
    return (
      <div className="container-store py-12">
        <div className="h-8 bg-gray-100 shimmer w-48 mb-8" />
        <div className="grid md:grid-cols-2 gap-8">
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 bg-gray-100 shimmer" />
            ))}
          </div>
          <div className="h-64 bg-gray-100 shimmer" />
        </div>
      </div>
    );
  }

  return (
    <div className="container-store py-8">
      <h1 className="section-heading mb-8">Checkout</h1>

      <form onSubmit={handleSubmit} className="grid lg:grid-cols-2 gap-10">
        {/* ── Left: form ─────────────────────────────────────────────── */}
        <div className="space-y-8">

          {/* Contact */}
          <section>
            <h2 className="font-bold text-sm uppercase tracking-widest mb-4 border-b pb-2">
              Contact Info
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Full Name <span className="text-brand-red">*</span>
                </label>
                <input
                  required
                  type="text"
                  className="input-field"
                  value={form.name}
                  onChange={(e) => update("name", e.target.value)}
                  placeholder="e.g. Akua Mensah"
                  maxLength={120}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Phone <span className="text-brand-red">*</span>
                </label>
                <input
                  required
                  type="tel"
                  className="input-field"
                  value={form.phone}
                  onChange={handlePhoneChange}
                  placeholder="e.g. 0244 000 000"
                  maxLength={20}
                  inputMode="tel"
                />
              </div>
              <label className="sm:col-span-2 flex cursor-pointer items-start gap-2 rounded-sm border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs leading-relaxed text-gray-600">
                <input
                  type="checkbox"
                  checked={form.whatsappUpdatesOptIn}
                  onChange={(event) => update("whatsappUpdatesOptIn", event.target.checked)}
                  className="mt-0.5"
                />
                <span>Send transactional order-status updates to this phone number on WhatsApp. This is separate from promotional alerts and can be left unchecked.</span>
              </label>
              <div className="sm:col-span-2">
                <label htmlFor="checkout-email" className="block text-xs font-semibold mb-1">
                  Email <span className="text-gray-400 font-normal">{form.paymentMethod === "paystack" ? "(required for online payment)" : "(optional)"}</span>
                </label>
                <input
                  id="checkout-email"
                  required={form.paymentMethod === "paystack"}
                  type="email"
                  className="input-field"
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                  placeholder="your@email.com"
                  maxLength={255}
                />
              </div>
            </div>
          </section>

          {/* Delivery address */}
          <section>
            <h2 className="font-bold text-sm uppercase tracking-widest mb-4 border-b pb-2">
              Delivery Address
            </h2>

            {/* Saved address quick-fill for logged-in users */}
            {savedAddresses.length > 0 && (
              <div className="mb-4 bg-gray-50 border border-gray-200 p-3 rounded-sm">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                  Saved Addresses
                </p>
                <div className="flex flex-wrap gap-2">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setForm((f) => ({
                        ...f,
                        name:    addr.name,
                        phone:   addr.phone,
                        address: addr.address,
                        city:    addr.city,
                        region:  addr.region,
                        email:   f.email || userEmail,
                      }))}
                      className={`text-left text-xs border px-2.5 py-1.5 transition-colors hover:border-brand-black ${
                        form.address === addr.address && form.phone === addr.phone
                          ? "border-brand-black bg-white font-semibold"
                          : "border-gray-300 bg-white"
                      }`}
                    >
                      {addr.name} · {addr.address.slice(0, 22)}{addr.address.length > 22 ? "…" : ""}
                      {addr.isDefault && <span className="ml-1 text-brand-gold">★</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Street Address <span className="text-brand-red">*</span>
                </label>
                <AddressAutocomplete
                  value={form.address}
                  onChange={(val) => update("address", val)}
                  onSelectSuggestion={handleAddressSelect}
                  placeholder="e.g. 12 Osu Badu St, East Legon"
                />
                <p className="text-xs text-gray-400 mt-1">
                  Start typing to see suggestions
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    className="input-field"
                    value={form.city}
                    onChange={(e) => update("city", e.target.value)}
                    placeholder="e.g. Accra"
                    maxLength={80}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Region
                  </label>
                  <select
                    className="input-field"
                    value={form.region}
                    onChange={(e) => update("region", e.target.value)}
                  >
                    {GHANA_REGIONS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* Delivery method */}
          <section>
            <h2 className="font-bold text-sm uppercase tracking-widest mb-4 border-b pb-2">
              Delivery Method
            </h2>
            <div className="space-y-2">
              {deliveryMethods.map((m) => {
                const fee = fees[METHOD_FEE_KEY[m.id]];
                return (
                  <label
                    key={m.id}
                    className={`flex items-center justify-between p-4 border cursor-pointer transition-colors ${
                      form.deliveryMethod === m.id
                        ? "border-brand-black bg-gray-50"
                        : "border-gray-200 hover:border-gray-400"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="deliveryMethod"
                        value={m.id}
                        checked={form.deliveryMethod === m.id}
                        onChange={() => update("deliveryMethod", m.id)}
                        className="accent-brand-black"
                      />
                      <div>
                        <p className="font-semibold text-sm">{m.label}</p>
                        <p className="text-xs text-gray-500">{m.desc}</p>
                      </div>
                    </div>
                    <span className="font-bold text-sm">
                      {fee === 0 ? "FREE" : formatPrice(fee)}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* Payment */}
          <section>
            <h2 className="font-bold text-sm uppercase tracking-widest mb-4 border-b pb-2">
              Payment Method
            </h2>
            <div className="grid grid-cols-1 gap-2">
              {!paymentAvailability.anyAvailable && (
                <p role="alert" className="border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                  No payment methods are currently available. Please contact the store before placing your order.
                </p>
              )}
              {paymentMethods.map((p) => {
                const selected = form.paymentMethod === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectPaymentMethod(p.id)}
                    onFocus={() => p.id === "paystack" && void preloadSecurePaymentPopup().catch(() => {})}
                    onPointerEnter={() => p.id === "paystack" && void preloadSecurePaymentPopup().catch(() => {})}
                    className={`group flex items-center gap-3 p-4 border-2 cursor-pointer text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-pink ${
                      selected
                        ? "border-brand-black bg-black text-white shadow-lg"
                        : "border-gray-200 bg-white hover:border-gray-900 hover:shadow-md hover:-translate-y-0.5"
                    }`}
                    role="radio"
                    aria-checked={selected}
                  >
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-[11px] font-black flex-shrink-0 transition-transform duration-200 ${
                        selected ? "scale-110" : "group-hover:scale-105"
                      }`}
                      style={{ backgroundColor: p.dot, color: p.dotText }}
                    >
                      {p.abbr}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className={`font-bold text-sm transition-colors ${selected ? "text-white" : "text-gray-900"}`}>
                        {p.label}
                      </p>
                      <p className={`text-xs transition-colors truncate ${selected ? "text-white/60" : "text-gray-500"}`}>
                        {p.desc}
                      </p>
                    </div>
                    <span
                      className={`flex-shrink-0 h-5 w-5 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                        selected
                          ? "border-white bg-brand-pink"
                          : "border-gray-300 bg-transparent"
                      }`}
                    >
                      {selected && <span className="h-2 w-2 rounded-full bg-white block" />}
                    </span>
                  </button>
                );
              })}
            </div>

            {form.paymentMethod && (
              <div className={`mt-3 border px-3 py-2 text-xs ${form.paymentMethod === "paystack" ? "border-sky-200 bg-sky-50 text-sky-900" : "border-green-200 bg-green-50 text-green-800"}`}>
                {form.paymentMethod === "paystack" ? (
                  <><strong>Secure Online Payment</strong><span className="block mt-0.5">Secure online payment — pay with Card or Mobile Money.</span></>
                ) : (
                  <><strong>Pay on Delivery</strong><span className="block mt-0.5">{deliveryCopy.pay_on_delivery_instructions}</span></>
                )}
              </div>
            )}
          </section>

          {/* Coupon */}
          <div>
            <label className="block text-xs font-semibold mb-1">
              Coupon Code{" "}
              <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <div className="relative">
              <input
                type="text"
                className={`input-field uppercase pr-8 ${
                  couponStatus.valid === true  ? "border-green-500 bg-green-50" :
                  couponStatus.valid === false ? "border-red-400 bg-red-50"    : ""
                }`}
                value={form.couponCode}
                onChange={(e) => handleCouponChange(e.target.value)}
                placeholder="e.g. LAMPSI10"
                maxLength={40}
              />
              {couponStatus.validating && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 border-2 border-gray-300 border-t-brand-black rounded-full animate-spin" />
              )}
            </div>
            {couponStatus.message && (
              <p className={`text-xs mt-1.5 font-medium ${couponStatus.valid ? "text-green-600" : "text-red-500"}`}>
                {couponStatus.message}
              </p>
            )}
          </div>

          {/* Gift card */}
          <div>
            <label className="block text-xs font-semibold mb-1">
              Gift Card <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <div className="relative">
              <input
                type="text"
                className={`input-field uppercase pr-8 ${
                  giftCardStatus.valid === true ? "border-green-500 bg-green-50" :
                  giftCardStatus.valid === false ? "border-red-400 bg-red-50" : ""
                }`}
                value={form.giftCardCode}
                onChange={(e) => handleGiftCardChange(e.target.value)}
                placeholder="Enter gift card code"
                maxLength={80}
              />
              {giftCardStatus.validating && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 border-2 border-gray-300 border-t-brand-black rounded-full animate-spin" />
              )}
            </div>
            {giftCardStatus.message && (
              <p className={`text-xs mt-1.5 font-medium ${giftCardStatus.valid ? "text-green-600" : "text-red-500"}`}>
                {giftCardStatus.message}
              </p>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold mb-1">
              Order Notes{" "}
              <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              className="input-field resize-none"
              rows={2}
              value={form.notes}
              onChange={(e) => update("notes", e.target.value)}
              placeholder="Any special instructions for delivery?"
              maxLength={500}
            />
          </div>
        </div>

        {/* ── Right: summary ─────────────────────────────────────────── */}
        <div>
          {/* Trust badges */}
          <div className="mb-4 backdrop-blur-sm bg-brand-black/95 border border-white/10 p-4 rounded-sm flex flex-wrap gap-3 text-white">
            <div className="flex items-center gap-2 text-xs">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C9A84C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              <span>256-bit SSL secure</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C9A84C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
              <span>Return requests accepted within {deliveryCopy.returns_window_days} days of delivery</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C9A84C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="1" y="3" width="15" height="13" rx="1"/><path d="M16 8h4l3 5v4h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
              <span>Nation-wide delivery</span>
            </div>
          </div>

          <div className="border border-gray-200 p-6 sticky top-24">
            <h2 className="font-black text-base uppercase tracking-wide mb-4">
              Order Summary
            </h2>

            <div className="space-y-3 mb-4 max-h-48 overflow-y-auto">
              {items.map((item) => {
                const product = products[item.productId];
                if (!product) return null;
                const variant = product.variants.find((v) => v.id === item.variantId);
                const price = variant?.price ?? product.price;
                return (
                  <div
                    key={`${item.productId}-${item.variantId}`}
                    className="flex justify-between text-sm gap-2"
                  >
                    <span className="text-gray-700 truncate">
                      {product.name}
                      {item.size && ` (${item.size})`} × {item.quantity}
                    </span>
                    <span className="font-semibold whitespace-nowrap">
                      {formatPrice(price * item.quantity)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="border-t pt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              {couponDiscount > 0 && (
                <div className="flex justify-between text-green-600 font-semibold">
                  <span>Discount ({form.couponCode})</span>
                  <span>-{formatPrice(couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-500">Delivery</span>
                <span>
                  {deliveryFee === 0 ? (
                    <span className="text-green-600 font-semibold">FREE</span>
                  ) : (
                    formatPrice(deliveryFee)
                  )}
                </span>
              </div>
              {giftCardApplied > 0 && (
                <div className="flex justify-between text-green-600 font-semibold">
                  <span>Gift card ({form.giftCardCode})</span>
                  <span>-{formatPrice(giftCardApplied)}</span>
                </div>
              )}
              <div className="flex justify-between font-black text-base border-t pt-2">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
            </div>

            {error && (
              <p role="status" className="text-brand-red text-sm mt-3 font-medium">{error}</p>
            )}

            {activePayment && ["cancelled", "pending", "fallback"].includes(paymentPhase) && (
              <div className="mt-3 flex flex-col gap-2 border border-gray-200 bg-gray-50 p-3 text-sm">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={paymentPhase === "pending" ? () => void verifyActivePayment(activePayment) : reopenActivePayment}
                  className="btn-outline w-full py-2.5 disabled:opacity-60"
                >
                  {paymentPhase === "pending" ? "Check Payment Status" : "Open Secure Payment Again"}
                </button>
                {paymentPhase === "fallback" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={continueWithHostedPayment}
                    className="text-xs font-semibold text-gray-700 underline underline-offset-2 disabled:opacity-60"
                  >
                    Use secure hosted payment page
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !paymentAvailability.anyAvailable || !form.paymentMethod}
              className="btn-primary w-full mt-5 py-4 text-base"
            >
              {submitting
                ? form.paymentMethod === "paystack"
                  ? paymentPhase === "verifying"
                    ? "Confirming Secure Payment…"
                    : paymentPhase === "popup"
                      ? "Secure Payment Open"
                      : paymentPhase === "navigating"
                        ? "Opening Confirmation…"
                        : "Preparing Secure Payment…"
                  : "Placing Order…"
                : `${form.paymentMethod === "paystack" ? "Continue to Secure Payment" : "Place Order"} · ${formatPrice(total)}`}
            </button>

            <p className="text-xs text-gray-400 text-center mt-2">
              By placing your order you agree to our{" "}
              <a href="/terms" className="underline">
                Terms
              </a>
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
