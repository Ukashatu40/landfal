'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { Building2, CreditCard } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { Notice } from '@/components/ui/feedback';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { useApiMutation } from '@/lib/api/hooks';
import type { InitializedPayment, Payment } from '@/lib/api/types';
import { formatMinor } from '@/lib/format';
import { paymentTypeLabel } from '@/lib/labels';
import { cn } from '@/lib/utils';

const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

const PROOF_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

type Method = 'card' | 'transfer';
const REFRESH = [['payments'], ['payment'], ['dashboard']];

export function PayDialog({ payment, onClose }: { payment: Payment | null; onClose: () => void }) {
  const [method, setMethod] = useState<Method>('card');
  const [stripeSecret, setStripeSecret] = useState<string | null>(null);

  const close = () => {
    setStripeSecret(null);
    onClose();
  };

  return (
    <Dialog
      open={!!payment}
      onClose={close}
      title={payment ? `Pay ${formatMinor(payment.amount, payment.currency)}` : 'Pay'}
      description={payment ? `${paymentTypeLabel(payment.paymentType)}${payment.description ? ` — ${payment.description}` : ''}` : undefined}
    >
      {payment && (
        stripeSecret ? (
          <StripeStep clientSecret={stripeSecret} payment={payment} onDone={close} />
        ) : (
          <>
            <div role="tablist" aria-label="Payment method" className="mb-5 grid grid-cols-2 gap-2">
              {([['card', 'Pay by card', CreditCard], ['transfer', 'Bank transfer', Building2]] as const).map(([key, label, Icon]) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={method === key}
                  onClick={() => setMethod(key)}
                  className={cn('flex items-center justify-center gap-2 rounded-field border px-3 py-2.5 text-sm font-medium', method === key ? 'border-abyss bg-abyss text-white' : 'border-line hover:bg-water')}
                >
                  <Icon className="size-4" /> {label}
                </button>
              ))}
            </div>
            {method === 'card' ? (
              <CardStep payment={payment} onStripe={setStripeSecret} />
            ) : (
              <TransferStep payment={payment} onDone={close} />
            )}
          </>
        )
      )}
    </Dialog>
  );
}

function CardStep({ payment, onStripe }: { payment: Payment; onStripe: (secret: string) => void }) {
  const start = useApiMutation(() => api.post<InitializedPayment>(`/payments/${payment.id}/pay`), {
    onSuccess: ({ data }) => {
      if (data.gateway === 'paystack' && data.authorizationUrl) {
        window.location.assign(data.authorizationUrl);
      } else if (data.gateway === 'stripe' && data.clientSecret) {
        onStripe(data.clientSecret);
      }
    },
  });
  const needsStripe = payment.currency !== 'NGN';

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        {needsStripe ? 'You will enter your card details securely with Stripe.' : 'You will be taken to Paystack to pay securely, then brought back here.'} We never see or store your card number.
      </p>
      {needsStripe && !stripePromise && (
        <Notice tone="warn" title="Card payments are not set up for this currency yet">Pay by bank transfer instead, or contact support.</Notice>
      )}
      <Button size="lg" className="w-full" loading={start.isPending} disabled={needsStripe && !stripePromise} onClick={() => start.mutate()}>
        Continue to payment
      </Button>
    </div>
  );
}

function StripeStep({ clientSecret, payment, onDone }: { clientSecret: string; payment: Payment; onDone: () => void }) {
  return (
    <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: 'flat', variables: { colorPrimary: '#0b2a3a', borderRadius: '8px' } } }}>
      <StripeForm payment={payment} onDone={onDone} />
    </Elements>
  );
}

function StripeForm({ payment, onDone }: { payment: Payment; onDone: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const verify = useApiMutation((reference: string) => api.post('/payments/verify', { reference }), {
    success: 'Payment received',
    invalidate: REFRESH,
    onSuccess: onDone,
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);
    const result = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
      confirmParams: { return_url: `${window.location.origin}/portal/payments/${payment.id}` },
    });
    setBusy(false);
    if (result.error) return setError(result.error.message ?? 'The payment could not be completed.');
    if (result.paymentIntent) verify.mutate(result.paymentIntent.id);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <PaymentElement />
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <Button type="submit" size="lg" className="w-full" loading={busy || verify.isPending} disabled={!stripe}>
        Pay {formatMinor(payment.amount, payment.currency)}
      </Button>
    </form>
  );
}

const transferSchema = z.object({
  manualReference: z.string().trim().min(3, 'Enter the transfer reference').max(100),
  bankName: z.string().max(100).optional(),
});

function TransferStep({ payment, onDone }: { payment: Payment; onDone: () => void }) {
  const [proof, setProof] = useState<File | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);
  const form = useForm<z.input<typeof transferSchema>>({ resolver: zodResolver(transferSchema) });

  const submit = useApiMutation(
    (v: z.input<typeof transferSchema>) => {
      const fd = new FormData();
      fd.append('manualReference', v.manualReference);
      if (v.bankName) fd.append('bankName', v.bankName);
      if (proof) fd.append('proof', proof);
      return api.postForm(`/payments/${payment.id}/bank-transfer`, fd);
    },
    { success: 'Transfer recorded. Finance will confirm it shortly.', invalidate: REFRESH, onSuccess: onDone },
  );

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((v) => {
        if (proof && !PROOF_TYPES.includes(proof.type)) return setProofError('Use a PDF, JPG or PNG file');
        if (proof && proof.size > 5 * 1024 * 1024) return setProofError('Files can be up to 5 MB');
        submit.mutate(v);
      })}
    >
      <p className="text-sm text-muted">Send {formatMinor(payment.amount, payment.currency)} using the bank details from your adviser, then record the transfer here.</p>
      <Field label="Transfer reference" error={form.formState.errors.manualReference?.message}>{(f) => <Input {...f} {...form.register('manualReference')} />}</Field>
      <Field label="Bank name" hint="Optional.">{(f) => <Input {...f} {...form.register('bankName')} />}</Field>
      <Field label="Proof of transfer" hint="Optional. PDF, JPG or PNG up to 5 MB." error={proofError ?? undefined}>
        {(f) => (
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" {...f}
            onChange={(e) => { setProof(e.target.files?.[0] ?? null); setProofError(null); }}
            className="block w-full text-sm file:mr-3 file:rounded-field file:border-0 file:bg-water file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-water-2" />
        )}
      </Field>
      {submit.isError && <p role="alert" className="text-sm text-bad">{errorMessage(submit.error)}</p>}
      <Button type="submit" size="lg" className="w-full" loading={submit.isPending}>Record transfer</Button>
    </form>
  );
}
