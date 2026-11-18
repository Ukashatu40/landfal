'use client';

import {
  Contact,
  CreditCard,
  FileCheck2,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Newspaper,
  School,
  Award,
  BookOpen,
} from 'lucide-react';
import { AppShell, type NavItem } from '@/components/app/shell';
import type { Role } from '@/lib/api/types';

const ALL_ADMIN: Role[] = ['SUPER_ADMIN', 'ADMIN'];
const REVIEW: Role[] = [...ALL_ADMIN, 'APPLICATION_MANAGER'];
const FINANCE: Role[] = [...ALL_ADMIN, 'FINANCE_ADMIN'];
const CONTENT: Role[] = [...ALL_ADMIN, 'CONTENT_ADMIN'];

const NAV: NavItem[] = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/applications', label: 'Applications', icon: GraduationCap, roles: REVIEW },
  { href: '/admin/documents', label: 'Document review', icon: FileCheck2, roles: REVIEW },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard, roles: FINANCE },
  { href: '/admin/schools', label: 'Schools', icon: School, roles: CONTENT },
  { href: '/admin/programs', label: 'Programs', icon: BookOpen, roles: CONTENT },
  { href: '/admin/scholarships', label: 'Scholarships', icon: Award, roles: CONTENT },
  { href: '/admin/journal', label: 'Journal', icon: Newspaper, roles: CONTENT },
  { href: '/admin/announcements', label: 'Announcements', icon: Megaphone, roles: ALL_ADMIN },
  { href: '/admin/users', label: 'People', icon: Contact, roles: ALL_ADMIN },
];


export function AdminNav({ children }: { children: React.ReactNode }) {
  return <AppShell nav={NAV} areaLabel="Admin console">{children}</AppShell>;
}
