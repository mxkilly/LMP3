"use client";

export type SecurePaymentPopupCallbacks = {
  onLoad: () => void;
  onSuccess: () => void;
  onCancel: () => void;
  onError: (message: string) => void;
};

let paystackModulePromise: Promise<typeof import("@paystack/inline-js")> | null = null;

function loadPaystackModule() {
  if (!paystackModulePromise) {
    paystackModulePromise = import("@paystack/inline-js").catch((error) => {
      paystackModulePromise = null;
      throw error;
    });
  }
  return paystackModulePromise;
}

export async function preloadSecurePaymentPopup(): Promise<void> {
  await loadPaystackModule();
}

export async function resumeSecurePaymentPopup(
  accessCode: string,
  callbacks: SecurePaymentPopupCallbacks
): Promise<void> {
  const { default: PaystackPop } = await loadPaystackModule();
  const popup = new PaystackPop();
  popup.resumeTransaction(accessCode, {
    onLoad: () => callbacks.onLoad(),
    // This callback is only a signal to start LAMPSI's server verification.
    // Its browser-provided transaction fields are deliberately not trusted.
    onSuccess: () => callbacks.onSuccess(),
    onCancel: () => callbacks.onCancel(),
    onError: (error) => callbacks.onError(error?.message || "The secure payment window could not load."),
  });
}
