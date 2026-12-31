import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { siteUrl } from '../lib/site';
import './globals.css';

const title = 'Orla Browser — A browser with room for each project';
const description = 'A Windows browser with project workspaces, split view and native page tools. Look inside before you install.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: {
    title,
    description: 'Organize tabs by project, compare pages side by side, and capture what’s on screen.',
    type: 'website',
    locale: 'en_US',
    siteName: 'Orla Browser',
  },
  twitter: { card: 'summary_large_image', title, description },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
