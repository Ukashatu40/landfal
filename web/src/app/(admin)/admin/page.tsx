'use client';

import Link from 'next/link';
import { ErrorState, Skeleton } from '@/components/ui/feedback';
import { PageHeader, Panel, Stat } from '@/components/ui/page';
import { RowList } from '@/components/site/rows';
import { useSession } from '@/hooks/use-session';
import { useApiQuery } from '@/lib/api/hooks';
import { formatMinor, formatRelative, titleCase } from '@/lib/format';

interface AdminDashboard {
  users: { total: number; active: number; newThisMonth: number };
  applications: Record<string, number>;
  payments: Record<string, number>;
  documents: { total: number; pendingReview: number; approved: number; rejected: number };
  recommendations: Record<string, number>;
  recentActivity: { type: string; description: string; createdAt: string }[];
}

export default function AdminOverview() {
  const { user } = useSession();
  const q = useApiQuery<AdminDashboard>(['admin-dashboard'], '/dashboard/admin');
  const d = q.data?.data;

  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;

  return (
    <>
      <PageHeader title={`Hello, ${user?.firstName ?? ''}`} description="What needs attention, and how the platform is doing." />

      {q.isLoading || !d ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          <h2 className="mb-3 text-xl font-semibold">Needs attention</h2>
          <Panel className="mb-8 grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <Link href="/admin/documents" className="hover:bg-water/40"><Stat label="Documents to review" value={d.documents.pendingReview} live={d.documents.pendingReview > 0} /></Link>
            <Link href="/admin/applications?status=submitted" className="hover:bg-water/40"><Stat label="New applications" value={d.applications.submitted} live={d.applications.submitted > 0} /></Link>
            <Link href="/admin/payments?status=pending" className="hover:bg-water/40"><Stat label="Payments pending" value={d.payments.pending} live={d.payments.pending > 0} /></Link>
          </Panel>

          <h2 className="mb-3 text-xl font-semibold">Platform</h2>
          <Panel className="mb-8 grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            <Stat label="Students and staff" value={d.users.total} hint={`${d.users.newThisMonth} new this month`} />
            <Stat label="Applications" value={d.applications.total} hint={`${d.applications.accepted} accepted`} />
            <Stat label="Under review" value={d.applications.underReview + d.applications.shortlisted + d.applications.interviewScheduled} />
            <Stat label="Revenue (NGN)" value={formatMinor(d.payments.totalRevenueNgn, 'NGN')} hint={`${d.payments.paid} paid`} />
          </Panel>

          <h2 className="mb-3 text-xl font-semibold">Recent activity</h2>
          {d.recentActivity.length === 0 ? (
            <p className="text-muted">Nothing yet. Activity appears as students apply and pay.</p>
          ) : (
            <RowList>
              {d.recentActivity.map((a, i) => (
                <li key={i} className="flex items-center justify-between gap-4 px-5 py-3">
                  <p className="min-w-0 truncate"><span className="text-muted">{titleCase(a.type)} · </span>{a.description.replace(/_/g, ' ')}</p>
                  <span className="shrink-0 text-sm text-muted">{formatRelative(a.createdAt)}</span>
                </li>
              ))}
            </RowList>
          )}
        </>
      )}
    </>
  );
}
