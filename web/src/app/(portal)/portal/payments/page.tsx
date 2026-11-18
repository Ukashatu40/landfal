'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { PayDialog } from '@/components/app/pay-dialog';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/data-table';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { RowList } from '@/components/site/rows';
import { useApiQuery } from '@/lib/api/hooks';
import type { Payment } from '@/lib/api/types';
import { formatDate, formatMinor } from '@/lib/format';
import { paymentTypeLabel } from '@/lib/labels';

export default function PaymentsPage() {
  return (
    <Suspense>
      <Payments />
    </Suspense>
  );
}

function Payments() {
  const [page, setPage] = useState(1);
  const [paying, setPaying] = useState<Payment | null>(null);
  const params = useSearchParams();
  const router = useRouter();
  const pays = useApiQuery<Payment[]>(['payments'], '/payments/my', { page, limit: 10 });
  const owing = pays.data?.data.filter((p) => ['pending', 'failed', 'abandoned'].includes(p.status) && p.paymentMethod !== 'manual') ?? [];

  return (
    <>
      <PageHeader title="Payments" description="Fees are set by our team. You will see each one here, and be notified when a new one is ready." />

      {pays.isError ? (
        <ErrorState error={pays.error} onRetry={() => pays.refetch()} />
      ) : pays.isLoading ? (
        <Skeleton className="h-48" />
      ) : pays.data!.data.length === 0 ? (
        <EmptyState title="Nothing to pay right now">When staff request a payment, such as an application fee, it will appear here.</EmptyState>
      ) : (
        <>
          {owing.length > 0 && params.get('pay') && !paying && (
            <p className="mb-3 text-sm text-muted">Choose <strong>Pay now</strong> on a fee below to continue.</p>
          )}
          <RowList>
            {pays.data!.data.map((p) => {
              const canPay = ['pending', 'failed', 'abandoned'].includes(p.status) && p.paymentMethod !== 'manual';
              return (
                <li key={p.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                  <Link href={`/portal/payments/${p.id}`} className="min-w-0">
                    <p className="font-display text-lg font-semibold">{paymentTypeLabel(p.paymentType)}</p>
                    <p className="truncate text-sm text-muted">{p.description ?? 'No description'} · {formatDate(p.createdAt)}</p>
                  </Link>
                  <div className="flex items-center gap-3">
                    <span className="tnum font-medium">{formatMinor(p.amount, p.currency)}</span>
                    <StatusBadge status={p.paymentMethod === 'manual' && p.status === 'pending' ? 'pending' : p.status} />
                    {canPay && <Button size="sm" onClick={() => setPaying(p)}>Pay now</Button>}
                    {p.paymentMethod === 'manual' && p.status === 'pending' && <span className="text-xs text-muted">Awaiting confirmation</span>}
                  </div>
                </li>
              );
            })}
          </RowList>
          <Pagination meta={pays.data!.meta} onPage={setPage} />
        </>
      )}

      <PayDialog payment={paying} onClose={() => { setPaying(null); if (params.get('pay')) router.replace('/portal/payments'); }} />
    </>
  );
}
