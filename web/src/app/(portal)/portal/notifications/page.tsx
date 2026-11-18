'use client';

import { CheckCheck, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/data-table';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { RowList } from '@/components/site/rows';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { NotificationRecord } from '@/lib/api/types';
import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';

const REFRESH = [['notifications'], ['unread'], ['dashboard']];

function destination(n: NotificationRecord): string | null {
  switch (n.referenceType) {
    case 'application': return `/portal/applications/${n.referenceId}`;
    case 'payment': return `/portal/payments/${n.referenceId}`;
    case 'document': return '/portal/documents';
    case 'recommendation': return '/portal/recommendations';
    default: return null;
  }
}

export default function NotificationsPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const list = useApiQuery<NotificationRecord[]>(['notifications'], '/notifications/my', { page, limit: 15 });
  const unread = list.data?.meta?.unreadCount ?? 0;

  const markRead = useApiMutation((id: number | string) => api.patch(`/notifications/my/${id}/read`), { invalidate: REFRESH });
  const markAll = useApiMutation(() => api.patch('/notifications/my/read-all'), { success: 'All caught up', invalidate: REFRESH });
  const remove = useApiMutation((id: number | string) => api.delete(`/notifications/my/${id}`), { invalidate: REFRESH });

  function open(n: NotificationRecord) {
    if (!n.isRead) markRead.mutate(n.id);
    const to = destination(n);
    if (to) router.push(to);
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Decisions, document reviews and payment requests."
        actions={<Button variant="secondary" disabled={unread === 0} loading={markAll.isPending} onClick={() => markAll.mutate()}><CheckCheck className="size-4" /> Mark all as read</Button>}
      />
      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : list.isLoading ? (
        <Skeleton className="h-48" />
      ) : list.data!.data.length === 0 ? (
        <EmptyState title="No notifications yet">Updates about your applications will appear here.</EmptyState>
      ) : (
        <>
          <RowList>
            {list.data!.data.map((n) => (
              <li key={n.id} className="flex items-start gap-3 px-5 py-4">
                <span className={cn('mt-2 size-2 shrink-0 rounded-full', n.isRead ? 'bg-line' : 'bg-magenta')} aria-label={n.isRead ? 'Read' : 'Unread'} />
                <button onClick={() => open(n)} className="min-w-0 flex-1 text-left">
                  <p className={cn('font-medium', !n.isRead && 'font-semibold')}>{n.title}</p>
                  <p className="text-sm text-muted">{n.body}</p>
                  <p className="mt-1 text-xs text-muted">{formatRelative(n.createdAt)}</p>
                </button>
                <button onClick={() => remove.mutate(n.id)} className="rounded-field p-2 text-muted hover:bg-water hover:text-abyss" aria-label="Delete notification">
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </RowList>
          <Pagination meta={list.data!.meta} onPage={setPage} />
        </>
      )}
    </>
  );
}
