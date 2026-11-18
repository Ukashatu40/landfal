'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { StudentPicker } from '@/components/app/student-picker';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, Pagination, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { Application, Payment, User } from '@/lib/api/types';
import { formatDate, formatMinor, titleCase } from '@/lib/format';
import { PAYMENT_TYPES, paymentTypeLabel } from '@/lib/labels';

export default function AdminPayments() {
  return (
    <Suspense>
      <Payments />
    </Suspense>
  );
}

function Payments() {
  const [status, setStatus] = useState(useSearchParams().get('status') ?? '');
  const [page, setPage] = useState(1);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [settling, setSettling] = useState<Payment | null>(null);
  const q = useApiQuery<Payment[]>(['admin-payments'], '/payments/admin', { status, page, limit: 15 });

  async function proof(p: Payment) {
    try {
      const { data } = await api.get<{ url: string }>(`/payments/admin/${p.id}/proof`);
      window.open(data.url, '_blank', 'noopener');
    } catch {
      toast.error('No proof of payment was uploaded for this payment.');
    }
  }

  const columns: Column<Payment>[] = [
    { key: 'student', header: 'Student', cell: (p) => <span className="font-medium">{p.user ? `${p.user.firstName} ${p.user.lastName}` : `User #${p.userId}`}</span> },
    { key: 'type', header: 'For', cell: (p) => <span>{paymentTypeLabel(p.paymentType)}{p.description && p.description.toLowerCase() !== paymentTypeLabel(p.paymentType).toLowerCase() && <span className="block text-xs text-muted">{p.description}</span>}</span> },
    { key: 'amount', header: 'Amount', cell: (p) => <span className="tnum font-medium">{formatMinor(p.amount, p.currency)}</span> },
    { key: 'method', header: 'Method', cell: (p) => p.paymentMethod === 'manual' ? 'Bank transfer' : p.gateway === 'none' ? <span className="text-muted">Not chosen</span> : titleCase(p.gateway) },
    { key: 'status', header: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
    { key: 'date', header: 'Raised', cell: (p) => <span className="tnum text-muted">{formatDate(p.createdAt)}</span> },
    { key: 'actions', header: '', className: 'text-right', cell: (p) => (
      <span className="flex justify-end gap-2">
        {p.paymentMethod === 'manual' && <Button aria-label={`Proof of transfer from ${p.user?.firstName ?? 'student'}, ${formatMinor(p.amount, p.currency)}`} size="sm" variant="secondary" onClick={() => proof(p)}>Proof</Button>}
        {p.paymentMethod === 'manual' && p.status !== 'paid' && <Button aria-label={`Settle ${formatMinor(p.amount, p.currency)} from ${p.user?.firstName ?? 'student'}`} size="sm" onClick={() => setSettling(p)}>Settle</Button>}
      </span>
    ) },
  ];

  return (
    <>
      <PageHeader title="Payments" description="Raise fees for students and confirm bank transfers."
        actions={<Button onClick={() => setInvoiceOpen(true)}><Plus className="size-4" /> Raise a fee</Button>} />
      <div className="mb-4 w-48">
        <label htmlFor="status" className="sr-only">Status</label>
        <Select id="status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {['pending', 'paid', 'failed', 'abandoned', 'refunded'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </Select>
      </div>
      {q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <DataTable label="Payments" columns={columns} rows={q.data?.data} loading={q.isLoading} rowKey={(p) => p.id} empty={{ title: 'No payments yet', description: 'Raise a fee for a student to get started.' }} />
          <Pagination meta={q.data?.meta} onPage={setPage} />
        </>
      )}
      <InvoiceDialog open={invoiceOpen} onClose={() => setInvoiceOpen(false)} />
      <SettleDialog payment={settling} onClose={() => setSettling(null)} />
    </>
  );
}

const invoiceSchema = z.object({
  paymentType: z.string().min(1),
  currency: z.string().min(1),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Enter an amount such as 150.00'),
  description: z.string().max(255).optional(),
  applicationId: z.string().optional(),
});

function InvoiceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [student, setStudent] = useState<User | null>(null);
  const form = useForm<z.input<typeof invoiceSchema>>({ resolver: zodResolver(invoiceSchema), defaultValues: { paymentType: 'application_fee', currency: 'NGN' } });
  const apps = useApiQuery<Application[]>(['student-apps'], student ? '/applications/admin' : null, { userId: student?.id as string, limit: 50 });

  const create = useApiMutation(
    (v: z.input<typeof invoiceSchema>) => api.post('/payments/admin/invoices', {
      userId: Number(student!.id), paymentType: v.paymentType, currency: v.currency,
      amount: Math.round(parseFloat(v.amount) * 100),
      ...(v.description ? { description: v.description } : {}),
      ...(v.applicationId ? { applicationId: Number(v.applicationId) } : {}),
    }),
    { success: 'Fee raised. The student has been notified.', invalidate: [['admin-payments']], onSuccess: () => { form.reset(); setStudent(null); onClose(); } },
  );

  return (
    <Dialog open={open} onClose={onClose} title="Raise a fee" description="The student will pay exactly this amount, by card or bank transfer.">
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => student && create.mutate(v))}>
        <Field label="Student">{() => <StudentPicker value={student} onChange={setStudent} />}</Field>
        {student && (
          <Field label="Application" hint="Optional.">
            {(f) => (
              <Select {...f} {...form.register('applicationId')}>
                <option value="">Not linked to an application</option>
                {apps.data?.data.map((a) => <option key={a.id} value={a.id}>#{a.id} · {a.program?.courseName}</option>)}
              </Select>
            )}
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">{(f) => <Select {...f} {...form.register('paymentType')}>{PAYMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>}</Field>
          <Field label="Currency" hint="NGN uses Paystack; others use Stripe.">{(f) => <Select {...f} {...form.register('currency')}>{['NGN', 'USD', 'GBP', 'EUR', 'CAD', 'AUD'].map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
        </div>
        <Field label="Amount" error={form.formState.errors.amount?.message}>{(f) => <Input inputMode="decimal" placeholder="150.00" {...f} {...form.register('amount')} />}</Field>
        <Field label="Description" hint="Shown to the student, e.g. “Application fee for MSc Data Science”.">{(f) => <Input {...f} {...form.register('description')} />}</Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!student} loading={create.isPending}>Raise fee</Button>
        </div>
      </form>
    </Dialog>
  );
}

function SettleDialog({ payment, onClose }: { payment: Payment | null; onClose: () => void }) {
  const [notes, setNotes] = useState('');
  const settle = useApiMutation(
    (status: 'paid' | 'failed') => api.patch(`/payments/admin/${payment!.id}/status`, { status, adminNotes: notes || undefined }),
    { success: 'Payment updated', invalidate: [['admin-payments'], ['admin-dashboard']], onSuccess: () => { setNotes(''); onClose(); } },
  );
  return (
    <Dialog open={!!payment} onClose={onClose} title="Settle bank transfer" description={payment ? `${formatMinor(payment.amount, payment.currency)} · reference ${payment.manualReference ?? '—'}` : undefined}>
      <Field label="Internal notes" hint="Optional. Only staff can see these.">{(f) => <Textarea {...f} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" loading={settle.isPending && settle.variables === 'failed'} onClick={() => settle.mutate('failed')}>Reject transfer</Button>
        <Button loading={settle.isPending && settle.variables === 'paid'} onClick={() => settle.mutate('paid')}>Confirm received</Button>
      </div>
    </Dialog>
  );
}
