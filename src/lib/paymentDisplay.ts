export function customerPaymentMethodLabel(paymentMethod?: string | null): string {
  if (paymentMethod === "paystack") return "Online Payment";
  if (paymentMethod === "cash") return "Pay on Delivery";
  return paymentMethod?.replace(/-/g, " ") || "Not specified";
}

export function customerOrderEventNote(note?: string | null): string {
  if (!note) return "";
  return note
    .replace(/Verified Paystack card payment/gi, "Card payment verified")
    .replace(/Verified Paystack mobile_money payment/gi, "Mobile Money payment verified")
    .replace(/Paystack transaction reversed/gi, "Online payment reversed")
    .replace(/Paystack/gi, "online payment");
}
