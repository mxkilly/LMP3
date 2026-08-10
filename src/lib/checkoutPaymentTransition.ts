export const HOSTED_PAYMENT_ORDER_SESSION_KEY = "lampsi_hosted_payment_order";

type PaymentVerificationResult = {
  verified?: unknown;
  state?: unknown;
  orderNumber?: unknown;
};

type VerifiedPaymentTransition = {
  result: PaymentVerificationResult;
  expectedOrderNumber: string;
  accessToken: string;
  isTransitioning: () => boolean;
  markTransitioning: () => void;
  clearCart: () => void;
  navigate: (url: string) => void;
};

export function buildCheckoutSuccessUrl(orderNumber: string, accessToken?: string): string {
  const order = encodeURIComponent(orderNumber);
  return accessToken
    ? `/checkout/success?order=${order}&access=${encodeURIComponent(accessToken)}`
    : `/checkout/success?order=${order}`;
}

export function confirmedPaymentOrderNumber(
  result: PaymentVerificationResult,
  expectedOrderNumber: string
): string | null {
  const confirmedState = result.state === "PAID" || result.state === "ALREADY_PAID";
  return result.verified === true && confirmedState && result.orderNumber === expectedOrderNumber
    ? expectedOrderNumber
    : null;
}

export function completeVerifiedPaymentTransition({
  result,
  expectedOrderNumber,
  accessToken,
  isTransitioning,
  markTransitioning,
  clearCart,
  navigate,
}: VerifiedPaymentTransition): boolean {
  if (isTransitioning()) return false;
  const orderNumber = confirmedPaymentOrderNumber(result, expectedOrderNumber);
  if (!orderNumber) return false;

  // The synchronous guard must be visible to the checkout cart effect before
  // clearing the purchased cart can re-render it.
  markTransitioning();
  clearCart();
  navigate(buildCheckoutSuccessUrl(orderNumber, accessToken));
  return true;
}
