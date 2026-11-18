'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, LinkButton } from '@/components/ui/button';
import { EmptyState, ErrorState, Notice, Skeleton } from '@/components/ui/feedback';
import { Input } from '@/components/ui/field';
import { PageHeader, Panel } from '@/components/ui/page';
import { useDebounce } from '@/hooks/use-debounce';
import { useSession } from '@/hooks/use-session';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { Application, Program, Scholarship, StudentDashboard } from '@/lib/api/types';
import { formatDate, formatMajor } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function NewApplicationPage() {
  return (
    <Suspense>
      <Wizard />
    </Suspense>
  );
}

function Wizard() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useSession();
  const [programId, setProgramId] = useState<string | null>(params.get('programId'));
  const [scholarshipId, setScholarshipId] = useState<string | null>(params.get('scholarshipId'));
  const [search, setSearch] = useState('');
  const q = useDebounce(search);

  // Deep links: show the chosen program/scholarship even when it is not in the current search page.
  const chosenProgram = useApiQuery<Program>(['program'], programId ? `/programs/${programId}` : null);
  const chosenScholarship = useApiQuery<Scholarship[]>(['scholarships-open'], '/scholarships', { status: 'open', limit: 50 });
  const results = useApiQuery<Program[]>(['programs-search'], programId ? null : '/programs', { search: q, limit: 6 });

  const scholarships = chosenScholarship.data?.data ?? [];
  const fits = (s: Scholarship) => !s.programs?.length || s.programs.some((p) => String(p.id) === programId);
  // Eligible ones first; a pick that no longer fits the chosen program is dropped, not silently kept.
  const ordered = [...scholarships].sort((a, b) => Number(fits(b)) - Number(fits(a)));
  const picked = scholarships.find((s) => String(s.id) === scholarshipId && fits(s));
  const unverified = !!user && !user.emailVerifiedAt;
  // The API refuses drafts until the profile is complete; say so before the student tries.
  const dash = useApiQuery<StudentDashboard>(['dashboard'], '/dashboard/student');
  const profileIncomplete = dash.data ? !dash.data.data.profile.isProfileComplete : false;

  const create = useApiMutation(
    () => api.post<Application>('/applications', { programId: Number(programId), ...(picked ? { scholarshipId: Number(picked.id) } : {}) }),
    { success: 'Draft created', invalidate: [['applications'], ['dashboard']], onSuccess: (res) => router.replace(`/portal/applications/${res.data.id}`) },
  );

  return (
    <>
      <PageHeader title="New application" description="Choose the program you want to apply to. Add a scholarship if one fits; you can apply without one." />

      {profileIncomplete && !unverified && (
        <div className="mb-6">
          <Notice tone="warn" title="Finish your profile first" action={<LinkButton href="/portal/profile" variant="secondary" size="sm">Complete profile</LinkButton>}>
            Reviewers need your education history and contact details. You can still look around here.
          </Notice>
        </div>
      )}

      <Panel className="mb-6 p-4 sm:p-6">
        <h2 className="text-lg font-semibold">1. Program</h2>
        {programId ? (
          chosenProgram.isLoading ? (
            <div role="status" className="mt-3"><span className="sr-only">Loading program…</span><Skeleton className="h-[4.5rem]" /></div>
          ) : chosenProgram.isError || !chosenProgram.data ? (
            <div className="mt-3"><ErrorState error={chosenProgram.error ?? new Error('This program is not available.')} onRetry={() => setProgramId(null)} retryLabel="Choose another program" /></div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-field bg-water/60 px-4 py-3">
              <div className="min-w-0">
                <p className="break-words font-display text-lg font-semibold">{chosenProgram.data.data.courseName}</p>
                <p className="text-sm text-muted">{chosenProgram.data.data.school?.name} · {chosenProgram.data.data.school?.country?.name}</p>
              </div>
              <Button variant="secondary" size="sm" aria-label="Change program" onClick={() => setProgramId(null)}>Change</Button>
            </div>
          )
        ) : (
          <div className="mt-3">
            <div role="search" className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input type="search" className="pl-9" placeholder="Search programs by name" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search programs" autoComplete="off" />
            </div>
            <div className="mt-3" aria-live="polite">
              {results.isError ? (
                <ErrorState error={results.error} onRetry={() => results.refetch()} />
              ) : results.isLoading ? (
                <div role="status"><span className="sr-only">Searching…</span><Skeleton className="h-28" /></div>
              ) : results.data && results.data.data.length === 0 ? (
                <EmptyState title={q ? `No programs match “${q}”` : 'No programs yet'}>{q ? 'Check the spelling or try a broader word, like the subject.' : 'Programs appear here once schools publish them.'}</EmptyState>
              ) : (
                <ul className="divide-y divide-line/70 rounded-panel border border-line" aria-label="Programs">
                  {results.data?.data.map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => setProgramId(String(p.id))} className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-water/40">
                        <span className="min-w-0">
                          <span className="block break-words font-medium">{p.courseName}</span>
                          <span className="block text-sm text-muted">{p.school?.name} · {p.school?.country?.name}</span>
                        </span>
                        <span className="tnum shrink-0 text-sm">{p.tuitionFee != null ? formatMajor(p.tuitionFee, p.currency) : ''}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Panel>

      <Panel className="mb-6 p-4 sm:p-6">
        <h2 className="text-lg font-semibold">2. Scholarship <span className="font-normal text-muted">(optional)</span></h2>
        {!programId ? (
          <p className="mt-2 text-sm text-muted">Choose a program first. Scholarships that fit it will show up here.</p>
        ) : chosenScholarship.isError ? (
          <div className="mt-3"><ErrorState error={chosenScholarship.error} onRetry={() => chosenScholarship.refetch()} /></div>
        ) : chosenScholarship.isLoading ? (
          <div role="status" className="mt-3"><span className="sr-only">Loading scholarships…</span><Skeleton className="h-28" /></div>
        ) : (
          <fieldset className="mt-3">
            <legend className="sr-only">Scholarship</legend>
            <ul className="divide-y divide-line/70 rounded-panel border border-line">
              <li>
                <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-water/40">
                  <input type="radio" name="scholarship" checked={!picked} onChange={() => setScholarshipId(null)} className="size-4 accent-abyss" />
                  <span className="font-medium">No scholarship</span>
                </label>
              </li>
              {ordered.map((s) => {
                const ok = fits(s);
                return (
                  <li key={s.id}>
                    <label className={cn('flex items-center gap-3 px-4 py-3', ok ? 'cursor-pointer hover:bg-water/40' : 'cursor-not-allowed bg-mist')}>
                      <input type="radio" name="scholarship" disabled={!ok} checked={picked?.id === s.id} onChange={() => setScholarshipId(String(s.id))} className="size-4 shrink-0 accent-abyss" />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block break-words font-medium', !ok && 'text-muted')}>{s.title}</span>
                        <span className="block text-sm text-muted">{s.deadline ? `Closes ${formatDate(s.deadline)}` : 'Rolling deadline'}{!ok && ' · not offered for this program'}</span>
                      </span>
                      <Badge tone={s.fundingType === 'full' ? 'ok' : 'neutral'}>{s.fundingType === 'full' ? 'Full' : 'Partial'}</Badge>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}
      </Panel>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted" aria-live="polite">
          {!programId ? 'Pick a program to continue.' : unverified ? 'Verify your email (see the banner above) to create the draft.' : profileIncomplete ? 'Complete your profile to create the draft.' : picked ? `Applying with ${picked.title}.` : 'Applying without a scholarship.'}
        </p>
        <Button size="lg" className="w-full sm:w-auto" disabled={!programId || unverified || profileIncomplete || !chosenProgram.data} loading={create.isPending} onClick={() => create.mutate()}>Create draft</Button>
      </div>
    </>
  );
}
