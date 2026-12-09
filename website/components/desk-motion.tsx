'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { fieldNotes, OrlaFeatureScene } from './orla-feature-scenes';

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

export function DeskTour() {
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const plate = useRef<HTMLElement>(null);

  useEffect(() => {
    const wide = matchMedia('(min-width: 901px)');
    const observer = new IntersectionObserver((entries) => {
      if (!wide.matches) return;
      const entry = entries.find((item) => item.isIntersecting);
      if (entry) setActive(Number((entry.target as HTMLElement).dataset.chapter));
    }, { rootMargin: '-42% 0px -42% 0px' });
    items.current.forEach((item) => { if (item) observer.observe(item); });
    return () => observer.disconnect();
  }, []);

  function select(index: number, source: 'arrow' | 'chapter') {
    const next = Math.min(fieldNotes.length - 1, Math.max(0, index));
    setActive(next);
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    if (source === 'arrow' && matchMedia('(min-width: 901px)').matches) {
      items.current[next]?.scrollIntoView({ block: 'center', behavior });
    }
    if (source === 'chapter' && !matchMedia('(min-width: 901px)').matches) {
      plate.current?.scrollIntoView({ block: 'start', behavior });
    }
  }

  return <div className="desk-tour">
    <div className="desk-stage">
      <figure ref={plate} className="desk-plate" id="desk-feature-preview">
        <figcaption><span>Orla / Product walkthrough</span><span>0{active + 1} / 0{fieldNotes.length}</span></figcaption>
        <OrlaFeatureScene key={active} index={active} active />
        <div className="desk-stage-bottom">
          <span aria-live="polite">{fieldNotes[active].name}</span>
          <div>
            <button type="button" onClick={() => select(active - 1, 'arrow')} disabled={active === 0} aria-label="Previous feature"><ChevronLeft size={17} /></button>
            <button type="button" onClick={() => select(active + 1, 'arrow')} disabled={active === fieldNotes.length - 1} aria-label="Next feature"><ChevronRight size={17} /></button>
          </div>
        </div>
      </figure>
    </div>
    <ol className="desk-steps">
      {fieldNotes.map((note, index) => <li key={note.name} ref={(node) => { items.current[index] = node; }} data-chapter={index}>
        <button aria-controls="desk-feature-preview" aria-current={active === index ? 'step' : undefined} type="button" onClick={() => select(index, 'chapter')}>
          <span className="desk-index">0{index + 1}</span><span><strong>{note.name}</strong><span>{note.summary}</span></span>
        </button>
      </li>)}
    </ol>
  </div>;
}
