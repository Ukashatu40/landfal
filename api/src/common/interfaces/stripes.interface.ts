export interface StripePaymentIntentResponse {
  id: string;
  object: string;
  amount: number;
  currency: string;
  amount_received: number;
  status: string;
  client_secret: string;
  payment_method: string | null;
  metadata: Record<string, any>;
}

export interface StripeWebhookEvent {
  id: string;
  object: string;
  type: string;
  data: {
    object: {
      id: string;
      amount: number;
      amount_received: number;
      currency: string;
      status: string;
      payment_method: string | null;
      latest_charge: string | null;
      metadata: Record<string, any>;
      charges?: {
        data: {
          id: string;
          payment_method_details: {
            card?: {
              brand: string;
              last4: string;
            };
          };
        }[];
      };
    };
  };
}
