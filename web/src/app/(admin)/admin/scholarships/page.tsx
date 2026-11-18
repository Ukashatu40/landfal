'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { SearchBox } from '@/components/app/filters';
import { MultiPicker } from '@/components/app/multi-picker';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, Pagination, type Column } from '@/components/ui/data-table';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page';
import { useLookups } from '@/hooks/use-lookups';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { Scholarship } from '@/lib/api/types';
import { optionalNumber } from '@/lib/forms';
import { formatDate, titleCase } from '@/lib/format';

const COVERAGE = ['tuition', 'living', 'travel', 'health', 'stipend'];
const CURRENCIES = ['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'NGN', 'JPY', 'CHF', 'CNY', 'KRW', 'SGD', 'ZAR', 'GHS', 'KES', 'SEK', 'NOK', 'DKK', 'MYR'];

const schema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(255),
  description: z.string().optional(),
  eligibility: z.string().optional(),
  fundingType: z.enum(['full', 'partial', 'unknown']),
  status: z.enum(['open', 'closed', 'upcoming']),
  amount: z.preprocess(optionalNumber, z.number().min(0).optional()),
  currency: z.string().optional(),
  deadline: z.string().optional(),
  applicationUrl: z.string().url('Enter a full link starting with https://').optional().or(z.literal('')),
  coverage: z.array(z.string()),
  hostCountryIds: z.array(z.number()),
  eligibleCountryIds: z.array(z.number()),
  degreeTypeIds: z.array(z.number()),
  fieldOfStudyIds: z.array(z.number()),
});
type Values = z.input<typeof schema>;

export default function AdminScholarships() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Scholarship | 'new' | null>(null);
  const [removing, setRemoving] = useState<Scholarship | null>(null);
  const q = useApiQuery<Scholarship[]>(['admin-scholarships'], '/scholarships/admin/all', { search, page, limit: 15 });
  const onSearch = useCallback((v: string) => { setSearch(v); setPage(1); }, []);

  const publish = useApiMutation((s: Scholarship) => api.patch(`/scholarships/admin/${s.id}/${s.isPublished ? 'unpublish' : 'publish'}`), { success: 'Updated', invalidate: [['admin-scholarships']] });
  const remove = useApiMutation((s: Scholarship) => api.delete(`/scholarships/admin/${s.id}`), { success: 'Scholarship deleted', invalidate: [['admin-scholarships']], onSuccess: () => setRemoving(null) });

  const columns: Column<Scholarship>[] = [
    { key: 'title', header: 'Scholarship', cell: (s) => <span className="font-medium">{s.title}<span className="block text-xs font-normal text-muted">{s.hostCountries?.map((c) => c.name).join(', ')}</span></span> },
    { key: 'funding', header: 'Funding', cell: (s) => <Badge tone={s.fundingType === 'full' ? 'ok' : 'neutral'}>{titleCase(s.fundingType)}</Badge> },
    { key: 'deadline', header: 'Deadline', cell: (s) => <span className="tnum text-muted">{s.deadline ? formatDate(s.deadline) : '—'}</span> },
    { key: 'status', header: 'Status', cell: (s) => <span className="flex flex-wrap gap-1"><StatusBadge status={s.status} />{!s.isPublished && <Badge>Hidden</Badge>}</span> },
    { key: 'actions', header: '', className: 'text-right', cell: (s) => (
      <span className="flex justify-end gap-2">
        <Button aria-label={`Edit ${s.title}`} size="sm" variant="secondary" onClick={() => setEditing(s)}>Edit</Button>
        <Button aria-label={`${s.isPublished ? 'Unpublish' : 'Publish'} ${s.title}`} size="sm" variant="ghost" loading={publish.isPending && publish.variables?.id === s.id} onClick={() => publish.mutate(s)}>{s.isPublished ? 'Unpublish' : 'Publish'}</Button>
        <Button aria-label={`Delete ${s.title}`} size="sm" variant="ghost" onClick={() => setRemoving(s)}>Delete</Button>
      </span>
    ) },
  ];

  return (
    <>
      <PageHeader title="Scholarships" description="New scholarships stay hidden until you publish them." actions={<Button onClick={() => setEditing('new')}><Plus className="size-4" /> Add scholarship</Button>} />
      <div className="mb-4 max-w-md"><SearchBox onSearch={onSearch} placeholder="Search scholarships" label="Search scholarships" /></div>
      {q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <DataTable label="Scholarships" columns={columns} rows={q.data?.data} loading={q.isLoading} rowKey={(s) => s.id} empty={{ title: 'No scholarships yet' }} />
          <Pagination meta={q.data?.meta} onPage={setPage} />
        </>
      )}
      <ScholarshipDialog scholarship={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} danger loading={remove.isPending} confirmLabel="Delete scholarship"
        onConfirm={() => removing && remove.mutate(removing)} title={`Delete ${removing?.title ?? 'scholarship'}?`} description="It is removed from the site. Existing applications keep their record." />
    </>
  );
}

