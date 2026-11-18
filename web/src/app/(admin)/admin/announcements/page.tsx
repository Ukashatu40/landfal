'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Send } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { StudentPicker } from '@/components/app/student-picker';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { PageHeader, Panel } from '@/components/ui/page';
import { RowList } from '@/components/site/rows';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { NotificationRecord, User } from '@/lib/api/types';
import { formatRelative } from '@/lib/format';

const schema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(255),
  body: z.string().trim().min(1, 'Write the message'),
  audience: z.enum(['all', 'one']),
});

export default function AdminAnnouncements() {
  const [student, setStudent] = useState<User | null>(null);
  const history = useApiQuery<(NotificationRecord & { user?: User })[]>(['admin-notifications'], '/notifications/admin', { limit: 8 });
  const form = useForm<z.input<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { audience: 'all' } });
  const audience = useWatch({ control: form.control, name: 'audience' });

  const send = useApiMutation(
    (v: z.input<typeof schema>) => api.post<{ sent: number; failed: number }>('/notifications/admin/send', {
      type: 'general_announcement', title: v.title, body: v.body, userIds: v.audience === 'one' && student ? [Number(student.id)] : [],
    }),
    { invalidate: [['admin-notifications']], onSuccess: ({ data }) => { form.reset({ audience: 'all', title: '', body: '' }); setStudent(null); import('sonner').then(({ toast }) => toast.success(`Sent to ${data.sent} ${data.sent === 1 ? 'person' : 'people'}`)); } },
  );
  const e = form.formState.errors;

  return (
    <>
      <PageHeader title="Announcements" description="Send a message to every student, or to one person. It appears in their notifications and as a push alert." />
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <Panel className="p-6">
          <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => (v.audience === 'one' && !student ? undefined : send.mutate(v)))}>
            <Field label="Send to">{(f) => <Select {...f} {...form.register('audience')}><option value="all">All active students</option><option value="one">One student</option></Select>}</Field>
            {audience === 'one' && <Field label="Student">{() => <StudentPicker value={student} onChange={setStudent} />}</Field>}
            <Field label="Title" error={e.title?.message}>{(f) => <Input {...f} {...form.register('title')} />}</Field>
            <Field label="Message" error={e.body?.message}>{(f) => <Textarea rows={5} {...f} {...form.register('body')} />}</Field>
            <div className="flex justify-end"><Button type="submit" loading={send.isPending} disabled={audience === 'one' && !student}><Send className="size-4" /> Send announcement</Button></div>
          </form>
        </Panel>
        <section>
          <h2 className="mb-3 font-semibold">Recently sent</h2>
          {history.data && history.data.data.length > 0 ? (
            <RowList>
              {history.data.data.map((n) => (
                <li key={n.id} className="px-4 py-3">
                  <p className="font-medium">{n.title}</p>
                  <p className="line-clamp-2 text-sm text-muted">{n.body}</p>
                  <p className="mt-1 text-xs text-muted">{n.user ? `${n.user.firstName} ${n.user.lastName} · ` : ''}{formatRelative(n.createdAt)}</p>
                </li>
              ))}
            </RowList>
          ) : <EmptyState title="Nothing sent yet" />}
        </section>
      </div>
    </>
  );
}
