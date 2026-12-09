'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { fieldNotes, OrlaFeatureScene } from './orla-feature-scenes';

const endings = ['each project.', 'a second page.', 'your open tabs.'];
const threshold = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const MotionContext = createContext({ paused: false, toggle: () => {} });

export function DeskMotion({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false);
  return <MotionContext.Provider value={{ paused, toggle: () => setPaused((value) => !value) }}>{children}</MotionContext.Provider>;
}

export function DeskMotionToggle() {
  const { paused, toggle } = useContext(MotionContext);
  return <button className="desk-motion-toggle" type="button" onClick={toggle} aria-label={paused ? 'Resume ambient motion' : 'Pause ambient motion'} title={paused ? 'Resume ambient motion' : 'Pause ambient motion'}>{paused ? <Play size={15} /> : <Pause size={15} />}</button>;
}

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

export function DeskHeadline() {
  const { paused } = useContext(MotionContext);
  const [slide, setSlide] = useState(0);
  const line = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (paused) return;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = true;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    if (line.current) observer.observe(line.current);
    const timer = window.setInterval(() => {
      if (visible && !document.hidden && !mq.matches) setSlide((value) => (value + 1) % endings.length);
    }, 3500);
    return () => { window.clearInterval(timer); observer.disconnect(); };
  }, [paused]);

  return <h1 id="desk-title">
    <span className="desk-sr">A browser with room for each project.</span>
    <span aria-hidden="true" className="desk-title-line">A browser with room</span>
    <span aria-hidden="true" className="desk-title-slot" ref={line}>
      <span key={slide} className="desk-title-line desk-title-change">for {endings[slide]}<i /></span>
    </span>
  </h1>;
}

export function DeskField({ variant = 'hero' }: { variant?: 'hero' | 'download' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { paused } = useContext(MotionContext);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d', { alpha: true });
    if (!canvas || !ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, time = -100, inView = false, width = 1, height = 1;
    let image = ctx.createImageData(1, 1);

    function draw(now: number) {
      const t = motion.matches ? 0 : now * .00025;
      const pixels = image.data;
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const bend = .23 + .14 * Math.sin(4.5 * u + t) + .07 * Math.cos(9 * u - t);
        const phase = 4 * Math.sin(5 * u - t);
        for (let y = 0; y < height; y++) {
          const v = y / height;
          const fold = Math.exp(-Math.pow((v - bend) / .24, 2));
          const band = .45 + .55 * Math.cos(27 * (v - bend) + phase);
          const edge = Math.max(0, 1 - Math.hypot((u - .7) * 1.15, (v - .28) * 1.35));
          const level = Math.max(0, Math.min(1, fold * band * edge * (variant === 'hero' ? .87 : .48)));
          const i = (y * width + x) * 4;
          pixels[i] = 80; pixels[i + 1] = 141; pixels[i + 2] = 150;
          pixels[i + 3] = level * 16 > threshold[(y & 3) * 4 + (x & 3)] + .45 ? Math.round(230 * level) : 0;
        }
      }
      ctx!.putImageData(image, 0, 0);
    }

    function schedule() {
      if (!frame && inView && !document.hidden && !motion.matches && !paused) frame = requestAnimationFrame(tick);
    }
    function tick(now: number) {
      frame = 0;
      if (!inView || document.hidden || motion.matches || paused) return;
      if (now - time >= 48) { draw(now); time = now; }
      schedule();
    }
    function resize() {
      width = canvas!.width = Math.min(420, Math.max(1, Math.round(canvas!.clientWidth / 4)));
      height = canvas!.height = Math.min(240, Math.max(1, Math.round(canvas!.clientHeight / 4)));
      image = ctx!.createImageData(width, height);
      draw(performance.now());
    }
    const size = new ResizeObserver(resize);
    size.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) { cancelAnimationFrame(frame); frame = 0; }
      else schedule();
    });
    intersection.observe(canvas);
    function sync() { cancelAnimationFrame(frame); frame = 0; if (inView && !document.hidden) { draw(performance.now()); schedule(); } }
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    resize();
    return () => {
      cancelAnimationFrame(frame);
      intersection.disconnect(); size.disconnect();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [variant, paused]);

  return <canvas className="desk-field" aria-hidden="true" ref={ref} />;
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