function ScholarshipDialog({ scholarship, onClose }: { scholarship: Scholarship | 'new' | null; onClose: () => void }) {
  const { countries, degrees, fields } = useLookups();
  const existing = scholarship && scholarship !== 'new' ? scholarship : null;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    // Array fields need a value on the very first render, before `values` is applied.
    defaultValues: { fundingType: 'partial', status: 'upcoming', currency: 'USD', coverage: [], hostCountryIds: [], eligibleCountryIds: [], degreeTypeIds: [], fieldOfStudyIds: [] },
    values: scholarship ? {
      title: existing?.title ?? '', description: existing?.description ?? '', eligibility: existing?.eligibility ?? '',
      fundingType: existing?.fundingType ?? 'partial', status: existing?.status ?? 'upcoming',
      amount: existing?.amount != null ? Number(existing.amount) : undefined, currency: existing?.currency ?? 'USD',
      deadline: existing?.deadline?.slice(0, 10) ?? '', applicationUrl: existing?.applicationUrl ?? '', coverage: existing?.coverage ?? [],
      hostCountryIds: existing?.hostCountries?.map((c) => Number(c.id)) ?? [], eligibleCountryIds: existing?.eligibleCountries?.map((c) => Number(c.id)) ?? [],
      degreeTypeIds: existing?.degreeTypes?.map((d) => Number(d.id)) ?? [], fieldOfStudyIds: existing?.fieldsOfStudy?.map((f) => Number(f.id)) ?? [],
    } : undefined,
  });
  const e = form.formState.errors;

  const save = useApiMutation(
    (v: Values) => {
      const p = schema.parse(v);
      const body = {
        title: p.title, description: p.description || undefined, eligibility: p.eligibility || undefined,
        fundingType: p.fundingType, status: p.status, coverage: p.coverage,
        amount: p.amount, currency: p.amount != null ? p.currency : undefined,
        deadline: p.deadline || undefined, applicationUrl: p.applicationUrl || undefined,
        hostCountryIds: p.hostCountryIds, eligibleCountryIds: p.eligibleCountryIds, degreeTypeIds: p.degreeTypeIds, fieldOfStudyIds: p.fieldOfStudyIds,
      };
      return existing ? api.patch(`/scholarships/admin/${existing.id}`, body) : api.post('/scholarships/admin', body);
    },
    { success: 'Scholarship saved', invalidate: [['admin-scholarships']], onSuccess: onClose },
  );

  return (
    <Dialog open={!!scholarship} onClose={onClose} title={existing ? 'Edit scholarship' : 'Add scholarship'} className="max-w-2xl">
      <form noValidate className="max-h-[70vh] space-y-4 overflow-y-auto pr-1" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
        <Field label="Title" error={e.title?.message}>{(f) => <Input {...f} {...form.register('title')} />}</Field>
        <Field label="About">{(f) => <Textarea {...f} {...form.register('description')} />}</Field>
        <Field label="Who can apply">{(f) => <Textarea {...f} {...form.register('eligibility')} />}</Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Funding">{(f) => <Select {...f} {...form.register('fundingType')}><option value="full">Full</option><option value="partial">Partial</option><option value="unknown">Varies</option></Select>}</Field>
          <Field label="Status">{(f) => <Select {...f} {...form.register('status')}><option value="upcoming">Upcoming</option><option value="open">Open</option><option value="closed">Closed</option></Select>}</Field>
          <Field label="Deadline">{(f) => <Input type="date" {...f} {...form.register('deadline')} />}</Field>
          <Field label="Value" error={e.amount?.message}>{(f) => <Input type="number" step="0.01" {...f} {...form.register('amount', { valueAsNumber: true })} />}</Field>
          <Field label="Currency">{(f) => <Select {...f} {...form.register('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
          <Field label="Official link" error={e.applicationUrl?.message}>{(f) => <Input type="url" placeholder="https://" {...f} {...form.register('applicationUrl')} />}</Field>
        </div>
        <Controller control={form.control} name="coverage" render={({ field }) => (
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Covers</legend>
            <div className="flex flex-wrap gap-3">
              {COVERAGE.map((c) => (
                <label key={c} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="accent-abyss" checked={field.value.includes(c)} onChange={(ev) => field.onChange(ev.target.checked ? [...field.value, c] : field.value.filter((x) => x !== c))} />
                  {titleCase(c)}
                </label>
              ))}
            </div>
          </fieldset>
        )} />
        {([['hostCountryIds', 'Study in', countries], ['eligibleCountryIds', 'Open to citizens of', countries], ['degreeTypeIds', 'Degrees', degrees], ['fieldOfStudyIds', 'Fields of study', fields]] as const).map(([name, label, options]) => (
          <Controller key={name} control={form.control} name={name} render={({ field }) => (
            <div><p className="mb-1.5 text-sm font-medium">{label}</p><MultiPicker label={label} options={options} value={field.value} onChange={field.onChange} /></div>
          )} />
        ))}
        <div className="sticky bottom-0 flex justify-end gap-2 bg-white pt-3">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Save scholarship</Button>
        </div>
      </form>
    </Dialog>
  );
}
