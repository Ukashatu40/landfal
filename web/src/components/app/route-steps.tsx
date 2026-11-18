import Link from 'next/link';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface RouteStep {
  title: string;
  description: string;
  done: boolean;
  href?: string;
  cta?: string;
}

/**
 * A progress route: finished legs are solid, the first unfinished leg carries
 * the single magenta marker, the rest are hollow.
 */
export function RouteSteps({ steps }: { steps: RouteStep[] }) {
  const current = steps.findIndex((s) => !s.done);
  return (
    <ol className="relative">
      {steps.map((s, i) => {
        const isCurrent = i === current;
        return (
          <li key={s.title} className="relative flex gap-4 pb-6 last:pb-0">
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className={cn('absolute left-[0.6875rem] top-6 h-[calc(100%-1.25rem)] w-0.5', s.done ? 'bg-abyss' : 'bg-line')}
              />
            )}
            <span
              aria-hidden
              className={cn(
                'relative mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2',
                s.done && 'border-abyss bg-abyss text-white',
                isCurrent && 'border-magenta bg-magenta',
                !s.done && !isCurrent && 'border-line bg-white',
              )}
            >
              {s.done && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn('font-medium', !s.done && !isCurrent && 'text-muted')}>
                {s.title}
                <span className="sr-only">{s.done ? ' (done)' : isCurrent ? ' (next)' : ''}</span>
              </p>
              <p className="text-sm text-muted">{s.description}</p>
              {isCurrent && s.href && (
                <Link href={s.href} className="mt-1.5 inline-block text-sm font-medium text-shoal-dark underline underline-offset-2">
                  {s.cta ?? 'Continue'}
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
