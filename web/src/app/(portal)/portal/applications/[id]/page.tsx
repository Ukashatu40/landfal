'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { z } from 'zod';
import { RouteSteps, type RouteStep } from '@/components/app/route-steps';
import { StatusBadge } from '@/components/ui/badge';
import { Button, LinkButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { ErrorState, Notice, Skeleton } from '@/components/ui/feedback';
import { Field, Input, Textarea } from '@/components/ui/field';
import { DefinitionList, PageHeader, Panel } from '@/components/ui/page';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { Application, DocumentRecord, Payment } from '@/lib/api/types';
import { clean, optionalNumber } from '@/lib/forms';
import { formatDate, formatMinor, titleCase } from '@/lib/format';
import { documentLabel, paymentTypeLabel } from '@/lib/labels';
import { useSession } from '@/hooks/use-session';

const schema = z.object({
  personalStatement: z.string().max(10000).optional(),
  currentGpa: z.preprocess(optionalNumber, z.number().min(0, 'GPA is between 0 and 4').max(4, 'GPA is between 0 and 4').optional()),
  intendedMajor: z.string().max(200).optional(),
  documentIds: z.array(z.number()),
  references: z.array(
    z.object({
      name: z.string().trim().min(1, 'Enter a name'),
      email: z.string().trim().email('Enter a valid email'),
      institution: z.string().trim().min(1, 'Enter an institution'),
      relationship: z.string().trim().min(1, 'Enter how they know you'),
    }),
  ).max(3, 'Add up to 3 referees'),
});
type Values = z.input<typeof schema>;

const ORDER = ['submitted', 'under_review', 'shortlisted', 'interview_scheduled'] as const;

function routeFor(a: Application): RouteStep[] {
  const idx = (s: string) => (s === 'draft' ? -1 : ORDER.indexOf(s as (typeof ORDER)[number]));
  const terminal = ['accepted', 'rejected', 'withdrawn'].includes(a.status);
  const at = terminal ? ORDER.length : idx(a.status);
  const done = (i: number) => terminal || at > i;
  return [
    { title: 'Draft', description: 'Fill in your details and attach documents.', done: a.status !== 'draft' },
    { title: 'Submitted', description: a.submittedAt ? `Sent ${formatDate(a.submittedAt)}` : 'Waiting for you to submit.', done: done(0) },
    { title: 'Under review', description: 'Staff are checking your application and documents.', done: done(1) },
    { title: 'Shortlisted', description: 'You are in the final group.', done: done(2) },
    { title: 'Interview', description: 'An interview may be scheduled.', done: done(3) },
    {
      title: a.status === 'rejected' ? 'Decision: not successful' : a.status === 'withdrawn' ? 'Withdrawn' : 'Decision',
      description: a.decisionAt ? `Decided ${formatDate(a.decisionAt)}` : a.status === 'withdrawn' ? 'You withdrew this application.' : 'The final outcome will appear here.',
      done: terminal,
    },
  ];
}

export default function ApplicationDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  const app = useApiQuery<Application>(['application', id], `/applications/my/${id}`, undefined, { staleTime: 0 });
  const docs = useApiQuery<DocumentRecord[]>(['documents'], '/documents/my', { limit: 100 });
  const pays = useApiQuery<Payment[]>(['payments'], '/payments/my', { applicationId: id, limit: 20 });
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const a = app.data?.data;
  const editable = a?.status === 'draft';

  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { documentIds: [], references: [] } });
  const refs = useFieldArray({ control: form.control, name: 'references' });
  const selected = useWatch({ control: form.control, name: 'documentIds' }) ?? [];
  useEffect(() => {
    if (a) {
      form.reset({
        personalStatement: a.personalStatement ?? '',
        currentGpa: a.currentGpa != null ? Number(a.currentGpa) : undefined,
        intendedMajor: a.intendedMajor ?? '',
        documentIds: (a.documents ?? []).map((d) => Number(d.documentId)),
        references: a.references ?? [],
      });
    }
  }, [a, form]);

  const refresh = [['application', id], ['applications'], ['dashboard']];
  const save = useApiMutation(
    (v: Values) => {
      const parsed = schema.parse(v);
      return api.patch(`/applications/my/${id}`, { ...clean({ personalStatement: parsed.personalStatement, currentGpa: parsed.currentGpa, intendedMajor: parsed.intendedMajor }), documentIds: parsed.documentIds, references: parsed.references });
    },
    { success: 'Draft saved', invalidate: refresh },
  );
  const submit = useApiMutation(() => api.post(`/applications/my/${id}/submit`, {}), { success: 'Application submitted', invalidate: refresh });
  const withdraw = useApiMutation(() => api.post(`/applications/my/${id}/withdraw`, {}), {
    success: 'Application withdrawn',
    invalidate: refresh,
    onSuccess: () => setWithdrawOpen(false),
  });

  if (app.isError) return <ErrorState error={app.error} onRetry={() => app.refetch()} />;
  if (!a) return <Skeleton className="h-96" />;

  const canWithdraw = ['draft', 'submitted', 'under_review'].includes(a.status);
  const title = a.program?.courseName ?? `Application #${a.id}`;
  const dirty = form.formState.isDirty;

  return (
    <>
      <p className="mb-2 text-sm text-muted"><Link href="/portal/applications" className="underline underline-offset-2">Applications</Link></p>
      <PageHeader
        title={title}
        description={[a.program?.school?.name, a.scholarship?.title].filter(Boolean).join(' · ') || 'Direct application'}
        actions={<StatusBadge status={a.status} />}
      />

      <div className="grid gap-8 lg:grid-cols-[1fr_16rem]">
        <div className="min-w-0 space-y-6">
          {a.status === 'rejected' && a.rejectionReason && <Notice tone="warn" title="This application was not successful">{a.rejectionReason}</Notice>}
          {a.status === 'accepted' && <Notice tone="ok" title="Congratulations, you were accepted">Check your notifications for next steps from the school.</Notice>}

          <Panel className="p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Completion</span>
              <span className="tnum text-muted">{a.completionPercentage}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-water" role="progressbar" aria-valuenow={a.completionPercentage} aria-valuemin={0} aria-valuemax={100} aria-label="Application completion">
              <div className="h-full rounded-full bg-abyss transition-[width]" style={{ width: `${a.completionPercentage}%` }} />
            </div>
            {editable && <p className="mt-2 text-sm text-muted">Needs a personal statement, GPA, intended major, at least one document and one referee.</p>}
          </Panel>

          {editable ? (
            <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="space-y-6">
              <Panel className="space-y-4 p-6">
                <h2 className="text-lg font-semibold">About you</h2>
                <Field label="Personal statement" hint="Why this program, and why you." error={form.formState.errors.personalStatement?.message}>
                  {(f) => <Textarea rows={9} {...f} {...form.register('personalStatement')} />}
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Current GPA (out of 4.0)" error={form.formState.errors.currentGpa?.message}>{(f) => <Input type="number" step="0.01" {...f} {...form.register('currentGpa', { valueAsNumber: true })} />}</Field>
                  <Field label="Intended major" error={form.formState.errors.intendedMajor?.message}>{(f) => <Input {...f} {...form.register('intendedMajor')} />}</Field>
                </div>
              </Panel>

              <Panel className="p-6">
                <h2 className="text-lg font-semibold">Documents</h2>
                {docs.data && docs.data.data.length > 0 ? (
                  <ul className="mt-3 divide-y divide-line/70 rounded-panel border border-line">
                    {docs.data.data.map((d) => {
                      const on = selected.includes(Number(d.id));
                      return (
                        <li key={d.id}>
                          <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-water/40">
                            <input type="checkbox" checked={on} className="size-4 accent-abyss"
                              onChange={() => form.setValue('documentIds', on ? selected.filter((x) => x !== Number(d.id)) : [...selected, Number(d.id)], { shouldDirty: true })} />
                            <span className="min-w-0 flex-1">
                              <span className="block font-medium">{documentLabel(d.documentType, d.customLabel)}</span>
                              <span className="block truncate text-sm text-muted">{d.originalName}</span>
                            </span>
                            <StatusBadge status={d.status} />
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted">You have not uploaded any documents. <Link href="/portal/documents" className="font-medium text-shoal-dark underline underline-offset-2">Upload documents</Link> and come back.</p>
                )}
              </Panel>

              <Panel className="p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Referees</h2>
                  {refs.fields.length < 3 && (
                    <Button type="button" variant="secondary" size="sm" onClick={() => refs.append({ name: '', email: '', institution: '', relationship: '' })}><Plus className="size-4" /> Add referee</Button>
                  )}
                </div>
                {refs.fields.length === 0 && <p className="mt-2 text-sm text-muted">Add at least one person who can vouch for your work.</p>}
                <div className="mt-3 space-y-5">
                  {refs.fields.map((r, i) => {
                    const e = form.formState.errors.references?.[i];
                    return (
                      <fieldset key={r.id} className="grid gap-3 rounded-panel border border-line p-4 sm:grid-cols-2">
                        <legend className="px-1 text-sm font-medium">Referee {i + 1}</legend>
                        <Field label="Name" error={e?.name?.message}>{(f) => <Input {...f} {...form.register(`references.${i}.name`)} />}</Field>
                        <Field label="Email" error={e?.email?.message}>{(f) => <Input type="email" {...f} {...form.register(`references.${i}.email`)} />}</Field>
                        <Field label="Institution" error={e?.institution?.message}>{(f) => <Input {...f} {...form.register(`references.${i}.institution`)} />}</Field>
                        <Field label="Relationship" error={e?.relationship?.message}>{(f) => <Input placeholder="e.g. Academic supervisor" {...f} {...form.register(`references.${i}.relationship`)} />}</Field>
                        <div className="sm:col-span-2"><Button type="button" variant="ghost" size="sm" onClick={() => refs.remove(i)}><Trash2 className="size-4" /> Remove</Button></div>
                      </fieldset>
                    );
                  })}
                </div>
              </Panel>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button type="button" variant="ghost" onClick={() => setWithdrawOpen(true)}>Withdraw application</Button>
                <div className="flex gap-2">
                  <Button type="submit" variant="secondary" loading={save.isPending} disabled={!dirty}>Save draft</Button>
                  <Button type="button" loading={submit.isPending} disabled={dirty || !a.isComplete || !user?.emailVerifiedAt} onClick={() => submit.mutate()}
                    title={dirty ? 'Save your changes first' : !a.isComplete ? 'Complete every section first' : undefined}>
                    Submit application
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <Panel>
              <DefinitionList items={[
                { label: 'Intended major', value: a.intendedMajor },
                { label: 'GPA', value: a.currentGpa != null ? String(a.currentGpa) : null },
                { label: 'Personal statement', value: <span className="whitespace-pre-line">{a.personalStatement}</span> },
                { label: 'Documents', value: a.documents?.map((d) => `${documentLabel(d.type)} (${d.name})`).join(', ') },
                { label: 'Referees', value: a.references?.map((r) => `${r.name}, ${r.institution}`).join(' · ') },
                { label: 'Submitted', value: a.submittedAt ? formatDate(a.submittedAt) : null },
              ]} />
              {canWithdraw && (
                <div className="border-t border-line px-5 py-3"><Button variant="ghost" size="sm" onClick={() => setWithdrawOpen(true)}>Withdraw application</Button></div>
              )}
            </Panel>
          )}

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Payments for this application</h2>
              <LinkButton href={`/portal/payments?pay=1&applicationId=${a.id}`} variant="secondary" size="sm">Make a payment</LinkButton>
            </div>
            {pays.data && pays.data.data.length > 0 ? (
              <ul className="divide-y divide-line/70 rounded-panel border border-line bg-white">
                {pays.data.data.map((p) => (
                  <li key={p.id}>
                    <Link href={`/portal/payments/${p.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-water/40">
                      <span>{paymentTypeLabel(p.paymentType)} <span className="text-sm text-muted">· {formatDate(p.createdAt)}</span></span>
                      <span className="flex items-center gap-3"><span className="tnum">{formatMinor(p.amount, p.currency)}</span><StatusBadge status={p.status} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No payments yet.</p>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          <Panel className="p-5">
            <h2 className="mb-4 font-semibold">Progress</h2>
            <RouteSteps steps={routeFor(a)} />
            <p className="mt-4 text-xs text-muted">Status: {titleCase(a.status)}</p>
          </Panel>
        </aside>
      </div>

      <ConfirmDialog open={withdrawOpen} onClose={() => setWithdrawOpen(false)} onConfirm={() => withdraw.mutate()} loading={withdraw.isPending}
        danger confirmLabel="Withdraw" title="Withdraw this application?" description="This cannot be undone. You can start a new application afterwards." />
    </>
  );
}
