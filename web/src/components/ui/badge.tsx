import { cn } from '@/lib/utils';
import { titleCase } from '@/lib/format';

type Tone = 'neutral' | 'info' | 'ok' | 'warn' | 'bad' | 'live';

const tones: Record<Tone, string> = {
  neutral: 'bg-water text-abyss',
  info: 'bg-shoal/12 text-shoal-dark',
  ok: 'bg-ok/12 text-ok-dark',
  warn: 'bg-warn/12 text-warn',
  bad: 'bg-bad/12 text-bad',
  live: 'bg-magenta/10 text-magenta-dark',
};

export function Badge({ tone = 'neutral', className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      {...props}
      className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone], className)}
    />
  );
}

const STATUS_TONE: Record<string, Tone> = {
  // applications
  draft: 'neutral',
  submitted: 'info',
  under_review: 'info',
  shortlisted: 'live',
  interview_scheduled: 'live',
  accepted: 'ok',
  rejected: 'bad',
  withdrawn: 'neutral',
  // documents
  pending: 'warn',
  approved: 'ok',
  // payments
  paid: 'ok',
  failed: 'bad',
  abandoned: 'neutral',
  cancelled: 'neutral',
  refunded: 'warn',
  // scholarships / generic
  open: 'ok',
  closed: 'neutral',
  upcoming: 'info',
  active: 'ok',
  inactive: 'neutral',
  PUBLISHED: 'ok',
  DRAFT: 'neutral',
  SCHEDULED: 'info',
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONE[status] ?? 'neutral'}>{titleCase(status)}</Badge>;
}
