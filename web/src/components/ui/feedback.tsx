import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/api/errors';

export function Spinner({ className }: { className?: string }) {
  return (
    <span role="status" className="inline-flex">
      <Loader2 className={cn('size-5 animate-spin text-shoal', className)} aria-hidden />
      <span className="sr-only">Loading…</span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-field bg-water', className)} aria-hidden />;
}

export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('rounded-panel border border-dashed border-line px-6 py-12 text-center', className)}>
      <p className="font-display text-lg font-semibold">{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  retryLabel = 'Try again',
}: {
  error: unknown;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div role="alert" className="rounded-panel border border-bad/30 bg-bad/5 px-5 py-4 text-sm">
      <p className="font-medium text-bad">We could not load this.</p>
      <p className="mt-1 text-muted">{errorMessage(error)}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-3 font-medium text-shoal-dark underline underline-offset-2">
          {retryLabel}
        </button>
      )}
    </div>
  );
}

export function Notice({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: 'info' | 'warn' | 'ok';
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const styles = {
    info: 'border-shoal/30 bg-shoal/8',
    warn: 'border-warn/30 bg-warn/8',
    ok: 'border-ok/30 bg-ok/8',
  }[tone];
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3 rounded-panel border px-5 py-4', styles)}>
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        {children && <p className="mt-0.5 text-sm text-muted">{children}</p>}
      </div>
      {action}
    </div>
  );
}
