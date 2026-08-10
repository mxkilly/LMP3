import { Check, Circle, XCircle } from "lucide-react";
import {
  CUSTOMER_ORDER_STATUS,
  CUSTOMER_ORDER_STEPS,
  customerOrderStatus,
  customerPaymentStatusLabel,
  orderStageState,
} from "@/lib/orderDisplay";

const ORDER_BADGE_STYLES: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-blue-100 text-blue-800",
  PROCESSING: "bg-indigo-100 text-indigo-800",
  SHIPPED: "bg-purple-100 text-purple-800",
  DELIVERED: "bg-green-100 text-green-800",
  CANCELLED: "bg-red-100 text-red-700",
};

const PAYMENT_BADGE_STYLES: Record<string, string> = {
  PAID: "bg-green-100 text-green-800",
  REFUNDED: "bg-green-100 text-green-800",
  REFUND_PENDING: "bg-amber-100 text-amber-800",
  PENDING: "bg-amber-100 text-amber-800",
  FAILED: "bg-red-100 text-red-700",
  REVERSED: "bg-red-100 text-red-700",
};

export function OrderStatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex max-w-full rounded-full px-2.5 py-1 text-[11px] font-bold uppercase leading-tight tracking-wide ${ORDER_BADGE_STYLES[status] ?? "bg-gray-100 text-gray-700"}`}>
      {customerOrderStatus(status).label}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold uppercase leading-tight tracking-wide ${PAYMENT_BADGE_STYLES[status] ?? "bg-gray-100 text-gray-700"}`}>
      {customerPaymentStatusLabel(status)}
    </span>
  );
}

export function OrderProgressTracker({
  status,
  cancelReason,
}: {
  status: string;
  cancelReason?: string | null;
}) {
  const current = customerOrderStatus(status);

  if (status === "CANCELLED") {
    return (
      <section aria-label="Order status" className="border border-red-200 bg-red-50 p-4 sm:p-5">
        <div className="flex items-start gap-3 text-red-800">
          <XCircle className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm font-black uppercase tracking-widest">Cancelled</h2>
            <p className="mt-1 text-sm">{current.description}</p>
            {cancelReason && <p className="mt-2 break-words text-xs text-red-700">Reason: {cancelReason}</p>}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Order progress" className="border border-gray-200 bg-gray-50 p-4 sm:p-5">
      <div className="border-l-4 border-brand-gold pl-3">
        <h2 className="text-sm font-black uppercase tracking-widest">{current.stageLabel}</h2>
        <p className="mt-1 text-sm text-gray-600">{current.description}</p>
      </div>
      <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-5" data-mobile-layout="stacked">
        {CUSTOMER_ORDER_STEPS.map((stage) => {
          const display = CUSTOMER_ORDER_STATUS[stage];
          const state = orderStageState(status, stage);
          return (
            <li
              key={stage}
              aria-current={state === "current" ? "step" : undefined}
              className={`flex min-w-0 items-start gap-3 border p-3 sm:flex-col sm:gap-2 ${
                state === "current"
                  ? "border-brand-black bg-white"
                  : state === "completed"
                    ? "border-gray-300 bg-white"
                    : "border-gray-200 bg-gray-50 text-gray-400"
              }`}
            >
              <span className={`inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border-2 ${
                state === "completed"
                  ? "border-brand-black bg-brand-black text-white"
                  : state === "current"
                    ? "border-brand-black bg-white text-brand-black"
                    : "border-gray-300 bg-white text-gray-300"
              }`} aria-hidden="true">
                {state === "completed" ? <Check size={14} /> : state === "current" ? <span className="h-2.5 w-2.5 rounded-full bg-brand-black" /> : <Circle size={11} />}
              </span>
              <div className="min-w-0">
                <p className={`break-words text-xs font-bold ${state === "current" ? "text-brand-black" : ""}`}>{display.stageLabel}</p>
                <p className={`mt-0.5 break-words text-[11px] leading-relaxed ${state === "upcoming" ? "text-gray-400" : "text-gray-500"}`}>{display.description}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
