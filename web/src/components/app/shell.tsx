'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Bell, LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { useSession, useSignOut } from '@/hooks/use-session';
import { useApiQuery } from '@/lib/api/hooks';
import type { NotificationRecord, Role } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { initials } from '@/lib/format';
import { Spinner } from '@/components/ui/feedback';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Roles allowed to see this item; omit for everyone who can enter the area. */
  roles?: Role[];
  exact?: boolean;
}

export function AppShell({
  nav,
  areaLabel,
  showNotifications,
  children,
}: {
  nav: NavItem[];
  areaLabel: string;
  showNotifications?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, isLoading } = useSession();
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);

  const unread = useApiQuery<NotificationRecord[]>(['unread'], showNotifications ? '/notifications/my' : null, { limit: 1, isRead: false });
  const unreadCount = unread.data?.meta?.unreadCount ?? 0;

  const items = nav.filter((n) => !n.roles || (user && n.roles.includes(user.role.name)));

  // The most specific nav entry for this URL decides who may see the page. This is
  // a courtesy (clear message instead of a failed request); the API enforces roles.
  const current = [...nav].sort((a, b) => b.href.length - a.href.length).find((n) => (n.exact ? pathname === n.href : pathname.startsWith(n.href)));
  const denied = !!user && !!current?.roles && !current.roles.includes(user.role.name);

  const links = (
    <nav aria-label={areaLabel} className="flex flex-col gap-0.5">
      {items.map((n) => {
        const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
        const Icon = n.icon;
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setOpen(false)}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex items-center gap-3 rounded-field px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-water hover:text-abyss',
              active && 'bg-water text-abyss',
            )}
          >
            {/* The magenta mark shows where you are, like a position fix on a chart. */}
            {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-magenta" aria-hidden />}
            <Icon className="size-[18px]" aria-hidden />
            {n.label}
            {n.href.endsWith('/notifications') && unreadCount > 0 && (
              <span className="tnum ml-auto rounded-full bg-magenta px-1.5 text-xs font-semibold text-white">{unreadCount}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden border-r border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="flex h-16 items-center px-5">
          <Logo href="/" />
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-2">
          <p className="px-3 pb-2 text-xs font-medium text-muted">{areaLabel}</p>
          {links}
        </div>
        <UserBlock onSignOut={signOut} />
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-mist/90 px-4 backdrop-blur lg:hidden">
          <Logo href="/" />
          <div className="flex items-center gap-1">
            {showNotifications && (
              <Link href="/portal/notifications" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} className="relative rounded-field p-2 hover:bg-water">
                <Bell className="size-5" />
                {unreadCount > 0 && <span className="absolute right-1 top-1 size-2 rounded-full bg-magenta" aria-hidden />}
              </Link>
            )}
            <button className="rounded-field p-2 hover:bg-water" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((o) => !o)}>
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </header>
        {open && (
          <div className="border-b border-line bg-white px-3 py-3 lg:hidden">
            {links}
            <div className="mt-3 border-t border-line pt-2"><UserBlock onSignOut={signOut} /></div>
          </div>
        )}

        <main id="main" className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
          {isLoading ? (
            <div className="flex justify-center py-24"><Spinner className="size-7" /></div>
          ) : denied ? (
            <div className="max-w-lg py-10">
              <h1 className="text-3xl font-bold">You do not have access to this page</h1>
              <p className="mt-2 text-muted">Your role ({user?.role.name.toLowerCase().replace(/_/g, ' ')}) does not include this area. Ask a super admin if you need it.</p>
              <Link href={nav[0].href} className="mt-6 inline-block font-medium text-shoal-dark underline underline-offset-2">Back to {nav[0].label.toLowerCase()}</Link>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}

function UserBlock({ onSignOut }: { onSignOut: () => void }) {
  const { user } = useSession();
  if (!user) return null;
  return (
    <div className="flex items-center gap-3 border-t border-line px-4 py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-abyss text-xs font-semibold text-white" aria-hidden>
        {initials(user.firstName, user.lastName)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user.firstName} {user.lastName}</p>
        <p className="truncate text-xs text-muted">{user.email}</p>
      </div>
      <button onClick={onSignOut} className="rounded-field p-2 text-muted hover:bg-water hover:text-abyss" aria-label="Sign out">
        <LogOut className="size-4" />
      </button>
    </div>
  );
}
