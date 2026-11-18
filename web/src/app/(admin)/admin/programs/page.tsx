'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { SearchBox } from '@/components/app/filters';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, Pagination, type Column } from '@/components/ui/data-table';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/feedback';
import { Field, Input, Select } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page';
import { useLookups } from '@/hooks/use-lookups';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { Program, School } from '@/lib/api/types';
import { optionalNumber } from '@/lib/forms';
import { formatMajor } from '@/lib/format';

const CURRENCIES = ['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'NGN', 'JPY', 'CHF', 'CNY', 'KRW', 'SGD', 'ZAR', 'GHS', 'KES', 'SEK', 'NOK', 'DKK', 'MYR'];
const list = (s?: string) => (s ?? '').split(',').map((x) => x.trim()).filter(Boolean);

const schema = z.object({
  schoolId: z.string().min(1, 'Choose a school'),
  degreeTypeId: z.string().min(1, 'Choose a degree'),
  courseName: z.string().trim().min(1, 'Enter the program name').max(255),
  duration: z.string().max(100).optional(),
  intakePeriods: z.string().optional(),
  applicationDeadline: z.string().optional(),
  languageRequirements: z.string().max(255).optional(),
  tuitionFee: z.preprocess(optionalNumber, z.number().min(0).optional()),
  currency: z.string().optional(),
  paymentPlanOptions: z.string().optional(),
});
type Values = z.input<typeof schema>;

export default function AdminPrograms() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Program | 'new' | null>(null);
  const [removing, setRemoving] = useState<Program | null>(null);
  const q = useApiQuery<Program[]>(['admin-programs'], '/programs/admin', { search, page, limit: 15 });
  const onSearch = useCallback((v: string) => { setSearch(v); setPage(1); }, []);

  const toggle = useApiMutation((p: Program) => api.patch(`/programs/admin/${p.id}/${p.isActive ? 'deactivate' : 'activate'}`), { success: 'Updated', invalidate: [['admin-programs']] });
  const remove = useApiMutation((p: Program) => api.delete(`/programs/admin/${p.id}`), { success: 'Program deleted', invalidate: [['admin-programs']], onSuccess: () => setRemoving(null) });

  const columns: Column<Program>[] = [
    { key: 'name', header: 'Program', cell: (p) => <span className="font-medium">{p.courseName}<span className="block text-xs font-normal text-muted">{p.school?.name}</span></span> },
    { key: 'degree', header: 'Degree', cell: (p) => p.degreeType?.name },
    { key: 'fee', header: 'Tuition', cell: (p) => <span className="tnum">{p.tuitionFee != null ? formatMajor(p.tuitionFee, p.currency) : '—'}</span> },
    { key: 'status', header: 'Status', cell: (p) => <StatusBadge status={p.isActive ? 'active' : 'inactive'} /> },
    { key: 'actions', header: '', className: 'text-right', cell: (p) => (
      <span className="flex justify-end gap-2">
        <Button aria-label={`Edit ${p.courseName}`} size="sm" variant="secondary" onClick={() => setEditing(p)}>Edit</Button>
        <Button aria-label={`${p.isActive ? 'Hide' : 'Show'} ${p.courseName}`} size="sm" variant="ghost" loading={toggle.isPending && toggle.variables?.id === p.id} onClick={() => toggle.mutate(p)}>{p.isActive ? 'Hide' : 'Show'}</Button>
        <Button aria-label={`Delete ${p.courseName}`} size="sm" variant="ghost" onClick={() => setRemoving(p)}>Delete</Button>
      </span>
    ) },
  ];

  return (
    <>
      <PageHeader title="Programs" description="Degree programs students can apply to." actions={<Button onClick={() => setEditing('new')}><Plus className="size-4" /> Add program</Button>} />
      <div className="mb-4 max-w-md"><SearchBox onSearch={onSearch} placeholder="Search programs" label="Search programs" /></div>
      {q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <DataTable label="Programs" columns={columns} rows={q.data?.data} loading={q.isLoading} rowKey={(p) => p.id} empty={{ title: 'No programs yet', description: 'Add a school first, then its programs.' }} />
          <Pagination meta={q.data?.meta} onPage={setPage} />
        </>
      )}
      <ProgramDialog program={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} danger loading={remove.isPending} confirmLabel="Delete program"
        onConfirm={() => removing && remove.mutate(removing)} title={`Delete ${removing?.courseName ?? 'program'}?`} description="Programs that already have applications cannot be deleted. Hide them instead." />
    </>
  );
}

