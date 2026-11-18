'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ApplicationLine } from '@/components/app/application-line';
import { RouteSteps } from '@/components/app/route-steps';
import { LinkButton } from '@/components/ui/button';
import { EmptyState, ErrorState, Notice, Skeleton } from '@/components/ui/feedback';
import { Panel, Stat } from '@/components/ui/page';
import { RowList } from '@/components/site/rows';
import { useSession } from '@/hooks/use-session';
import { useApiQuery } from '@/lib/api/hooks';
import type { Application, StudentDashboard } from '@/lib/api/types';
import { formatMinor, formatRelative } from '@/lib/format';

export default function PortalOverview() {
  return (
    <Suspense>
      <Overview />
    </Suspense>
  );
}

function Overview() {
  const { user } = useSession();
  const welcome = useSearchParams().get('welcome');
  const dash = useApiQuery<StudentDashboard>(['dashboard'], '/dashboard/student');
  const apps = useApiQuery<Application[]>(['applications'], '/applications/my', { limit: 4 });

  if (dash.isError) return <ErrorState error={dash.error} onRetry={() => dash.refetch()} />;
  const d = dash.data?.data;

  const steps = d && user
    ? [
        { title: 'Verify your email', description: 'Unlocks applications and payments.', done: !!user.emailVerifiedAt },
        { title: 'Complete your profile', description: 'Education history and contact details reviewers need.', done: d.profile.isProfileComplete, href: '/portal/profile', cta: 'Complete profile' },
        { title: 'Upload your documents', description: 'Passport, transcripts and your CV, uploaded once and reused.', done: d.documents.total > 0, href: '/portal/documents', cta: 'Upload documents' },
        { title: 'Start your first application', description: 'Pick a program, add a scholarship if one fits, and submit.', done: d.applications.total > 0, href: '/portal/applications/new', cta: 'Start an application' },
      ]
    : [];
  const allDone = steps.length > 0 && steps.every((s) => s.done);
  const paid = d?.payments as { totalAmountPaid?: number } | undefined;

  return (
    <>
      <header className="mb-8">
        <h1 className="text-3xl font-bold md:text-4xl">
          {welcome ? `Welcome, ${user?.firstName}` : `Hello, ${user?.firstName ?? ''}`}
        </h1>
        <p className="mt-1.5 text-muted">
          {welcome ? 'Your account is ready. Here is the quickest way to your first application.' : 'Here is where everything stands.'}
        </p>
      </header>

      {!dash.isLoading && !allDone && (
        <Panel className="mb-8 p-6">
          <h2 className="mb-5 text-xl font-semibold">Your route to a first application</h2>
          <RouteSteps steps={steps} />
        </Panel>
      )}

      <Panel className="mb-8 grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        {dash.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <div key={i} className="px-5 py-4"><Skeleton className="h-14" /></div>)
        ) : (
          <>
            <Stat label="Applications" value={d!.applications.total} hint={`${d!.applications.underReview} in review`} />
            <Stat label="Documents approved" value={`${d!.documents.approved}/${d!.documents.total}`} hint={`${d!.documents.pending} waiting for review`} />
            <Stat label="Paid so far" value={paid?.totalAmountPaid ? formatMinor(paid.totalAmountPaid, 'NGN') : '—'} />
            <Stat label="Unread notifications" value={d!.unreadNotifications} live={d!.unreadNotifications > 0} />
          </>
        )}
      </Panel>

      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Recent applications</h2>
          <Link href="/portal/applications" className="text-sm font-medium text-shoal-dark underline underline-offset-2">View all</Link>
        </div>
        {apps.isLoading ? (
          <Skeleton className="h-32" />
        ) : apps.data && apps.data.data.length > 0 ? (
          <RowList>
            {apps.data.data.map((a) => (
              <ApplicationLine key={a.id} application={a} href={`/portal/applications/${a.id}`} />
            ))}
          </RowList>
        ) : (
          <EmptyState title="No applications yet" action={<LinkButton href="/portal/applications/new">Start an application</LinkButton>}>
            Browse programs and apply when you are ready.
          </EmptyState>
        )}
      </section>

      {d && d.recentNotifications.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-semibold">Latest updates</h2>
            <Link href="/portal/notifications" className="text-sm font-medium text-shoal-dark underline underline-offset-2">All notifications</Link>
          </div>
          <RowList>
            {d.recentNotifications.map((n) => (
              <li key={n.id} className="flex items-start gap-3 px-5 py-3.5">
                <span className={`mt-2 size-2 shrink-0 rounded-full ${n.isRead ? 'bg-line' : 'bg-magenta'}`} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{n.title}</p>
                  <p className="text-sm text-muted">{n.body}</p>
                </div>
                <span className="shrink-0 text-xs text-muted">{formatRelative(n.createdAt)}</span>
              </li>
            ))}
          </RowList>
        </section>
      )}
      {allDone && !welcome && <div className="mt-8"><Notice tone="ok" title="You are all set up">Profile, documents and your first application are in place.</Notice></div>}
    </>
  );
}
