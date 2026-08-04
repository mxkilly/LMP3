"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ShoppingBag, X, ArrowRight } from "lucide-react";

interface CartToastProps {
  productName: string;
  size?: string;
  quantity: number;
  cartTotal: number;
  onClose: () => void;
}

export default function CartToast({
  productName,
  size,
  quantity,
  cartTotal,
  onClose,
}: CartToastProps) {
  useEffect(() => {
    const t = setTimeout(onClose, 5000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      className="fixed bottom-6 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm shadow-2xl bg-white border border-gray-200 animate-slide-up"
      role="status"
      aria-live="polite"
    >
      {/* Green header */}
      <div className="bg-green-600 px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2 text-white text-sm font-bold">
          <ShoppingBag size={15} />
          Added to bag!
        </div>
        <button
          onClick={onClose}
          className="text-white/70 hover:text-white transition-colors"
          aria-label="Close"
        >
          <X size={16} />
        </button>
      </div>

      {/* Product info */}
      <div className="px-4 py-3 border-b border-gray-100">
        <p className="text-sm font-semibold text-gray-800 truncate">{productName}</p>
        <p className="text-xs text-gray-500 mt-0.5">
          {size ? `Size ${size} · ` : ""}Qty {quantity}
          {cartTotal > 0 && (
            <span className="ml-2 font-medium text-gray-700">
              · Bag total: {cartTotal} item{cartTotal !== 1 ? "s" : ""}
            </span>
          )}
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-2 p-3">
        <button
          onClick={onClose}
          className="flex-1 border border-gray-300 py-2.5 text-xs font-bold uppercase tracking-wider text-gray-600 hover:border-gray-500 transition-colors"
        >
          Keep Shopping
        </button>
        <Link
          href="/checkout"
          onClick={onClose}
          className="flex-1 btn-primary py-2.5 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5"
        >
          Checkout
          <ArrowRight size={13} />
        </Link>
      </div>
    </div>
  );
}
