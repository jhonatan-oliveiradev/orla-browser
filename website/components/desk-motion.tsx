'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Link2, Pause, Play } from 'lucide-react';

export function DeskMobileMenu({ links }: { links: ReadonlyArray<readonly [string, string]> }) {
  const menu = useRef<HTMLDetailsElement>(null);
  return <details className="desk-mobile-nav" ref={menu} onKeyDown={(event) => {
    if (event.key === 'Escape' && menu.current?.open) {
      menu.current.open = false;
      menu.current.querySelector('summary')?.focus();
    }
  }}>
    <summary>Menu</summary>
    <nav aria-label="Mobile navigation">{links.map(([href, label]) =>
      <a key={href} href={href} onClick={() => { if (menu.current) menu.current.open = false; }}>{label}</a>
    )}</nav>
  </details>;
}

/* The product film plays muted while it is on screen, with a pause button instead of native controls. */
export function DeskFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const paused = useRef(false);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches) paused.current = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !paused.current) { el.preload = 'auto'; el.play().catch(() => setPlaying(false)); }
      else if (!entry.isIntersecting) el.pause();
    }, { threshold: .4 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function toggle() {
    const el = video.current;
    if (!el) return;
    if (el.paused) { paused.current = false; el.play().catch(() => setPlaying(false)); }
    else { paused.current = true; el.pause(); }
  }

  return <figure className="desk-film">
    <video ref={video} aria-label="Orla product film, 15 seconds, no audio" muted loop playsInline preload="none" poster="/orla-assembly/orla-reel-poster.webp" width="1280" height="720" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}>
      <source src="/orla-assembly/orla-reel.webm" type="video/webm" /><source src="/orla-assembly/orla-reel.mp4" type="video/mp4" />
    </video>
    <button type="button" className="desk-film-toggle" onClick={toggle} aria-label={playing ? "Pause the film" : "Play the film"}>{playing ? <Pause size={15} /> : <Play size={15} />}{playing ? 'Pause' : 'Play'}</button>
    <figcaption>Make Room · 15 seconds · No audio</figcaption>
  </figure>;
}

/* On a phone, offer the page link for later instead of a Windows installer. */
export function DeskCopyLink() {
  const [done, setDone] = useState<'idle' | 'copied' | 'failed'>('idle');
  async function share() {
    const url = location.origin + location.pathname + '#download';
    try {
      if (navigator.share) { await navigator.share({ title: 'Orla Browser for Windows', url }); return; }
      await navigator.clipboard.writeText(url);
      setDone('copied');
    } catch (error) {
      if ((error as DOMException)?.name !== 'AbortError') setDone('failed');
    }
  }
  return <button type="button" className="desk-button desk-copy-link" onClick={share}>
    {done === 'copied' ? <Check size={16} /> : <Link2 size={16} />}
    {done === 'copied' ? 'Link copied' : done === 'failed' ? 'Copy failed, use the address bar' : 'Send the link to my PC'}
  </button>;
}
