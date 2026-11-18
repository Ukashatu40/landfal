'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { StatusBadge } from '@/components/ui/badge';
import { DataTable, Pagination, type Column } from '@/components/ui/data-table';
import { ErrorState } from '@/components/ui/feedback';
import { Select } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page';
import { useApiQuery } from '@/lib/api/hooks';
import type { Application } from '@/lib/api/types';
import { formatDate, titleCase } from '@/lib/format';

const STATUSES = ['submitted', 'under_review', 'shortlisted', 'interview_scheduled', 'accepted', 'rejected', 'withdrawn', 'draft'];

export default function AdminApplications() {
  return (
    <Suspense>
      <List />
    </Suspense>
  );
}

function List() {
  const initial = useSearchParams().get('status') ?? '';
  const [status, setStatus] = useState(initial);
  const [page, setPage] = useState(1);
  const q = useApiQuery<Application[]>(['admin-applications'], '/applications/admin', { status, page, limit: 15 });

  const columns: Column<Application>[] = [
    { key: 'student', header: 'Student', cell: (a) => <span className="font-medium">{a.user ? `${a.user.firstName} ${a.user.lastName}` : `User #${a.userId}`}</span> },
    { key: 'program', header: 'Program', cell: (a) => <span>{a.program?.courseName ?? `#${a.programId}`}</span> },
    { key: 'scholarship', header: 'Scholarship', cell: (a) => a.scholarship?.title ?? <span className="text-muted">None</span> },
    { key: 'complete', header: 'Complete', cell: (a) => <span className="tnum">{a.completionPercentage}%</span> },
    { key: 'status', header: 'Status', cell: (a) => <StatusBadge status={a.status} /> },
    { key: 'date', header: 'Updated', cell: (a) => <span className="tnum text-muted">{formatDate(a.updatedAt)}</span> },
  ];

  return (
    <>
      <PageHeader title="Applications" description="Everything students have submitted. Open one to review and decide." />
      <div className="mb-4 max-w-56">
        <label htmlFor="status" className="sr-only">Status</label>
        <Select id="status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </Select>
      </div>
      {q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <DataTable columns={columns} rows={q.data?.data} loading={q.isLoading} rowKey={(a) => a.id} label="Applications" rowHref={(a) => `/admin/applications/${a.id}`}
            empty={{ title: 'No applications match', description: 'Try another status.' }} />
          <Pagination meta={q.data?.meta} onPage={setPage} />
        </>
      )}
      <Link href="/admin" className="sr-only">Back to overview</Link>
    </>
  );
}
