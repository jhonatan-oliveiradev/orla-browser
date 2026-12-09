import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/space-grotesk';
import './globals.css';
import './tide.css';
import './orbit.css';
import './voyage.css';
import './flight.css';

export const metadata: Metadata = {
  title: 'Orla Browser — Your tabs, in orbit',
  description: 'A Windows browser with project workspaces, split view and native page tools. Explore the interactive demo.',
  other: { 'page-type': 'software', 'site-kind': 'software' },
  openGraph: {
    title: 'Orla Browser — Your tabs, in orbit',
    description: 'A Windows browser with a space for every project.',
    type: 'website',
    locale: 'en_US',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" data-type="software"><body>{children}</body></html>;
}
