'use client';

import { Bell, CreditCard, FileText, GraduationCap, LayoutDashboard, MessageSquareQuote, UserRound } from 'lucide-react';
import { AppShell, type NavItem } from '@/components/app/shell';
import { VerifyBanner } from '@/components/app/verify-banner';

const NAV: NavItem[] = [
  { href: '/portal', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/portal/applications', label: 'Applications', icon: GraduationCap },
  { href: '/portal/documents', label: 'Documents', icon: FileText },
  { href: '/portal/payments', label: 'Payments', icon: CreditCard },
  { href: '/portal/recommendations', label: 'Recommendations', icon: MessageSquareQuote },
  { href: '/portal/notifications', label: 'Notifications', icon: Bell },
  { href: '/portal/profile', label: 'Profile', icon: UserRound },
];

export function PortalNav({ children }: { children: React.ReactNode }) {
  return (
    <AppShell nav={NAV} areaLabel="Student portal" showNotifications>
      <VerifyBanner />
      {children}
    </AppShell>
  );
}
