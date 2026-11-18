'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { SearchBox } from '@/components/app/filters';
import { MultiPicker } from '@/components/app/multi-picker';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, Pagination, type Column } from '@/components/ui/data-table';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { Post } from '@/lib/api/types';
import { formatDate } from '@/lib/format';

const schema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(200),
  content: z.string().min(1, 'Write the article'),
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED']),
  scheduled_at: z.string().optional(),
  featured_image_url: z.string().url('Enter a full link starting with https://').optional().or(z.literal('')),
  seo_meta_description: z.string().max(500).optional(),
  category_ids: z.array(z.string()),
  tag_ids: z.array(z.string()),
});
type Values = z.input<typeof schema>;

export default function AdminJournal() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Post | 'new' | null>(null);
  const [removing, setRemoving] = useState<Post | null>(null);
  const q = useApiQuery<Post[]>(['admin-posts'], '/posts', { search, status, page, limit: 15, sort: 'latest' });
  const onSearch = useCallback((v: string) => { setSearch(v); setPage(1); }, []);
  const remove = useApiMutation((p: Post) => api.delete(`/posts/${p.id}`), { success: 'Article deleted', invalidate: [['admin-posts']], onSuccess: () => setRemoving(null) });

  const columns: Column<Post>[] = [
    { key: 'title', header: 'Article', cell: (p) => <span className="font-medium">{p.title}<span className="block text-xs font-normal text-muted">/{p.slug}</span></span> },
    { key: 'status', header: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
    { key: 'date', header: 'Published', cell: (p) => <span className="tnum text-muted">{p.published_at ? formatDate(p.published_at) : p.scheduled_at ? `Goes live ${formatDate(p.scheduled_at)}` : '—'}</span> },
    { key: 'views', header: 'Views', cell: (p) => <span className="tnum">{p.views_count}</span> },
    { key: 'actions', header: '', className: 'text-right', cell: (p) => (
      <span className="flex justify-end gap-2">
        <Button aria-label={`Edit ${p.title}`} size="sm" variant="secondary" onClick={() => setEditing(p)}>Edit</Button>
        <Button aria-label={`Delete ${p.title}`} size="sm" variant="ghost" onClick={() => setRemoving(p)}>Delete</Button>
      </span>
    ) },
  ];

  return (
    <>
      <PageHeader title="Journal" description="Guides for students. Drafts are only visible to staff." actions={<Button onClick={() => setEditing('new')}><Plus className="size-4" /> Write article</Button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_13rem]">
        <SearchBox onSearch={onSearch} placeholder="Search articles" label="Search articles" />
        <div>
          <label htmlFor="status" className="sr-only">Status</label>
          <Select id="status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option><option value="DRAFT">Draft</option><option value="SCHEDULED">Scheduled</option><option value="PUBLISHED">Published</option>
          </Select>
        </div>
      </div>
      {q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <DataTable label="Articles" columns={columns} rows={q.data?.data} loading={q.isLoading} rowKey={(p) => p.id} empty={{ title: 'No articles yet', action: <Button onClick={() => setEditing('new')}>Write the first one</Button> }} />
          <Pagination meta={q.data?.meta} onPage={setPage} />
        </>
      )}
      <PostDialog post={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} danger loading={remove.isPending} confirmLabel="Delete article"
        onConfirm={() => removing && remove.mutate(removing)} title={`Delete “${removing?.title ?? ''}”?`} description="This permanently removes the article and its comments." />
    </>
  );
}

type Taxon = { id: string; name: string };

function PostDialog({ post, onClose }: { post: Post | 'new' | null; onClose: () => void }) {
  const existing = post && post !== 'new' ? post : null;
  const cats = useApiQuery<Taxon[]>(['categories'], post ? '/categories' : null);
  const tags = useApiQuery<Taxon[]>(['tags'], post ? '/tags' : null);
  // The list row lacks relation ids, so fetch the full record when editing.
  const full = useApiQuery<Post>(['admin-post'], existing ? `/posts/${existing.id}` : null, undefined, { staleTime: 0 });
  const p: Post | null = full.data?.data ?? existing;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { status: 'DRAFT', category_ids: [], tag_ids: [] },
    values: post ? {
      title: p?.title ?? '',
      content: p?.content ?? '',
      status: p?.status ?? 'DRAFT',
      scheduled_at: p?.scheduled_at ? new Date(p.scheduled_at).toISOString().slice(0, 16) : '',
      featured_image_url: p?.featured_image_url ?? '',
      seo_meta_description: p?.seo_meta_description ?? '',
      category_ids: (p?.postCategories ?? []).map((c) => c.category_id ?? c.category?.id).filter((id): id is string => !!id),
      tag_ids: (p?.postTags ?? []).map((t) => t.tag_id ?? t.tag?.id).filter((id): id is string => !!id),
    } : undefined,
  });
  const e = form.formState.errors;
  const status = useWatch({ control: form.control, name: 'status' });

  const save = useApiMutation(
    (v: Values) => {
      const d = schema.parse(v);
      const body = {
        title: d.title, content: d.content, status: d.status,
        featured_image_url: d.featured_image_url || undefined, seo_meta_description: d.seo_meta_description || undefined,
        scheduled_at: d.status === 'SCHEDULED' && d.scheduled_at ? new Date(d.scheduled_at).toISOString() : undefined,
        category_ids: d.category_ids, tag_ids: d.tag_ids,
      };
      return existing ? api.patch(`/posts/${existing.id}`, body) : api.post('/posts', body);
    },
    { success: 'Article saved', invalidate: [['admin-posts'], ['admin-post']], onSuccess: onClose },
  );

  return (
    <Dialog open={!!post} onClose={onClose} title={existing ? 'Edit article' : 'Write article'} className="max-w-2xl">
      <form noValidate className="max-h-[70vh] space-y-4 overflow-y-auto pr-1" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
        <Field label="Title" error={e.title?.message}>{(f) => <Input {...f} {...form.register('title')} />}</Field>
        <Field label="Article" hint="Plain text. Leave a blank line between paragraphs; start a line with ## for a subheading." error={e.content?.message}>{(f) => <Textarea rows={12} {...f} {...form.register('content')} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status">{(f) => <Select {...f} {...form.register('status')}><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="SCHEDULED">Scheduled</option></Select>}</Field>
          {status === 'SCHEDULED' && <Field label="Go live at">{(f) => <Input type="datetime-local" {...f} {...form.register('scheduled_at')} />}</Field>}
        </div>
        <Field label="Cover image link" error={e.featured_image_url?.message}>{(f) => <Input type="url" placeholder="https://" {...f} {...form.register('featured_image_url')} />}</Field>
        <Field label="Search description" hint="Shown in search results. Up to 500 characters.">{(f) => <Textarea rows={2} {...f} {...form.register('seo_meta_description')} />}</Field>
        <Controller control={form.control} name="category_ids" render={({ field }) => (
          <div><p className="mb-1.5 text-sm font-medium">Categories</p><MultiPicker label="categories" options={cats.data?.data ?? []} value={field.value} onChange={(v) => field.onChange(v.map(String))} /></div>
        )} />
        <Controller control={form.control} name="tag_ids" render={({ field }) => (
          <div><p className="mb-1.5 text-sm font-medium">Tags</p><MultiPicker label="tags" options={tags.data?.data ?? []} value={field.value} onChange={(v) => field.onChange(v.map(String))} /></div>
        )} />
        <div className="sticky bottom-0 flex justify-end gap-2 bg-white pt-3">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>{status === 'PUBLISHED' ? 'Publish' : 'Save'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
