'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

const status = ['Surveying geometry', 'Reading surface', 'Opening the horizon'];

export function Flight({children}: {children: ReactNode}) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [opening,setOpening] = useState(false);
  const [stage,setStage] = useState(0);
  const [still,setStill] = useState(false);
  const [ready,setReady] = useState(false);
  const api = useRef<{skip():void; replay():void; destroy():void; setStill(value:boolean):void}|null>(null);
  useEffect(()=>{
    const scope=root.current, surface=canvas.current;
    if(!scope||!surface) return;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let alive=true;
    let generation=0;
    const launch=async()=>{
      const version=++generation;
      api.current?.destroy();
      api.current=null;
      setStill(false);
      if(reduced.matches){setOpening(false);setReady(false);return;}
      try {
        const {createFlight}=await import('./flight-renderer');
        if(!alive||version!==generation||reduced.matches)return;
        api.current=createFlight(scope,surface,{
          onOpening:setOpening,onStage:setStage,onReady:setReady,
          onLost:()=>{setReady(false);setOpening(false);},
        });
      } catch { if(alive&&version===generation){setOpening(false);setReady(false);} }
    };
    void launch();
    reduced.addEventListener('change',launch);
    const interrupt=(e:KeyboardEvent)=>{
      if(['Escape','PageDown','PageUp','Home','End','ArrowDown','ArrowUp'].includes(e.key))api.current?.skip();
    };
    const replay=(e:MouseEvent)=>{
      if(!(e.target instanceof Element)||!e.target.closest('[data-flight-replay]')||!api.current||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
      e.preventDefault(); history.replaceState(null,'','#inicio');
      window.scrollTo({top:0,behavior:'instant'});
      scope.querySelector<HTMLElement>('#hero-title')?.focus({preventScroll:true});
      setStill(false);api.current.setStill(false);api.current.replay();
    };
    scope.addEventListener('click',replay);
    window.addEventListener('keydown',interrupt);
    return ()=>{alive=false;reduced.removeEventListener('change',launch);scope.removeEventListener('click',replay);window.removeEventListener('keydown',interrupt);api.current?.destroy();api.current=null;};
  },[]);
  return <div className="flight" ref={root} data-rendered={ready} data-opening={opening}>
    <div className="flight-fallback" aria-hidden="true"><div/><svg viewBox="0 0 220 220">
      <defs>
        <radialGradient id="orla-static-accretion">
          <stop offset=".34" stopColor="#05080c"/><stop offset=".44" stopColor="#ec9e58"/><stop offset=".54" stopColor="#9a4620"/><stop offset="1" stopColor="#381d14" stopOpacity="0"/>
        </radialGradient>
        <linearGradient id="orla-static-photons">
          <stop stopColor="#632514"/><stop offset=".48" stopColor="#f0ab65"/><stop offset=".8" stopColor="#fff2d4"/><stop offset="1" stopColor="#8c3e23"/>
        </linearGradient>
      </defs>
      <g transform="rotate(-13 110 110)" stroke="none">
        <ellipse cx="110" cy="112" rx="108" ry="30" fill="url(#orla-static-accretion)"/>
        <circle cx="110" cy="108" r="49" fill="#030507"/>
        <path d="M60 108a50 50 0 0 1 100 0" fill="none" stroke="url(#orla-static-photons)" strokeWidth="2"/>
        <path d="M20 113Q108 159 200 113Q117 140 20 113Z" fill="url(#orla-static-photons)"/>
      </g>
    </svg></div>
    <canvas ref={canvas} className="flight-canvas" aria-hidden="true"/>
    {children}
    {ready&&!opening&&<button type="button" className="flight-motion" aria-pressed={still} onClick={()=>{api.current?.setStill(!still);setStill(!still);}}>{still?'Resume motion':'Pause motion'}</button>}
    {opening&&<div className="flight-scan">
      <div className="flight-scan-frame" aria-hidden="true"><i/><i/><i/><i/><span/></div>
      <p aria-hidden="true"><span>ORLA / OPTICS</span><span>0{stage+1} &nbsp; {status[stage]}</span></p>
      <button type="button" className="flight-skip" onClick={()=>{api.current?.skip();root.current?.querySelector<HTMLElement>('#hero-title')?.focus({preventScroll:true});}}>Skip opening <span aria-hidden="true">↵</span></button>
    </div>}
  </div>;
}
