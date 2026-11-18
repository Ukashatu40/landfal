import type { Metadata } from 'next';
import { PortalNav } from './portal-nav';

export const metadata: Metadata = { robots: { index: false } };

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <PortalNav>{children}</PortalNav>;
}
