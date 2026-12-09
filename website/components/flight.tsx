'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

const status = ['Surveying geometry', 'Reading surface', 'Calibrating light'];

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
      <circle cx="110" cy="110" r="77"/><circle cx="110" cy="110" r="91" strokeDasharray="1 5"/>
      <path d="M141 62a57 57 0 1 0 0 96M131 82a34 34 0 1 0 0 56M151 110h30"/>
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
