'use client';
import { useEffect, useRef } from 'react';

export function OrbitScene() {
  const view=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=view.current;
    const root=canvas?.closest('.tide-site');
    const hero=root?.querySelector<HTMLElement>('[data-sculpture="hero"]');
    const footer=root?.querySelector<HTMLElement>('[data-sculpture="footer"]');
    if(!canvas||!hero||!footer) return;
    const gate=matchMedia('(hover: hover) and (pointer: fine) and (min-width: 780px) and (prefers-reduced-motion: no-preference)');
    let dispose:(()=>void)|undefined, off=false, requested=false;
    const start=()=>{
      if(!gate.matches||requested) return;
      requested=true;
      void import('./orbit-renderer').then(m=>{
        if(!off&&gate.matches) dispose=m.connectOrbit(canvas,hero,footer,gate);
        else requested=false;
      }).catch(()=>{ /* The SVG emblem and starfield are always available. */ });
    };
    start();
    gate.addEventListener('change',start);
    return ()=>{
      off=true; gate.removeEventListener('change',start); dispose?.();
    };
  },[]);
  return <div className="orbit-environment" aria-hidden="true"><canvas className="orbit-canvas" ref={view}/></div>;
}
