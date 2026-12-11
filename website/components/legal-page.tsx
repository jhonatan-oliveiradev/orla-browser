import type { Metadata } from 'next';
import Link from 'next/link';
import { legalContact, legalController, legalPages, type LegalPageId } from './legal-copy';
import styles from './legal-page.module.css';

export function legalMetadata(id: LegalPageId): Metadata {
  const page = legalPages[id];
  return { title: `${page.title} | Orla Browser`, description: page.intro, openGraph: { title: `${page.title} | Orla Browser`, description: page.intro, type: 'website' } };
}

export function LegalPage({ id }: { id: LegalPageId }) {
  const page = legalPages[id];
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link href="/">← Orla Browser</Link>
        <nav aria-label="Legal information">{Object.entries(legalPages).map(([key, item]) => (
          <Link key={key} href={item.href} aria-current={key === id ? 'page' : undefined}>{item.label}</Link>
        ))}</nav>
      </header>
      <main className={styles.main}>
        <p className={styles.eyebrow}>NX Studio / Orla Browser</p>
        <h1>{page.title}</h1>
        <p className={styles.intro}>{page.intro}</p>
        {id === 'privacy' && <p><strong>Data controller:</strong> {legalController}. For privacy requests, use the <a href={legalContact}>ENEX contact page</a>.</p>}
        {page.sections.map(([title, body]) => <section key={title}><h2>{title}</h2><p>{body}</p></section>)}
        {id === 'privacy' && <ul>
          <li><a href="https://privacy.microsoft.com/en-us/privacystatement">Microsoft Privacy Statement</a></li>
          <li><a href="https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/data-privacy">Data and privacy in WebView2</a></li>
          <li><a href="https://learn.microsoft.com/en-us/microsoft-edge/privacy-whitepaper/#microsoft-defender-smartscreen">Microsoft Defender SmartScreen</a></li>
          <li><Link href="/privacy/pt-br" lang="pt-BR">Política de privacidade em português</Link></li>
        </ul>}
      </main>
      <footer className={styles.footer}><a href={legalContact}>Contact NX Studio</a></footer>
    </div>
  );
}
