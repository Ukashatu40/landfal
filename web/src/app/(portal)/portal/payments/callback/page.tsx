'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef } from 'react';
import { LinkButton } from '@/components/ui/button';
import { Spinner } from '@/components/ui/feedback';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import type { Payment } from '@/lib/api/types';

export default function PaymentCallback() {
  return (
    <Suspense>
      <Callback />
    </Suspense>
  );
}

/** Paystack returns the customer here with ?reference=…; we confirm the result with the API. */
function Callback() {
  const params = useSearchParams();
  const reference = params.get('reference') ?? params.get('trxref');
  const client = useQueryClient();
  const fired = useRef(false);
  const verify = useMutation({
    mutationFn: () => api.post<Payment>('/payments/verify', { reference }),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['payments'] }), client.invalidateQueries({ queryKey: ['dashboard'] })]),
  });

  useEffect(() => {
    if (reference && !fired.current) {
      fired.current = true;
      verify.mutate();
    }
  }, [reference, verify]);

  const status = verify.data?.data.status;

  if (!reference) return <Outcome ok={false} title="No payment to check">Open this page from the payment link you were sent back from.</Outcome>;
  if (verify.isError) return <Outcome ok={false} title="We could not confirm your payment">{errorMessage(verify.error)} If money left your account, it will update here shortly.</Outcome>;
  if (status === 'paid') return <Outcome ok title="Payment received">Thank you. Your receipt is ready.</Outcome>;
  if (verify.isSuccess) return <Outcome ok={false} title={status === 'pending' ? 'Payment still processing' : 'Payment did not go through'}>{status === 'pending' ? 'This can take a minute. Refresh your payments page shortly.' : 'You were not charged. You can try again from your payments page.'}</Outcome>;
  return <div className="flex items-center gap-3 py-16" role="status"><Spinner /> <p>Confirming your payment…</p></div>;
}

function Outcome({ ok, title, children }: { ok: boolean; title: string; children: React.ReactNode }) {
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <div className="max-w-lg py-10">
      <Icon className={ok ? 'size-10 text-ok' : 'size-10 text-warn'} aria-hidden />
      <h1 className="mt-4 text-3xl font-bold">{title}</h1>
      <p className="mt-2 text-muted">{children}</p>
      <div className="mt-6"><LinkButton href="/portal/payments">Back to payments</LinkButton></div>
    </div>
  );
}
