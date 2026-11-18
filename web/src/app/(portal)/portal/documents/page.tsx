'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Download, FileUp, RefreshCw, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { Field, Input, Select } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page';
import { Pagination } from '@/components/ui/data-table';
import { RowList } from '@/components/site/rows';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { DocumentRecord } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { DOCUMENT_TYPES, documentLabel, formatBytes } from '@/lib/labels';

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = '.pdf,.jpg,.jpeg,.png,.doc,.docx';
const OK_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

function fileProblem(file?: File | null): string | null {
  if (!file) return 'Choose a file to upload';
  if (!OK_TYPES.includes(file.type)) return 'Use a PDF, JPG, PNG, DOC or DOCX file';
  if (file.size > MAX_BYTES) return 'Files can be up to 10 MB';
  return null;
}

export default function DocumentsPage() {
  const [page, setPage] = useState(1);
  const docs = useApiQuery<DocumentRecord[]>(['documents'], '/documents/my', { page, limit: 10 });
  const [uploadOpen, setUploadOpen] = useState(false);
  const [removing, setRemoving] = useState<DocumentRecord | null>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState<DocumentRecord | null>(null);

  const remove = useApiMutation((d: DocumentRecord) => api.delete(`/documents/my/${d.id}`), {
    success: 'Document deleted',
    invalidate: [['documents'], ['dashboard']],
    onSuccess: () => setRemoving(null),
  });
  const replace = useApiMutation(
    ({ doc, file }: { doc: DocumentRecord; file: File }) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.patchForm(`/documents/${doc.id}/replace`, fd);
    },
    { success: 'File replaced and sent for review', invalidate: [['documents'], ['dashboard']] },
  );

  async function download(d: DocumentRecord) {
    try {
      const { data } = await api.get<{ url: string }>(`/documents/my/${d.id}/download`);
      window.open(data.url, '_blank', 'noopener');
    } catch {
      toast.error('Could not open this document. Please try again.');
    }
  }

  return (
    <>
      <PageHeader
        title="Documents"
        description="Upload each document once and attach it to any application. Files are private to you and the staff who review them."
        actions={<Button onClick={() => setUploadOpen(true)}><FileUp className="size-4" /> Upload document</Button>}
      />

      {docs.isError ? (
        <ErrorState error={docs.error} onRetry={() => docs.refetch()} />
      ) : docs.isLoading ? (
        <Skeleton className="h-48" />
      ) : docs.data!.data.length === 0 ? (
        <EmptyState title="No documents yet" action={<Button onClick={() => setUploadOpen(true)}>Upload your first document</Button>}>
          Start with your passport and your latest transcript.
        </EmptyState>
      ) : (
        <>
          <RowList>
            {docs.data!.data.map((d) => (
              <li key={d.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-lg font-semibold">{documentLabel(d.documentType, d.customLabel)}</p>
                    <StatusBadge status={d.status} />
                  </div>
                  <p className="truncate text-sm text-muted">
                    {d.originalName} · {formatBytes(d.fileSize)} · uploaded {formatDate(d.createdAt)}
                    {d.expiryDate && ` · expires ${formatDate(d.expiryDate)}`}
                  </p>
                  {d.status === 'rejected' && d.adminRemarks && (
                    <p className="mt-1.5 rounded-field bg-bad/8 px-3 py-2 text-sm text-bad">Reviewer note: {d.adminRemarks}</p>
                  )}
                </div>
                <div className="flex gap-1.5">
                  <Button variant="secondary" size="sm" onClick={() => download(d)}><Download className="size-4" /> Open</Button>
                  <Button variant="secondary" size="sm" loading={replace.isPending && replacing?.id === d.id} onClick={() => { setReplacing(d); replaceRef.current?.click(); }}>
                    <RefreshCw className="size-4" /> Replace
                  </Button>
                  {d.status !== 'approved' && (
                    <Button variant="ghost" size="sm" aria-label={`Delete ${documentLabel(d.documentType, d.customLabel)}`} onClick={() => setRemoving(d)}>
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </RowList>
          <Pagination meta={docs.data!.meta} onPage={setPage} />
        </>
      )}

      <input
        ref={replaceRef}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        aria-label="Choose replacement file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const problem = fileProblem(file);
          if (problem) toast.error(problem);
          else if (replacing && file) replace.mutate({ doc: replacing, file });
          e.target.value = '';
        }}
      />

      <UploadDialog open={uploadOpen} onClose={() => setUploadOpen(false)} />
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && remove.mutate(removing)}
        loading={remove.isPending}
        danger
        confirmLabel="Delete document"
        title="Delete this document?"
        description="It will be removed from your account. Applications that already include it keep their record."
      />
    </>
  );
}

const uploadSchema = z.object({
  documentType: z.string().min(1, 'Choose a document type'),
  customLabel: z.string().max(100).optional(),
  expiryDate: z.string().optional(),
});

function UploadDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const form = useForm<z.input<typeof uploadSchema>>({ resolver: zodResolver(uploadSchema), defaultValues: { documentType: '' } });
  const type = useWatch({ control: form.control, name: 'documentType' });

  const upload = useApiMutation(
    (v: z.input<typeof uploadSchema>) => {
      const fd = new FormData();
      fd.append('file', file as File);
      fd.append('documentType', v.documentType);
      if (v.customLabel) fd.append('customLabel', v.customLabel);
      if (v.expiryDate) fd.append('expiryDate', v.expiryDate);
      return api.postForm('/documents/upload', fd);
    },
    {
      success: 'Document uploaded. Staff will review it shortly.',
      invalidate: [['documents'], ['dashboard']],
      onSuccess: () => { form.reset(); setFile(null); onClose(); },
    },
  );

  return (
    <Dialog open={open} onClose={onClose} title="Upload a document" description="PDF, JPG, PNG, DOC or DOCX, up to 10 MB.">
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((v) => {
          const problem = fileProblem(file);
          setFileError(problem);
          if (type === 'other' && !v.customLabel) return form.setError('customLabel', { message: 'Describe this document' });
          if (!problem) upload.mutate(v);
        })}
      >
        <Field label="Document type" error={form.formState.errors.documentType?.message}>
          {(f) => (
            <Select {...f} {...form.register('documentType')}>
              <option value="">Select a type</option>
              {DOCUMENT_TYPES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </Select>
          )}
        </Field>
        {type === 'other' && (
          <Field label="What is this document?" error={form.formState.errors.customLabel?.message}>{(f) => <Input {...f} {...form.register('customLabel')} />}</Field>
        )}
        <Field label="File" error={fileError ?? undefined}>
          {(f) => (
            <input
              type="file"
              accept={ACCEPT}
              {...f}
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); setFileError(null); }}
              className="block w-full text-sm file:mr-3 file:rounded-field file:border-0 file:bg-water file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-water-2"
            />
          )}
        </Field>
        <Field label="Expiry date" hint="Optional. Useful for passports and language tests.">{(f) => <Input type="date" {...f} {...form.register('expiryDate')} />}</Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={upload.isPending}>Upload</Button>
        </div>
      </form>
    </Dialog>
  );
}
