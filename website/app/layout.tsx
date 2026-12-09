import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/space-grotesk';
import './globals.css';
import './tide.css';
import './orbit.css';
import './voyage.css';
import './flight.css';

export const metadata: Metadata = {
  title: 'Orla Browser — A browser with room for each project',
  description: 'A Windows browser with project workspaces, split view and native page tools. Explore the interactive demo.',
  other: { 'page-type': 'software', 'site-kind': 'software' },
  openGraph: {
    title: 'Orla Browser — A browser with room for each project',
    description: 'Organize tabs by project, compare pages side by side, and capture what’s on screen.',
    type: 'website',
    locale: 'en_US',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" data-type="software"><body>{children}</body></html>;
}
