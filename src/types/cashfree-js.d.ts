declare module "@cashfreepayments/cashfree-js" {
  export type CheckoutResult = {
    error?: { message?: string; code?: string; type?: string };
    redirect?: boolean;
    paymentDetails?: { paymentMessage?: string };
  };
  export type CashfreeInstance = {
    checkout(options: {
      paymentSessionId: string;
      redirectTarget?: "_self" | "_blank" | "_top" | "_modal" | HTMLElement;
    }): Promise<CheckoutResult>;
  };
  export function load(options: { mode: "sandbox" | "production" }): Promise<CashfreeInstance | null>;
}
