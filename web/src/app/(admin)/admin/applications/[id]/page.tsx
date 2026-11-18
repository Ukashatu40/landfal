'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ErrorState, Skeleton } from '@/components/ui/feedback';
import { Field, Select, Textarea } from '@/components/ui/field';
import { DefinitionList, PageHeader, Panel } from '@/components/ui/page';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { Application, ApplicationStatus } from '@/lib/api/types';
import { formatDate, titleCase } from '@/lib/format';
import { documentLabel } from '@/lib/labels';

/** Mirrors the API's review workflow; the API enforces it too. */
const NEXT: Record<ApplicationStatus, ApplicationStatus[]> = {
  draft: [],
  submitted: ['under_review', 'shortlisted', 'rejected'],
  under_review: ['shortlisted', 'interview_scheduled', 'accepted', 'rejected'],
  shortlisted: ['interview_scheduled', 'accepted', 'rejected'],
  interview_scheduled: ['accepted', 'rejected'],
  accepted: [],
  rejected: [],
  withdrawn: [],
};

export default function AdminApplicationDetail() {
  const { id } = useParams<{ id: string }>();
  const q = useApiQuery<Application>(['admin-application', id], `/applications/admin/${id}`, undefined, { staleTime: 0 });
  const a = q.data?.data;
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');

  const update = useApiMutation(
    () => api.patch(`/applications/admin/${id}/status`, { status, reviewerNotes: notes || undefined, rejectionReason: status === 'rejected' ? reason : undefined }),
    { success: 'Status updated and the student was notified', invalidate: [['admin-application', id], ['admin-applications'], ['admin-dashboard']], onSuccess: () => { setStatus(''); setNotes(''); setReason(''); } },
  );

  async function openDoc(documentId: number | string) {
    try {
      const { data } = await api.get<{ url: string }>(`/documents/admin/${documentId}/download`);
      window.open(data.url, '_blank', 'noopener');
    } catch {
      toast.error('That document is no longer available.');
    }
  }

  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!a) return <Skeleton className="h-96" />;

  const options = NEXT[a.status];
  const student = a.user ? `${a.user.firstName} ${a.user.lastName}` : `User #${a.userId}`;

  return (
    <>
      <p className="mb-2 text-sm text-muted"><Link href="/admin/applications" className="underline underline-offset-2">Applications</Link></p>
      <PageHeader title={student} description={`${a.program?.courseName ?? ''}${a.program?.school ? ` at ${a.program.school.name}` : ''}`} actions={<StatusBadge status={a.status} />} />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Panel>
            <DefinitionList items={[
              { label: 'Student', value: a.user ? `${a.user.firstName} ${a.user.lastName} · ${a.user.email}` : null },
              { label: 'Country', value: a.user?.country },
              { label: 'Scholarship', value: a.scholarship?.title ?? 'None (direct application)' },
              { label: 'Intended major', value: a.intendedMajor },
              { label: 'GPA', value: a.currentGpa != null ? String(a.currentGpa) : null },
              { label: 'Completion', value: `${a.completionPercentage}%` },
              { label: 'Submitted', value: a.submittedAt ? formatDate(a.submittedAt) : null },
              { label: 'Rejection reason', value: a.rejectionReason },
              { label: 'Reviewer notes', value: <span className="whitespace-pre-line">{a.reviewerNotes}</span> },
            ]} />
          </Panel>

          <Panel className="p-5">
            <h2 className="mb-2 font-semibold">Personal statement</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed">{a.personalStatement || <span className="text-muted">Not written yet.</span>}</p>
          </Panel>

          <Panel className="p-5">
            <h2 className="mb-3 font-semibold">Documents</h2>
            {a.documents?.length ? (
              <ul className="divide-y divide-line/70">
                {a.documents.map((d) => (
                  <li key={String(d.documentId)} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0"><span className="font-medium">{documentLabel(d.type)}</span> <span className="text-sm text-muted">· {d.name}</span></span>
                    <Button size="sm" variant="secondary" onClick={() => openDoc(d.documentId)}>Open</Button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No documents attached.</p>}
          </Panel>

          <Panel className="p-5">
            <h2 className="mb-3 font-semibold">Referees</h2>
            {a.references?.length ? (
              <ul className="space-y-2 text-sm">
                {a.references.map((r) => <li key={r.email}><span className="font-medium">{r.name}</span> · {r.relationship}, {r.institution} · <a className="underline" href={`mailto:${r.email}`}>{r.email}</a></li>)}
              </ul>
            ) : <p className="text-sm text-muted">No referees added.</p>}
          </Panel>
        </div>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          <Panel className="p-5">
            <h2 className="mb-3 font-semibold">Decision</h2>
            {options.length === 0 ? (
              <p className="text-sm text-muted">This application is {titleCase(a.status).toLowerCase()}, so its status can no longer change.</p>
            ) : (
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (status) update.mutate(); }}>
                <Field label="Move to">
                  {(f) => (
                    <Select {...f} value={status} onChange={(e) => setStatus(e.target.value)}>
                      <option value="">Choose a status</option>
                      {options.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                    </Select>
                  )}
                </Field>
                {status === 'rejected' && <Field label="Reason shown to the student">{(f) => <Textarea {...f} required value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>}
                <Field label="Internal notes" hint="Only staff can see these.">{(f) => <Textarea {...f} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
                <Button type="submit" className="w-full" disabled={!status || (status === 'rejected' && !reason)} loading={update.isPending}>Update status</Button>
              </form>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}
