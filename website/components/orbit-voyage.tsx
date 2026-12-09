'use client';

import { ArrowDownRight, ArrowUpRight, Blend, Code2, Columns2, Layers2, LocateFixed, RotateCcw } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const stops = [
  { id:'spaces', label:'Workspaces', title:'A place for every orbit.', body:'Keep client work, research and everything else in separate spaces. Switch projects without rebuilding your tabs.', icon: Layers2, mode:'espacos', tint:'#86def6' },
  { id:'split', label:'Split view', title:'Keep both in view.', body:'Read on one side, write on the other. Drag the divider until both pages have the space they need.', icon:Columns2, mode:'dividir', tint:'#a1afff' },
  { id:'capture', label:'Capture & color', title:'Bring that detail with you.', body:'Capture the visible area or the whole page. Pick a color and copy the value as HEX, RGB, HSL or OKLCH.', icon:Blend, mode:'capturas', tint:'#f5bb93' },
  { id:'sessions', label:'Sessions', title:'Return to the exact thread.', body:'Save open tabs, pinned references and notes as a session. Reopen the group when your project calls for it again.', icon:RotateCcw, tint:'#8be2c0' },
  { id:'tools', label:'Developer tools', title:'Look beneath the surface.', body:'Inspect the page without leaving your window. Search your tabs and references instead of hunting through another menu.', icon:Code2, tint:'#ddadf8' },
] as const;

type Stop=typeof stops[number];
const step=(n:number)=>String(n+1).padStart(2,'0');

function Projection({s, split, onSplit}: {s:Stop; split:number; onSplit:(n:number)=>void}) {
  const [space,setSpace]=useState(0);
  const [color,setColor]=useState('#F5BB93');
  return (
    <div className={'voyage-projection voyage-projection--'+s.id}>
      <div className="voyage-projection-bar" aria-hidden="true"><i/><i/><i/><span>ORLA / {s.label}</span></div>
      {s.id==='spaces'&&<div className="voyage-spaces">
        {['Studio','Fieldwork'].map((name,i)=><button key={name} type="button" aria-pressed={space===i} onClick={()=>setSpace(i)}>
          <span>{step(i)} / {space===i?'ACTIVE SPACE':'SAVED SPACE'}</span><strong>{name}</strong><i/><i/><i/>
        </button>)}
      </div>}
      {s.id==='split'&&<div className="voyage-split">
        <div className="voyage-panes" aria-hidden="true" style={{gridTemplateColumns:`minmax(0,${split}fr) minmax(0,${100-split}fr)`}}>
          <div><span>REFERENCE</span><i/><i/><i/></div><div><span>FIELD NOTES</span><i/><i/></div>
        </div>
        <label>Split ratio <input aria-label="Preview split ratio" type="range" min={30} max={70} value={split} onChange={e=>onSplit(Number(e.target.value))}/><output>{split} / {100-split}</output></label>
      </div>}
      {s.id==='capture'&&<div className="voyage-colors">
        <div className="voyage-sample" aria-hidden="true" style={{'--swatch':color} as React.CSSProperties}><LocateFixed size={34}/><span>01 / PIXEL SAMPLE</span></div>
        <div><output aria-label="Selected color">{color}</output>
          {['#F5BB93','#D19890','#825D89'].map(hex=><button key={hex} type="button" aria-label={'Sample '+hex} aria-pressed={hex===color} style={{background:hex}} onClick={()=>setColor(hex)}/>)}
        </div>
      </div>}
      {s.id==='sessions'&&<div className="voyage-sessions" aria-hidden="true">
        <div><RotateCcw size={17}/> Studio review <span>4 tabs</span></div><div><RotateCcw size={17}/> Fieldwork <span>6 tabs</span></div><div><RotateCcw size={17}/> Reading list <span>3 tabs</span></div>
      </div>}
      {s.id==='tools'&&<div className="voyage-code" aria-hidden="true">
        <span>ELEMENTS / STYLES</span>
        <code><b>.workspace</b> &#123;<br />&nbsp;&nbsp;display: grid;<br />&nbsp;&nbsp;gap: 1rem;<br />&#125;</code>
      </div>}
    </div>
  );
}

