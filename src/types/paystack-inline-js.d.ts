declare module "@paystack/inline-js" {
  type ResumeCallbacks = {
    onLoad?: (response: { id?: string | number; accessCode?: string }) => void;
    onSuccess?: (response: { id?: string | number; reference?: string; message?: string }) => void;
    onCancel?: () => void;
    onError?: (error: { message?: string }) => void;
  };

  export default class PaystackPop {
    resumeTransaction(accessCode: string, callbacks?: ResumeCallbacks): unknown;
  }
}
