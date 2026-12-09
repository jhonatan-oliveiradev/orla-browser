'use client';
import { useEffect, useRef, useState } from 'react';
import { fieldNotes, OrlaFeatureScene } from './orla-feature-scenes';

const labels=['Overview',...fieldNotes.map(s=>s.name),'Windows preview'];
const seen='orla-cupola-v2';
type Scene=ReturnType<typeof import('./orbital-journey-scene').mountJourney>;

export function OrbitalJourney({preview,downloadable}:{preview:string;downloadable:boolean}){
  const root=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),heading=useRef<HTMLHeadingElement>(null);
  const modal=useRef<HTMLDialogElement>(null),track=useRef<HTMLDivElement>(null),scene=useRef<Scene|null>(null);
  const [enhanced,setEnhanced]=useState(false),[active,setActive]=useState(0),[opening,setOpening]=useState(false),[panel,setPanel]=useState<number|null>(null),[sound,setSound]=useState(false);
  const focusAfterSkip=useRef(false);
  const audio=useRef<HTMLAudioElement|null>(null);
  const attemptedOpening=useRef(false);
  useEffect(()=>{
    if(['#demo','#baixar','#perguntas'].includes(location.hash)){
      location.replace('/details'+location.hash);return;
    }
    if(new URLSearchParams(location.search).get('view')==='static')return;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const data=matchMedia('(prefers-reduced-data: reduce)');
    let n=0;
    const apply=()=> {
      const seq=++n;
      scene.current?.dispose();scene.current=null;
      setOpening(false);setEnhanced(false);setActive(0);
      if(motion.matches||data.matches||(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData) return;
      let fly=!location.hash;
      try{fly=fly&&!sessionStorage.getItem(seen);}catch{}
      void import('./orbital-journey-scene').then(({mountJourney})=>{
        if(seq!==n||!root.current||!canvas.current||!track.current)return;
        scene.current=mountJourney(root.current,canvas.current,track.current,{
          onReady(){setEnhanced(true);},
          opening(value){
            setOpening(value);
            if(value)attemptedOpening.current=true;
            else if(attemptedOpening.current)try{sessionStorage.setItem(seen,'1');}catch{}
          },
          stage:setActive,
          lost(){setEnhanced(false);setOpening(false);setActive(0);},
        },fly);
      }).catch(()=>{if(seq===n){setEnhanced(false);setOpening(false);}});
    };
    apply();motion.addEventListener('change',apply);data.addEventListener('change',apply);
    return()=>{++n;motion.removeEventListener('change',apply);data.removeEventListener('change',apply);scene.current?.dispose();scene.current=null;};
  },[]);
  useEffect(()=>()=>{audio.current?.pause();},[]);
  useEffect(()=>{
    const el=modal.current;if(!el)return;
    if(panel!==null&&!el.open)el.showModal();
  },[panel]);
  const skip=()=>{focusAfterSkip.current=true;scene.current?.skip();};
  useEffect(()=>{
    if(!focusAfterSkip.current||opening||active!==0)return;
    const frame=requestAnimationFrame(()=>{
      heading.current?.focus({preventScroll:true});
      focusAfterSkip.current=false;
    });
    return()=>cancelAnimationFrame(frame);
  },[opening,active]);
  useEffect(()=>{
    if(!opening)return;
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();skip();}};
    window.addEventListener('keydown',escape);
    return()=>window.removeEventListener('keydown',escape);
  },[opening]);
  const replay=()=>{window.scrollTo({top:0,behavior:'instant'});scene.current?.replay();};
  const reset=()=>{focusAfterSkip.current=true;scene.current?.home();};
  async function toggleSound(){
    const player=audio.current??new Audio('/orla-cinema/sound/interstellar-odyssey.mp3');
    audio.current=player;player.preload='none';player.loop=true;player.volume=.34;
    if(!player.paused){player.pause();setSound(false);return;}
    try{await player.play();setSound(true);}catch{setSound(false);}
  }
  return <div className="journey" data-enhanced={enhanced} data-opening={opening} ref={root}>
    <canvas className="journey-canvas" aria-hidden ref={canvas}/>
    {opening&&<button type="button" className="journey-skip" onClick={skip}>Skip opening</button>}
    <header className="journey-header">
      <div><a className="journey-logo" href="#journey-hero" onClick={e=>{if(enhanced){e.preventDefault();reset();}}}>ORLA</a><p>Independent browser<br/>Windows preview</p></div>
      <div className="journey-manifest"><b>Orla for Windows</b><p>Workspaces, split view and tools built into the window.</p><a href="/details#demo">Demo <span className="journey-arrow" aria-hidden>↗</span></a> <a href="/details#baixar">Preview <span className="journey-arrow" aria-hidden>↗</span></a></div>
    </header>
    <div className="journey-rail" aria-hidden><i/></div>
    <main className="journey-track" ref={track}>
      <section className="journey-shot journey-hero" id="journey-hero" data-journey-active={active===0} aria-hidden={enhanced&&active!==0} inert={enhanced&&active!==0}>
        <h1 ref={heading} tabIndex={-1}><span>Your tabs.</span><span><em>In their place.</em></span></h1>
        <p className="journey-scroll">Scroll to explore the browser ↓</p>
      </section>
      {fieldNotes.map(({name,title,summary},i)=><section className="journey-shot journey-station" key={name} data-journey-active={active===i+1} aria-hidden={enhanced&&active!==i+1} inert={enhanced&&active!==i+1}>
        <div className="orla-chapter">
          <h2 className="journey-coordinate"><small>0{i+1} / 06 · {name}</small>{title}</h2>
          <p className="journey-caption">{summary}</p>
          <button className="journey-explore" type="button" onClick={()=>setPanel(i)}>How it works <span className="journey-arrow" aria-hidden>↗</span></button>
        </div>
        <OrlaFeatureScene index={i} active={enhanced&&active===i+1}/>
      </section>)}
      <section className="journey-shot journey-end" data-journey-active={active===7} aria-hidden={enhanced&&active!==7} inert={enhanced&&active!==7}>
        <div className="journey-cta"><h2>Try Orla<br/><em>on Windows.</em></h2>
          <a className="journey-button" href={preview}>{downloadable?'Download preview':'View previews on GitHub'} <span className="journey-arrow" aria-hidden>↗</span></a>
          <a className="journey-button" href="/details#demo">Try the demo <span className="journey-arrow" aria-hidden>↗</span></a><a className="journey-button" href="/details#perguntas">FAQ <span className="journey-arrow" aria-hidden>↗</span></a>
          {enhanced&&<button className="journey-button" onClick={replay}>Replay opening ↺</button>}
          <p>An experimental build for Windows x64.</p>
          <details className="journey-credits"><summary>Image and model credits</summary><p><a href="https://sketchfab.com/3d-models/theia-prime-f-the-black-hole-ebe9353f4766419e8b52ff0243e749a2">Theia Prime F / ADITYA 3D</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0, adapted</a></p><p>Additional imagery: NASA, ESA, CSA, and STScI (adapted).</p><p className="journey-model-credits"><a href="https://sketchfab.com/3d-models/nebula-skybox-16k-0d1e380993a842e6a0111f09c5cb6bdc">Nebula: Jungle Jim</a> · <a href="https://sketchfab.com/3d-models/galaxy-dbb2f075329747a09cc8add2ad05acad">Galaxy: 991519166</a> · <a href="https://sketchfab.com/3d-models/galaxy-collision-1-milky-way-x-andromeda-0ec6b1f811684bfca7abe3ea78221fe5">Galaxy collision: ADITYA 3D</a> · CC BY 4.0, adapted</p><p>Music: <a href="https://pixabay.com/music/ambient-cinematic-space-journey-interstellar-odyssey-365175/">Interstellar Odyssey · Lilliben / Pixabay</a></p></details>
        </div>
      </section>
    </main>
    <footer className="journey-hud">
      <button onClick={toggleSound} aria-pressed={sound}>Music: {sound?'on':'off'}</button>
      <nav className="journey-pilots" aria-label="Flight controls">
        <button type="button" aria-label="Previous stop" onClick={()=>scene.current?.step(-1)}>←</button>
        <span>Orla / {labels[active]}</span>
        <button type="button" aria-label="Next stop" onClick={()=>scene.current?.step(1)}>→</button>
      </nav>
      <div className="journey-instruments"><button type="button" onClick={replay} title="Replay opening" aria-label="Replay opening">↺</button><a href="/?view=static">Read without motion</a><span className="journey-z" aria-hidden>Z 030.00</span></div>
    </footer>
    <dialog className="journey-drawer" ref={modal} onClose={()=>setPanel(null)} onClick={e=>{if(e.target===modal.current)modal.current.close();}} aria-labelledby="journey-panel-title">
      <form method="dialog"><button className="journey-close" autoFocus>Close ×</button></form>
      {panel!==null&&<div className="journey-panel"><p>Orla · Feature guide</p><h2 id="journey-panel-title">{fieldNotes[panel].name}</h2>
        <p>{fieldNotes[panel].detail}</p><a href="/details#demo">[interactive demo] <span className="journey-arrow" aria-hidden>↗</span></a><a href="/details#baixar">[Windows preview] <span className="journey-arrow" aria-hidden>↗</span></a></div>}
    </dialog>
  </div>;
}
