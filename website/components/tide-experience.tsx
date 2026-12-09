'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export function TideExperience({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = scope.current;
    const portal = root?.querySelector<HTMLElement>('[data-tide-portal]');
    const shade = root?.querySelector<HTMLElement>('[data-tide-shade]');
    const badge = root?.querySelector<HTMLElement>('[data-tide-opening-mark]');
    const glass = root?.querySelector<HTMLElement>('.tide-glass');
    const intro = root?.querySelector<HTMLElement>('[data-tide-intro]');
    const shards = badge?.querySelectorAll('path') ?? [];
    const tracks = shade?.querySelectorAll('i') ?? [];
    const skip = root?.querySelector<HTMLButtonElement>('[data-tide-skip]');
    if (!root || !portal || !shade || !badge || !glass || !intro || !skip) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const nav = Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-chapter-link]'));
    const chapterIds = ['inicio', 'demo', 'recursos', 'baixar'];
    const ids = chapterIds.map(id => root.querySelector<HTMLElement>('#' + id));
    const doc = document.documentElement;
    let frame = 0;
    let replayFrame = 0;
    let opening: gsap.core.Timeline | null = null;
    const progress = () => {
      frame = 0;
      const max = Math.max(1, doc.scrollHeight - innerHeight);
      root.style.setProperty('--tide-progress', String(Math.max(0, Math.min(1, scrollY / max))));
      const valid = ids.filter((el): el is HTMLElement => !!el && el.getBoundingClientRect().top < innerHeight * .42);
      const active = valid.at(-1)?.id ?? 'inicio';
      nav.forEach(a => {
        if (a.hash === '#' + active) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(progress); };
    const focusHero = () => root.querySelector<HTMLElement>('#hero-title')?.focus({ preventScroll: true });
    const reset = () => {
      opening?.kill();
      opening = null;
      root.removeAttribute('data-opening');
      gsap.set([portal, shade, badge, glass, intro,...Array.from(shards),...Array.from(tracks)], { clearProps: 'transform,opacity,visibility,clipPath' });
    };
    const stopForInput = (event: KeyboardEvent) => {
      if (opening && event.key === 'Escape') { reset(); focusHero(); }
      if (opening && ['PageDown','PageUp','ArrowDown','ArrowUp','Home','End'].includes(event.key)) reset();
      if (opening && event.key === 'Tab' && !event.shiftKey && document.activeElement !== skip) {
        reset();
      }
    };
    const start = (replay = false) => {
      reset();
      if (reduced.matches || !replay && (!!location.hash || scrollY > 15)) return;
      if (!replay) {
        try {
          if (sessionStorage.getItem('orla-voyage-v1')) return;
          sessionStorage.setItem('orla-voyage-v1', 'played');
        } catch {}
      }
      const r = portal.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const mobile = innerWidth < 780;
      root.dataset.opening = 'true';
      gsap.set(portal, {
        x: innerWidth / 2 - r.left - r.width / 2, y: innerHeight * .48 - r.top - r.height / 2,
        scale: Math.min(.48, 245 / r.width), clipPath: 'inset(4% round 48%)',
      });
      gsap.set(intro, { opacity: 0, y: 14 });
      gsap.set(shade, { opacity: 1 });
      gsap.set(badge, { opacity: 1 });
      gsap.set(glass, { opacity: 0 });
      gsap.set(shards, { x: (i: number)=>[-72,56,49][i]??0, y: (i:number)=>[-40,60,-43][i]??0,
         rotation: (i:number)=>[-45,28,43][i]??0, opacity:.25, transformOrigin:'50% 50%' });
      gsap.set(tracks, { opacity: 0 });
      opening = gsap.timeline({ defaults: { ease: 'power3.inOut' }, onComplete() {
        reset();
        if (replay) window.scrollTo({top:0,behavior:'instant'});
      } });
      opening
        .to(tracks, { opacity:.6, stagger:.09, duration:mobile?.22:.47, ease:'power2.out' },0)
        .to(shards, { x:0,y:0,rotation:0,opacity:1,stagger:.065,duration:mobile?.25:.51 },0)
        .to(portal, { x: 0, y: 0, scale: 1, clipPath: 'inset(0% round 0px)', duration: mobile ? .68 : 1.13 }, mobile ? .22 : .55)
        .to(badge, { opacity: 0, duration: .29 }, mobile ? .35 : .86)
        .to(glass, { opacity: 1, duration: .42 }, mobile ? .40 : .94)
        .to(shade, { opacity: 0, duration: mobile ? .41 : .68 }, mobile ? .30 : .76)
        .to(intro, { opacity: 1, y: 0, duration: mobile ? .39 : .61, ease: 'power2.out' }, mobile ? .42 : .95);
    };
    const replay = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest('[data-tide-replay]');
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      history.replaceState(null, '', '#inicio');
      window.scrollTo({ top: 0, behavior: 'instant' });
      focusHero();
      cancelAnimationFrame(replayFrame);
      replayFrame=requestAnimationFrame(()=>{window.scrollTo({top:0,behavior:'instant'});start(true);});
    };
    const onSkip = () => { reset(); focusHero(); };
    const onReduce = () => { if (reduced.matches) reset(); };
    const interrupt = () => { if (opening) reset(); };
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const one = root.querySelectorAll<SVGPathElement>('[data-sigil="opening"] path');
      const last = root.querySelectorAll<SVGPathElement>('[data-sigil="closing"] path');
      const explode = {
        x: (i: number) => [82, -63, 38][i] ?? 0,
        y: (i: number) => [-44, 51, 31][i] ?? 0,
        rotation: (i: number) => [28, -31, 19][i] ?? 0,
        opacity: .32,
        transformOrigin: '50% 50%',
        ease: 'none',
      };
      gsap.to(one, { ...explode, scrollTrigger: { trigger: '#inicio', start: 'top top', end: 'bottom 23%', scrub: .5 } });
      gsap.fromTo(last, explode, {
        x: 0, y: 0, rotation: 0, opacity: 1, ease: 'none',
        scrollTrigger: { trigger: '[data-tide-final]', start: 'top 96%', end: 'top 58%', scrub: .5 },
      });
      gsap.fromTo('[data-tide-demo]', { y: 24, opacity: .72 }, {
        y: 0, opacity: 1, duration: .7, ease: 'power3.out',
        scrollTrigger: { trigger: '[data-tide-demo]', start: 'top 93%', once: true },
      });
    });
    root.addEventListener('click', replay);
    skip.addEventListener('click', onSkip);
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('wheel', interrupt, { passive: true });
    window.addEventListener('touchmove', interrupt, { passive: true });
    window.addEventListener('resize', queue, { passive: true });
    window.addEventListener('keydown', stopForInput);
    reduced.addEventListener('change', onReduce);
    progress();
    start();
    return () => {
      root.removeEventListener('click', replay);
      skip.removeEventListener('click', onSkip);
      window.removeEventListener('scroll', queue);
      window.removeEventListener('wheel', interrupt);
      window.removeEventListener('touchmove', interrupt);
      window.removeEventListener('resize', queue);
      window.removeEventListener('keydown', stopForInput);
      reduced.removeEventListener('change', onReduce);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(replayFrame);
      reset();
      mm.revert();
    };
  }, []);

  return (
    <div className="tide-site" ref={scope}>
      <div className="tide-veil" data-tide-shade aria-hidden="true"><div className="launch-grid"><i/><i/><i/><b>ORLA / DEPARTURE</b></div></div>
      <button className="tide-skip" data-tide-skip type="button">Skip opening <kbd>Esc</kbd></button>
      {children}
    </div>
  );
}