function ProgramDialog({ program, onClose }: { program: Program | 'new' | null; onClose: () => void }) {
  const { degrees } = useLookups();
  const schools = useApiQuery<School[]>(['school-options'], program ? '/schools/admin' : null, { limit: 100 });
  const existing = program && program !== 'new' ? program : null;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    values: program ? {
      schoolId: existing?.school ? String(existing.school.id) : '', degreeTypeId: existing?.degreeType ? String(existing.degreeType.id) : '',
      courseName: existing?.courseName ?? '', duration: existing?.duration ?? '', intakePeriods: existing?.intakePeriods?.join(', ') ?? '',
      applicationDeadline: existing?.applicationDeadline?.slice(0, 10) ?? '', languageRequirements: existing?.languageRequirements ?? '',
      tuitionFee: existing?.tuitionFee != null ? Number(existing.tuitionFee) : undefined, currency: existing?.currency ?? 'USD', paymentPlanOptions: existing?.paymentPlanOptions?.join(', ') ?? '',
    } : undefined,
  });
  const e = form.formState.errors;

  const save = useApiMutation(
    (v: Values) => {
      const p = schema.parse(v);
      const body = {
        degreeTypeId: Number(p.degreeTypeId), courseName: p.courseName,
        duration: p.duration || undefined, languageRequirements: p.languageRequirements || undefined,
        intakePeriods: list(p.intakePeriods), paymentPlanOptions: list(p.paymentPlanOptions),
        applicationDeadline: p.applicationDeadline ? new Date(p.applicationDeadline).toISOString() : undefined,
        tuitionFee: p.tuitionFee, currency: p.tuitionFee != null ? p.currency : undefined,
      };
      return existing ? api.patch(`/programs/admin/${existing.id}`, body) : api.post(`/programs/admin/schools/${p.schoolId}`, { ...body, isActive: true });
    },
    { success: 'Program saved', invalidate: [['admin-programs']], onSuccess: onClose },
  );

  return (
    <Dialog open={!!program} onClose={onClose} title={existing ? 'Edit program' : 'Add program'} className="max-w-xl">
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
        <Field label="School" error={e.schoolId?.message} hint={existing ? 'A program stays with its school.' : undefined}>
          {(f) => <Select {...f} disabled={!!existing} {...form.register('schoolId')}><option value="">Choose a school</option>{schools.data?.data.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}
        </Field>
        <Field label="Program name" error={e.courseName?.message}>{(f) => <Input {...f} {...form.register('courseName')} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Degree" error={e.degreeTypeId?.message}>{(f) => <Select {...f} {...form.register('degreeTypeId')}><option value="">Choose</option>{degrees.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>}</Field>
          <Field label="Duration">{(f) => <Input placeholder="e.g. 2 years" {...f} {...form.register('duration')} />}</Field>
          <Field label="Tuition" error={e.tuitionFee?.message}>{(f) => <Input type="number" step="0.01" {...f} {...form.register('tuitionFee', { valueAsNumber: true })} />}</Field>
          <Field label="Currency">{(f) => <Select {...f} {...form.register('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
          <Field label="Application deadline">{(f) => <Input type="date" {...f} {...form.register('applicationDeadline')} />}</Field>
          <Field label="Language requirements">{(f) => <Input placeholder="e.g. IELTS 6.5" {...f} {...form.register('languageRequirements')} />}</Field>
        </div>
        <Field label="Intakes" hint="Separate with commas, e.g. September, January.">{(f) => <Input {...f} {...form.register('intakePeriods')} />}</Field>
        <Field label="Payment plans" hint="Separate with commas, e.g. Full upfront, Per semester.">{(f) => <Input {...f} {...form.register('paymentPlanOptions')} />}</Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Save program</Button>
        </div>
      </form>
    </Dialog>
  );
}
