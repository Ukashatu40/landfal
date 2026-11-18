'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ImagePlus, Plus } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { SearchBox } from '@/components/app/filters';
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
import type { School } from '@/lib/api/types';
import { clean, optionalNumber } from '@/lib/forms';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter the school name').max(255),
  countryId: z.string().min(1, 'Choose a country'),
  city: z.string().max(100).optional(),
  websiteUrl: z.string().url('Enter a full link starting with https://').optional().or(z.literal('')),
  ranking: z.preprocess(optionalNumber, z.number().int().min(1).optional()),
  partnerStatus: z.enum(['partner', 'non_partner']),
  description: z.string().optional(),
});
type Values = z.input<typeof schema>;

export default function AdminSchools() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<School | 'new' | null>(null);
  const [removing, setRemoving] = useState<School | null>(null);
  const q = useApiQuery<School[]>(['admin-schools'], '/schools/admin', { search, page, limit: 15 });
  const onSearch = useCallback((v: string) => { setSearch(v); setPage(1); }, []);

  const toggle = useApiMutation((s: School) => api.patch(`/schools/admin/${s.id}/${s.isActive ? 'deactivate' : 'activate'}`), { success: 'Updated', invalidate: [['admin-schools']] });
  const remove = useApiMutation((s: School) => api.delete(`/schools/admin/${s.id}`), { success: 'School deleted', invalidate: [['admin-schools']], onSuccess: () => setRemoving(null) });

  const columns: Column<School>[] = [
    { key: 'name', header: 'School', cell: (s) => <span className="font-medium">{s.name}<span className="block text-xs font-normal text-muted">{[s.city, s.country?.name].filter(Boolean).join(', ')}</span></span> },
    { key: 'partner', header: 'Partner', cell: (s) => s.partnerStatus === 'partner' ? <Badge tone="live">Partner</Badge> : <span className="text-muted">No</span> },
    { key: 'status', header: 'Status', cell: (s) => <StatusBadge status={s.isActive ? 'active' : 'inactive'} /> },
    { key: 'actions', header: '', className: 'text-right', cell: (s) => (
      <span className="flex justify-end gap-2">
        <Button aria-label={`Edit ${s.name}`} size="sm" variant="secondary" onClick={() => setEditing(s)}>Edit</Button>
        <Button aria-label={`${s.isActive ? 'Hide' : 'Show'} ${s.name}`} size="sm" variant="ghost" loading={toggle.isPending && toggle.variables?.id === s.id} onClick={() => toggle.mutate(s)}>{s.isActive ? 'Hide' : 'Show'}</Button>
        <Button aria-label={`Delete ${s.name}`} size="sm" variant="ghost" onClick={() => setRemoving(s)}>Delete</Button>
      </span>
    ) },
  ];

  return (
    <>
      <PageHeader title="Schools" description="Schools appear on the public site while they are active."
        actions={<Button onClick={() => setEditing('new')}><Plus className="size-4" /> Add school</Button>} />
      <div className="mb-4 max-w-md"><SearchBox onSearch={onSearch} placeholder="Search schools" label="Search schools" /></div>
      {q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <DataTable label="Schools" columns={columns} rows={q.data?.data} loading={q.isLoading} rowKey={(s) => s.id} empty={{ title: 'No schools yet', action: <Button onClick={() => setEditing('new')}>Add the first school</Button> }} />
          <Pagination meta={q.data?.meta} onPage={setPage} />
        </>
      )}
      <SchoolDialog school={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} danger loading={remove.isPending} confirmLabel="Delete school"
        onConfirm={() => removing && remove.mutate(removing)} title={`Delete ${removing?.name ?? 'school'}?`} description="It disappears from the site. Programs and applications keep their records." />
    </>
  );
}

function SchoolDialog({ school, onClose }: { school: School | 'new' | null; onClose: () => void }) {
  const { countries } = useLookups();
  const existing = school && school !== 'new' ? school : null;
  const fileRef = useRef<HTMLInputElement>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    values: school ? {
      name: existing?.name ?? '', countryId: existing?.country ? String(existing.country.id) : '', city: existing?.city ?? '',
      websiteUrl: existing?.websiteUrl ?? '', ranking: existing?.ranking ?? undefined, partnerStatus: existing?.partnerStatus ?? 'non_partner', description: existing?.description ?? '',
    } : undefined,
  });
  const e = form.formState.errors;

  const save = useApiMutation(
    (v: Values) => {
      const p = schema.parse(v);
      const body = { ...clean({ ...p, countryId: Number(p.countryId) } as Record<string, unknown>) };
      return existing ? api.patch(`/schools/admin/${existing.id}`, body) : api.post('/schools/admin', { ...body, isActive: true });
    },
    { success: 'School saved', invalidate: [['admin-schools']], onSuccess: onClose },
  );
  const logo = useApiMutation((file: File) => { const fd = new FormData(); fd.append('file', file); return api.postForm(`/schools/admin/${existing!.id}/logo`, fd); }, { success: 'Logo updated', invalidate: [['admin-schools']] });

  return (
    <Dialog open={!!school} onClose={onClose} title={existing ? 'Edit school' : 'Add school'} className="max-w-xl">
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
        <Field label="Name" error={e.name?.message}>{(f) => <Input {...f} {...form.register('name')} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Country" error={e.countryId?.message}>
            {(f) => <Select {...f} {...form.register('countryId')}><option value="">Choose</option>{countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}
          </Field>
          <Field label="City">{(f) => <Input {...f} {...form.register('city')} />}</Field>
          <Field label="Website" error={e.websiteUrl?.message}>{(f) => <Input type="url" placeholder="https://" {...f} {...form.register('websiteUrl')} />}</Field>
          <Field label="World ranking" hint="Optional." error={e.ranking?.message}>{(f) => <Input type="number" {...f} {...form.register('ranking', { valueAsNumber: true })} />}</Field>
        </div>
        <Field label="Partner status">{(f) => <Select {...f} {...form.register('partnerStatus')}><option value="non_partner">Not a partner</option><option value="partner">Partner school</option></Select>}</Field>
        <Field label="About">{(f) => <Textarea {...f} {...form.register('description')} />}</Field>
        {existing && (
          <div className="flex items-center gap-3 rounded-field bg-water/50 px-3 py-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {existing.logoUrl && <img src={existing.logoUrl} alt="" className="size-10 rounded object-contain" />}
            <p className="flex-1 text-sm text-muted">School logo (PNG, JPG, WebP or SVG, up to 5 MB)</p>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" aria-label="Choose logo" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) logo.mutate(f); ev.target.value = ''; }} />
            <Button type="button" size="sm" variant="secondary" loading={logo.isPending} onClick={() => fileRef.current?.click()}><ImagePlus className="size-4" /> {existing.logoUrl ? 'Replace' : 'Upload'}</Button>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Save school</Button>
        </div>
      </form>
    </Dialog>
  );
}