export function OrbitVoyage() {
  const scope=useRef<HTMLElement>(null);
  const range=useRef<ScrollTrigger|null>(null);
  const viewport=useRef<HTMLDivElement>(null);
  const initial=useRef(0);
  const [active,setActive]=useState(0);
  const [ratio,setRatio]=useState(55);
  const s=stops[active];
  useLayoutEffect(()=>{
    const el=scope.current;
    if(!el) return;
    gsap.registerPlugin(ScrollTrigger);
    const motion=gsap.matchMedia(el);
    motion.add('(min-width: 890px) and (prefers-reduced-motion: no-preference)',()=>{
      el.dataset.voyageEnhanced='true';
      const trigger=ScrollTrigger.create({
        trigger:el,start:'top 72px',end:'bottom bottom',
        onUpdate:({progress})=>{
          const position=progress*(stops.length-.0001);
          const next=Math.min(stops.length-1,Math.floor(position));
          el.style.setProperty('--scene-progress',String(position-next));
          el.style.setProperty('--flight-progress',String(progress));
          if(initial.current!==next){initial.current=next;setActive(next);}
        },
      });
      range.current=trigger;
      return ()=>{
        range.current=null;
        trigger.kill();
        delete el.dataset.voyageEnhanced;
        el.style.removeProperty('--scene-progress');
        el.style.removeProperty('--flight-progress');
      };
    });
    return ()=>motion.revert();
  },[]);

  function jump(index:number){
    const t=range.current;
    if(!t) return;
    const mark=t.start+(t.end-t.start)*(index+.17)/stops.length;
    window.scrollTo({top:mark,behavior:'instant'});
  }
  function aim(e:PointerEvent<HTMLDivElement>){
    const box=e.currentTarget.getBoundingClientRect();
    viewport.current?.style.setProperty('--look-x',String((e.clientX-box.left)/box.width-.5));
    viewport.current?.style.setProperty('--look-y',String((e.clientY-box.top)/box.height-.5));
  }
  function reset(){
    viewport.current?.style.setProperty('--look-x','0');
    viewport.current?.style.setProperty('--look-y','0');
  }
  return (
    <section id="recursos" ref={scope} className="voyage" aria-labelledby="voyage-title">
      <div className="tide-shell voyage-static">
        <p className="tide-kicker"><i/> 03 / Field guide</p>
        <h2 id="voyage-title">Five stops <em>in orbit.</em></h2>
        <p>A closer look at the tools inside Orla.</p>
        <ol>{stops.map((stop,i)=><li key={stop.id}>
          <span>/{step(i)}</span><div><h3>{stop.label}</h3><p>{stop.body}</p></div>
        </li>)}</ol>
      </div>
      <div className="tide-shell voyage-flight">
        <div className="voyage-heading">
          <div><p className="tide-kicker"><i/> 03 / Field guide</p><h2>Five stops <em>in orbit.</em></h2></div>
          <a href="#baixar">Skip to download <ArrowDownRight size={15}/></a>
        </div>
        <div className="voyage-grid">
          <nav aria-label="Feature chapters" className="voyage-rail">
            {stops.map((stop,i)=><button type="button" key={stop.id} onClick={()=>jump(i)} aria-current={active===i?'step':undefined}><span>{step(i)}</span>{stop.label}</button>)}
          </nav>
          <div className="voyage-main" ref={viewport} onPointerMove={aim} onPointerLeave={reset} style={{'--scene-color':s.tint} as React.CSSProperties}>
            <div className="voyage-shadow" aria-hidden="true"/>
            <article className="voyage-cut" key={s.id} data-active-shot={s.id}>
              <div className="voyage-caption"><div><span>{step(active)} / 05</span><h3>{s.title}</h3><p>{s.body}</p></div><s.icon size={28} strokeWidth={1.4} aria-hidden="true"/></div>
              <Projection s={s} split={ratio} onSplit={setRatio}/>
              {'mode' in s&&<a className="voyage-detail" href={'#mode-'+s.mode}>Try it in the demo <ArrowUpRight size={15}/></a>}
            </article>
          </div>
        </div>
        <div className="voyage-meter" aria-hidden="true"><span>SCROLL TO ADVANCE</span><i/><b>{step(active)} / 05</b></div>
      </div>
    </section>
  );
}
