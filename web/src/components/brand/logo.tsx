import Link from 'next/link';
import { brand } from '@/config/brand';
import { cn } from '@/lib/utils';

/** A coastline contour with one magenta sighting on it — the first glimpse of land. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8', className)} role="img" aria-label={`${brand.name} logo`}>
      <rect width="32" height="32" rx="8" fill="var(--color-abyss)" />
      <path
        d="M4 21c3.2-.4 4.6-3.6 7.2-3.8 2.8-.2 3.6 2.8 6.4 2.6 2.4-.2 3.4-2.6 5.4-5.2"
        fill="none"
        stroke="#9fd0da"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M4 25.5c3-.3 4.4-2.6 6.8-2.7 2.6-.1 3.4 2 6 1.9 2.6-.1 4.6-2.3 7.2-3.6"
        fill="none"
        stroke="#9fd0da"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity=".55"
      />
      <circle cx="23.4" cy="9.6" r="3.1" fill="var(--color-magenta)" />
    </svg>
  );
}

export function Logo({ className, href = '/' }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn('inline-flex items-center gap-2.5', className)} aria-label={`${brand.name} home`}>
      <LogoMark />
      <span className="font-display text-xl font-bold tracking-tight">{brand.name}</span>
    </Link>
  );
}
