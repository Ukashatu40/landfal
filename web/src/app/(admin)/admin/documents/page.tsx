'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, Pagination, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/feedback';
import { Field, Select, Textarea } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { DocumentRecord } from '@/lib/api/types';
import { formatBytes, DOCUMENT_TYPES, documentLabel } from '@/lib/labels';
import { formatDate, titleCase } from '@/lib/format';

export default function AdminDocuments() {
  const [status, setStatus] = useState('pending');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const [reviewing, setReviewing] = useState<DocumentRecord | null>(null);
  const q = useApiQuery<DocumentRecord[]>(['admin-documents'], '/documents/admin', { status, documentType: type, page, limit: 15 });

  async function open(d: DocumentRecord) {
    try {
      const { data } = await api.get<{ url: string }>(`/documents/admin/${d.id}/download`);
      window.open(data.url, '_blank', 'noopener');
    } catch {
      toast.error('Could not open this document.');
    }
  }

  const columns: Column<DocumentRecord>[] = [
    { key: 'student', header: 'Student', cell: (d) => <span className="font-medium">{d.user ? `${d.user.firstName} ${d.user.lastName}` : `User #${d.userId}`}</span> },
    { key: 'type', header: 'Document', cell: (d) => <span>{documentLabel(d.documentType, d.customLabel)}<span className="block text-xs text-muted">{d.originalName} · {formatBytes(d.fileSize)}</span></span> },
    { key: 'uploaded', header: 'Uploaded', cell: (d) => <span className="tnum text-muted">{formatDate(d.createdAt)}</span> },
    { key: 'status', header: 'Status', cell: (d) => <StatusBadge status={d.status} /> },
    { key: 'actions', header: '', className: 'text-right', cell: (d) => (
      <span className="flex justify-end gap-2">
        <Button aria-label={`Open ${documentLabel(d.documentType, d.customLabel)} from ${d.user?.firstName ?? 'student'}`} size="sm" variant="secondary" onClick={() => open(d)}>Open</Button>
        <Button aria-label={`${d.status === 'pending' ? 'Review' : 'Change'} ${documentLabel(d.documentType, d.customLabel)} from ${d.user?.firstName ?? 'student'}`} size="sm" onClick={() => setReviewing(d)}>{d.status === 'pending' ? 'Review' : 'Change'}</Button>
      </span>
    ) },
  ];

  return (
    <>
      <PageHeader title="Document review" description="Open each document, then approve it or tell the student exactly what to fix." />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-48">
          <label htmlFor="status" className="sr-only">Status</label>
          <Select id="status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {['pending', 'approved', 'rejected'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
        </div>
        <div className="w-56">
          <label htmlFor="type" className="sr-only">Document type</label>
          <Select id="type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
            <option value="">All types</option>
            {DOCUMENT_TYPES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
          </Select>
        </div>
      </div>
      {q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <DataTable label="Documents" columns={columns} rows={q.data?.data} loading={q.isLoading} rowKey={(d) => d.id} empty={{ title: status === 'pending' ? 'Nothing waiting for review' : 'No documents match' }} />
          <Pagination meta={q.data?.meta} onPage={setPage} />
        </>
      )}
      <ReviewDialog doc={reviewing} onClose={() => setReviewing(null)} />
    </>
  );
}

function ReviewDialog({ doc, onClose }: { doc: DocumentRecord | null; onClose: () => void }) {
  const [remarks, setRemarks] = useState('');
  const review = useApiMutation(
    (status: 'approved' | 'rejected') => api.patch(`/documents/admin/${doc!.id}/review`, { status, adminRemarks: remarks || undefined }),
    { success: 'Review saved and the student was notified', invalidate: [['admin-documents'], ['admin-dashboard']], onSuccess: () => { setRemarks(''); onClose(); } },
  );
  return (
    <Dialog open={!!doc} onClose={onClose} title="Review document" description={doc ? `${documentLabel(doc.documentType, doc.customLabel)} — ${doc.user?.firstName ?? ''} ${doc.user?.lastName ?? ''}` : undefined}>
      <Field label="Remarks" hint="Required when rejecting. The student sees this.">{(f) => <Textarea {...f} value={remarks} onChange={(e) => setRemarks(e.target.value)} />}</Field>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" disabled={!remarks.trim()} loading={review.isPending && review.variables === 'rejected'} onClick={() => review.mutate('rejected')}>Reject</Button>
        <Button loading={review.isPending && review.variables === 'approved'} onClick={() => review.mutate('approved')}>Approve</Button>
      </div>
    </Dialog>
  );
}
