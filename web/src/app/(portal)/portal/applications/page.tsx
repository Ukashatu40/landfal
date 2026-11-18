'use client';

import { useState } from 'react';
import { ApplicationLine } from '@/components/app/application-line';
import { LinkButton } from '@/components/ui/button';
import { Pagination } from '@/components/ui/data-table';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { Select } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page';
import { RowList } from '@/components/site/rows';
import { useApiQuery } from '@/lib/api/hooks';
import type { Application } from '@/lib/api/types';
import { titleCase } from '@/lib/format';

const STATUSES = ['draft', 'submitted', 'under_review', 'shortlisted', 'interview_scheduled', 'accepted', 'rejected', 'withdrawn'];

export default function ApplicationsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const apps = useApiQuery<Application[]>(['applications'], '/applications/my', { page, limit: 10, status });

  return (
    <>
      <PageHeader
        title="Applications"
        description="Every application you have started, and where each one stands."
        actions={<LinkButton href="/portal/applications/new">New application</LinkButton>}
      />
      <div className="mb-4 max-w-56">
        <label htmlFor="status" className="sr-only">Filter by status</label>
        <Select id="status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </Select>
      </div>

      {apps.isError ? (
        <ErrorState error={apps.error} onRetry={() => apps.refetch()} />
      ) : apps.isLoading ? (
        <Skeleton className="h-48" />
      ) : apps.data!.data.length === 0 ? (
        <EmptyState title={status ? 'No applications with that status' : 'No applications yet'} action={!status && <LinkButton href="/portal/applications/new">Start an application</LinkButton>}>
          {status ? 'Try another status.' : 'Choose a program, add a scholarship if one fits, and submit when you are ready.'}
        </EmptyState>
      ) : (
        <>
          <RowList>
            {apps.data!.data.map((a) => <ApplicationLine key={a.id} application={a} href={`/portal/applications/${a.id}`} />)}
          </RowList>
          <Pagination meta={apps.data!.meta} onPage={setPage} />
        </>
      )}
    </>
  );
}
