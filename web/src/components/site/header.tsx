'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { LinkButton } from '@/components/ui/button';
import { useSession } from '@/hooks/use-session';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/programs', label: 'Programs' },
  { href: '/scholarships', label: 'Scholarships' },
  { href: '/schools', label: 'Schools' },
  { href: '/journal', label: 'Journal' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { user, isLoading, isStaff } = useSession();
  const home = isStaff ? '/admin' : '/portal';

  const cta = isLoading ? null : user ? (
    <LinkButton href={home} size="sm">
      {isStaff ? 'Admin console' : 'My portal'}
    </LinkButton>
  ) : (
    <>
      <LinkButton href="/login" variant="ghost" size="sm">
        Sign in
      </LinkButton>
      <LinkButton href="/signup" size="sm">
        Create account
      </LinkButton>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-mist/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={pathname.startsWith(n.href) ? 'page' : undefined}
              className={cn(
                'rounded-field px-3 py-2 text-sm font-medium text-muted transition-colors hover:text-abyss',
                pathname.startsWith(n.href) && 'text-abyss',
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">{cta}</div>
        <button
          className="rounded-field p-2 hover:bg-water md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div id="mobile-nav" className="border-t border-line bg-mist px-4 pb-5 pt-2 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-field px-2 py-3 font-medium">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex gap-2" onClick={() => setOpen(false)}>
            {cta}
          </div>
        </div>
      )}
    </header>
  );
}
