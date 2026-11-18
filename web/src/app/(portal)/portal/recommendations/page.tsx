'use client';

import { useState } from 'react';
import { StatusBadge } from '@/components/ui/badge';
import { Pagination } from '@/components/ui/data-table';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { RowList } from '@/components/site/rows';
import { useApiQuery } from '@/lib/api/hooks';
import { formatDate, titleCase } from '@/lib/format';
import type { User } from '@/lib/api/types';

interface Recommendation {
  id: number | string;
  recommendationType: string;
  status: string;
  note: string;
  createdAt: string;
  recommender?: Pick<User, 'id' | 'firstName' | 'lastName'>;
}

export default function RecommendationsPage() {
  const [page, setPage] = useState(1);
  const list = useApiQuery<Recommendation[]>(['recommendations'], '/recommendations/my', { page, limit: 10 });

  return (
    <>
      <PageHeader title="Recommendations" description="Advice from our team about programs and next steps for you." />
      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : list.isLoading ? (
        <Skeleton className="h-40" />
      ) : list.data!.data.length === 0 ? (
        <EmptyState title="No recommendations yet">When an adviser has a suggestion for you, it will show up here.</EmptyState>
      ) : (
        <>
          <RowList>
            {list.data!.data.map((r) => (
              <li key={r.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-lg font-semibold">{titleCase(r.recommendationType)} recommendation</p>
                  <StatusBadge status={r.status} />
                </div>
                <p className="mt-0.5 text-sm text-muted">
                  {r.recommender ? `From ${r.recommender.firstName} ${r.recommender.lastName} · ` : ''}{formatDate(r.createdAt)}
                </p>
                <p className="mt-2 whitespace-pre-line">{r.note}</p>
              </li>
            ))}
          </RowList>
          <Pagination meta={list.data!.meta} onPage={setPage} />
        </>
      )}
    </>
  );
}
