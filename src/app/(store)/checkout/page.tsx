"use client";

import { cartLineKey } from "@/lib/cartLine";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/utils";
import { addressRegions, standardEstimate } from "@/lib/deliveryRegions";
import { calculateDeliveryFee, roundMoney } from "@/lib/commerceRules";
import { settingNumber } from "@/lib/publicSettings";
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
  { id: "cash", label: "Pay on Delivery", dot: "#15803D", dotText: "#fff", abbr: "₵", desc: "Pay when your order arrives" },
];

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
  delivery_regional_estimates: "{}",
  delivery_standard_estimate: "Estimated 2–5 business days",
  delivery_express_estimate: "Same-day or next-business-day where available",
  pickup_instructions: "Pickup is available after the store confirms the order is ready.",
  pay_on_delivery_instructions: "Pay when your order arrives. The store will confirm the accepted payment options before delivery.",
  returns_window_days: 14,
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
  const { items, hydrated, clearCart } = useCart();
  const router = useRouter();

  const [products, setProducts]         = useState<Record<string, Product>>({});
  const [loading, setLoading]           = useState(true);
  const [submitting, setSubmitting]     = useState(false);
  const [error, setError]               = useState("");
  const [fees, setFees]                 = useState<DeliveryFees>(FEE_DEFAULTS);
  const [deliveryCopy, setDeliveryCopy] = useState(DELIVERY_COPY_DEFAULTS);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [userEmail, setUserEmail]       = useState("");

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
  const checkoutAttributionKeyRef = useRef("");

  // Fetch products, delivery fees, and user saved addresses on mount
  useEffect(() => {
    if (!hydrated) return;
    if (items.length === 0) {
      router.replace("/cart");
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
          setFees({
            delivery_standard: settingNumber(s.delivery_standard, FEE_DEFAULTS.delivery_standard, { min: 0 }),
            delivery_express: settingNumber(s.delivery_express, FEE_DEFAULTS.delivery_express, { min: 0 }),
            delivery_pickup: settingNumber(s.delivery_pickup, FEE_DEFAULTS.delivery_pickup, { min: 0 }),
            free_delivery_threshold: settingNumber(s.free_delivery_threshold, FEE_DEFAULTS.free_delivery_threshold, { min: 0 }),
          });
          setDeliveryCopy({
            delivery_regional_estimates: s.delivery_regional_estimates || "{}",
            delivery_standard_estimate: s.delivery_standard_estimate || DELIVERY_COPY_DEFAULTS.delivery_standard_estimate,
            delivery_express_estimate: s.delivery_express_estimate || DELIVERY_COPY_DEFAULTS.delivery_express_estimate,
            pickup_instructions: s.pickup_instructions || DELIVERY_COPY_DEFAULTS.pickup_instructions,
            pay_on_delivery_instructions: s.pay_on_delivery_instructions || DELIVERY_COPY_DEFAULTS.pay_on_delivery_instructions,
            returns_window_days: settingNumber(s.returns_window_days, DELIVERY_COPY_DEFAULTS.returns_window_days, { min: 14, max: 90 }),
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
  }, [hydrated, items, router]);

  useEffect(() => {
    const attributedItems = items.flatMap((item) => (
      item.aiConversationId && item.aiAttributionSource
        ? [{
            productId: item.productId,
            variantId: item.variantId,
            aiConversationId: item.aiConversationId,
            aiAttributionSource: item.aiAttributionSource,
          }]
        : []
    ));
    if (!attributedItems.length) {
      checkoutAttributionKeyRef.current = "";
      return;
    }
    const attributionKey = JSON.stringify(attributedItems
      .map((item) => [item.aiConversationId, item.productId, item.variantId, item.aiAttributionSource])
      .sort());
    if (checkoutAttributionKeyRef.current === attributionKey) return;
    checkoutAttributionKeyRef.current = attributionKey;
    void fetch("/api/ai/checkout-start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: attributedItems }),
      keepalive: true,
    }).catch(() => undefined);
  }, [items]);

  function update(field: string, value: string | boolean) {
    setForm((f) => ({ ...f, [field]: value }));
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

  const feeFor = (deliveryMethod: "standard" | "express" | "pickup") => calculateDeliveryFee({
    subtotal,
    deliveryMethod,
    standardFee: fees.delivery_standard,
    expressFee: fees.delivery_express,
    pickupFee: fees.delivery_pickup,
    freeDeliveryThreshold: fees.free_delivery_threshold,
  });
  const deliveryMethods = [
    { id: "standard", label: "Standard Delivery", desc: standardEstimate(form.region, deliveryCopy).text },
    { id: "express", label: "Express Delivery", desc: deliveryCopy.delivery_express_estimate },
    { id: "pickup", label: "Pickup Point", desc: deliveryCopy.pickup_instructions },
  ] as const;
  const deliveryFee = feeFor(deliveryMethods.find(method => method.id === form.deliveryMethod)?.id ?? "standard");
  const paymentMethods = PAYMENT_METHODS.map((method) => ({
    ...method,
    desc: deliveryCopy.pay_on_delivery_instructions,
  }));
  const couponDiscount = couponStatus.valid ? roundMoney(couponStatus.discount) : 0;
  const amountBeforeGiftCard = roundMoney(Math.max(0, subtotal - couponDiscount + deliveryFee));
  const giftCardApplied = giftCardStatus.valid
    ? roundMoney(Math.min(giftCardStatus.balance, amountBeforeGiftCard))
    : 0;
  const total = roundMoney(Math.max(0, amountBeforeGiftCard - giftCardApplied));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const payload = {
        ...form,
        // Send undefined instead of empty string so server treats email as absent
        email: form.email.trim() || undefined,
        items: items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          quantity:  i.quantity,
          size:      i.size,
          color:     i.color,
          aiConversationId: i.aiConversationId,
          aiAttributionSource: i.aiAttributionSource,
        })),
      };

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Checkout failed");
        return;
      }

      // Auto-save address for logged-in users who don't have this address saved yet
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

      clearCart();
      router.push(
        `/checkout/success?order=${encodeURIComponent(data.order.orderNumber)}&access=${encodeURIComponent(data.accessToken)}`
      );
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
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
                  Email <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <input
                  id="checkout-email"
                  required={false}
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
                  <label className="block text-xs font-semibold mb-1" htmlFor="delivery-region">Region</label>
                  <select
                    id="delivery-region"
                    className="input-field"
                    value={form.region}
                    onChange={(e) => update("region", e.target.value)}
                  >
                    {addressRegions(form.region).map((r) => (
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
                const fee = feeFor(m.id);
                return (
                  <label
                    key={m.id}
                      className={`flex items-center justify-between gap-3 p-4 border cursor-pointer transition-colors ${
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
                    <span className="shrink-0 text-sm font-bold">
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
              {paymentMethods.map((p) => {
                const selected = form.paymentMethod === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => update("paymentMethod", p.id)}
                    className={`group flex cursor-pointer items-center gap-3 border-2 p-4 text-left transition-[border-color,background-color,color,box-shadow] duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-pink ${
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
                      className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2 transition-[border-color,background-color] duration-200 ${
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

            <div className="mt-3 border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800">
              <strong>Pay on delivery</strong> — {deliveryCopy.pay_on_delivery_instructions} No card details are collected at checkout.
            </div>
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
        <div className="min-w-0">
          {/* Trust badges */}
          <div className="mb-4 backdrop-blur-sm bg-brand-black/95 border border-white/10 p-4 rounded-sm flex flex-wrap gap-3 text-white">
            <div className="flex items-center gap-2 text-xs">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C9A84C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              <span>256-bit SSL secure</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C9A84C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
              <span>{deliveryCopy.returns_window_days}-day online change-of-mind cancellation window</span>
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
                    key={cartLineKey(item)}
                    className="flex justify-between text-sm gap-2"
                  >
                    <span className="min-w-0 break-words text-gray-700">
                      {product.name}
                      <span className="block text-xs text-gray-600">{[item.color, item.size, `Qty ${item.quantity}`].filter(Boolean).join(" · ")}</span>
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
              <p className="text-brand-red text-sm mt-3 font-medium">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full mt-5 py-4 text-base"
            >
              {submitting ? "Placing Order..." : `Place Order · ${formatPrice(total)}`}
            </button>

            <p className="mt-3 text-center text-xs leading-5 text-gray-500">
              By placing your order, you agree to the <Link href="/terms" className="font-semibold underline underline-offset-2">Terms of Service</Link> and acknowledge the <Link href="/privacy-policy" className="font-semibold underline underline-offset-2">Privacy Policy</Link>. Delivery and returns are subject to our <Link href="/delivery-policy" className="font-semibold underline underline-offset-2">Delivery Policy</Link> and <Link href="/refund-cancellation-policy" className="font-semibold underline underline-offset-2">Refund &amp; Cancellation Policy</Link>.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
