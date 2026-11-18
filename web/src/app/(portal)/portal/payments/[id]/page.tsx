'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ErrorState, Skeleton } from '@/components/ui/feedback';
import { DefinitionList, PageHeader, Panel } from '@/components/ui/page';
import { api } from '@/lib/api/client';
import { useApiQuery } from '@/lib/api/hooks';
import type { Payment } from '@/lib/api/types';
import { formatDate, formatMinor, titleCase } from '@/lib/format';
import { paymentTypeLabel } from '@/lib/labels';

export default function PaymentDetail() {
  const { id } = useParams<{ id: string }>();
  const q = useApiQuery<Payment>(['payment', id], `/payments/my/${id}`, undefined, { staleTime: 0 });
  const p = q.data?.data;

  async function openProof() {
    try {
      const { data } = await api.get<{ url: string }>(`/payments/my/${id}/proof`);
      window.open(data.url, '_blank', 'noopener');
    } catch {
      toast.error('No proof of payment is available for this payment.');
    }
  }

  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!p) return <Skeleton className="h-72" />;

  const reference = p.paystackReference ?? p.stripePaymentIntentId ?? p.manualReference;
  return (
    <>
      <p className="mb-2 text-sm text-muted"><Link href="/portal/payments" className="underline underline-offset-2">Payments</Link></p>
      <PageHeader title={paymentTypeLabel(p.paymentType)} description={p.description ?? undefined} actions={<StatusBadge status={p.status} />} />
      <Panel className="max-w-2xl">
        <DefinitionList items={[
          { label: 'Amount', value: <span className="tnum font-medium">{formatMinor(p.amount, p.currency)}</span> },
          { label: 'Amount received', value: p.amountPaid != null ? <span className="tnum">{formatMinor(p.amountPaid, p.currency)}</span> : null },
          { label: 'Method', value: p.paymentMethod === 'manual' ? 'Bank transfer' : p.gateway !== 'none' ? titleCase(p.gateway) : 'Not chosen yet' },
          { label: 'Reference', value: reference },
          { label: 'Receipt number', value: p.receiptNumber },
          { label: 'Created', value: formatDate(p.createdAt) },
          { label: 'Paid', value: p.paidAt ? formatDate(p.paidAt) : null },
          { label: 'Application', value: p.applicationId ? <Link className="underline underline-offset-2" href={`/portal/applications/${p.applicationId}`}>Application #{p.applicationId}</Link> : null },
        ]} />
        {p.paymentMethod === 'manual' && (
          <div className="border-t border-line px-5 py-3"><Button variant="secondary" size="sm" onClick={openProof}>View proof of transfer</Button></div>
        )}
      </Panel>
    </>
  );
}
