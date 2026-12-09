'use client';
import { useEffect, useRef, useState } from 'react';

const stations=[
  ['Workspaces','Keep the tabs for each project together. Pick up where you left off.','Carina Nebula'],
  ['Split view','Compare two pages side by side and drag the divider until both fit.','Spiral galaxy'],
  ['Capture & color','Capture a page and copy a sampled color in HEX, RGB, HSL or OKLCH.','Eagle Nebula'],
  ['Saved sessions','Reopen a set of tabs on this device or export a copy as JSON.','Spiral galaxy · far orbit'],
  ['Tab search','Press Ctrl + L to find an open page or workspace from the address bar.','Tarantula Nebula'],
  ['Developer tools','Open DevTools with F12 and dock the inspector in the same window.','Milky Way × Andromeda'],
] as const;
const labels=['Opening',...stations.map(s=>s[0]),'Windows preview'];
const seen='orla-hatch-opening-v1';
type Scene=ReturnType<typeof import('./orbital-journey-scene').mountJourney>;

export function OrbitalJourney({preview,downloadable}:{preview:string;downloadable:boolean}){
  const root=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),hatch=useRef<HTMLImageElement>(null),heading=useRef<HTMLHeadingElement>(null);
  const modal=useRef<HTMLDialogElement>(null),track=useRef<HTMLDivElement>(null),scene=useRef<Scene|null>(null);
  const [enhanced,setEnhanced]=useState(false),[active,setActive]=useState(0),[opening,setOpening]=useState(false),[panel,setPanel]=useState<number|null>(null),[sound,setSound]=useState(false);
  const focusAfterSkip=useRef(false);
  const audio=useRef<{context:AudioContext;gain:GainNode}|null>(null);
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
      let fly=scrollY<10&&!location.hash;
      try{fly=fly&&!sessionStorage.getItem(seen);}catch{}
      void import('./orbital-journey-scene').then(({mountJourney})=>{
        if(seq!==n||!root.current||!canvas.current||!track.current||!hatch.current)return;
        scene.current=mountJourney(root.current,canvas.current,track.current,hatch.current,{
          onReady(){setEnhanced(true);},
          opening(value){setOpening(value);if(value)try{sessionStorage.setItem(seen,'1');}catch{}},
          stage:setActive,
          lost(){setEnhanced(false);setOpening(false);setActive(0);},
        },fly);
      }).catch(()=>{if(seq===n){setEnhanced(false);setOpening(false);}});
    };
    apply();motion.addEventListener('change',apply);data.addEventListener('change',apply);
    return()=>{++n;motion.removeEventListener('change',apply);data.removeEventListener('change',apply);scene.current?.dispose();scene.current=null;};
  },[]);
  useEffect(()=>()=>{void audio.current?.context.close();},[]);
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
    try{
      if(!audio.current){
        const context=new AudioContext(),gain=context.createGain();
        gain.gain.value=0;gain.connect(context.destination);
        for(const [i,hz] of [55,82.4,110,164.8].entries()){
          const osc=context.createOscillator(),voice=context.createGain();
          osc.frequency.value=hz;osc.type=i?'sine':'triangle';voice.gain.value=.09/(i+1);osc.connect(voice).connect(gain);osc.start();
        }
        audio.current={context,gain};
      }
      const {context,gain}=audio.current;await context.resume();gain.gain.setTargetAtTime(sound?0:.6,context.currentTime,.2);setSound(!sound);
    }catch{/* Audio is optional. */}
  }
  return <div className="journey" data-enhanced={enhanced} data-opening={opening} ref={root}>
    <canvas className="journey-canvas" aria-hidden ref={canvas} onClick={()=>{const index=scene.current?.hit();if(typeof index==='number'&&index>=0)setPanel(index);}}/>
    <div aria-hidden className="journey-hatch"><img ref={hatch} alt="" width="1672" height="941"/></div>
    {opening&&<button type="button" className="journey-skip" onClick={skip}>Skip opening</button>}
    <header className="journey-header">
      <div><a className="journey-logo" href="#journey-hero" onClick={e=>{if(enhanced){e.preventDefault();reset();}}}>ORLA</a><p>// Orla Browser<br/>Experimental preview · Windows x64</p></div>
      <div className="journey-manifest"><b>////// Manifesto</b><p>A Windows browser with a space for every project.</p><a href="/details#demo">Demo <span className="journey-arrow" aria-hidden>↗</span></a> <a href="/details#baixar">Preview <span className="journey-arrow" aria-hidden>↗</span></a></div>
    </header>
    <div className="journey-rail" aria-hidden><i/></div>
    <main className="journey-track" ref={track}>
      <section className="journey-shot journey-hero" id="journey-hero" data-journey-active={active===0} aria-hidden={enhanced&&active!==0} inert={enhanced&&active!==0}>
        <h1 ref={heading} tabIndex={-1}><span>Less noise.</span><span><em>More space</em></span><span>to browse.</span></h1>
        <p className="journey-scroll">Scroll or swipe to fly ↓</p>
      </section>
      {stations.map(([name,description,object],i)=><section className="journey-shot journey-station" key={name} data-journey-active={active===i+1} aria-hidden={enhanced&&active!==i+1} inert={enhanced&&active!==i+1}>
        <h2 className="journey-coordinate"><small>ORLA_CO_0{i+1}</small>{name}</h2>
        <p className="journey-object">{object}</p>
        <button className="journey-explore" type="button" onClick={()=>setPanel(i)}>0{i+1} / 06<br/>Click to explore</button>
        <p className="journey-caption">{description}</p>
      </section>)}
      <section className="journey-shot journey-end" data-journey-active={active===7} aria-hidden={enhanced&&active!==7} inert={enhanced&&active!==7}>
        <div className="journey-cta"><h2>Open your<br/><em>first</em> space.</h2>
          <a className="journey-button" href={preview}>{downloadable?'Download preview':'View previews on GitHub'} <span className="journey-arrow" aria-hidden>↗</span></a>
          <a className="journey-button" href="/details#demo">Try the demo <span className="journey-arrow" aria-hidden>↗</span></a><a className="journey-button" href="/details#perguntas">FAQ <span className="journey-arrow" aria-hidden>↗</span></a>
          {enhanced&&<button className="journey-button" onClick={replay}>Replay opening ↺</button>}
          <p>Experimental preview for Windows x64.</p>
          <details className="journey-credits"><summary>Image and model credits</summary><p><a href="https://sketchfab.com/3d-models/theia-prime-f-the-black-hole-ebe9353f4766419e8b52ff0243e749a2">Theia Prime F / ADITYA 3D</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0, adapted</a></p><p>Additional imagery: NASA, ESA, CSA, and STScI (adapted).</p><p className="journey-model-credits"><a href="https://sketchfab.com/3d-models/nebula-skybox-16k-0d1e380993a842e6a0111f09c5cb6bdc">Nebula: Jungle Jim</a> · <a href="https://sketchfab.com/3d-models/galaxy-dbb2f075329747a09cc8add2ad05acad">Galaxy: 991519166</a> · <a href="https://sketchfab.com/3d-models/galaxy-collision-1-milky-way-x-andromeda-0ec6b1f811684bfca7abe3ea78221fe5">Galaxy collision: ADITYA 3D</a> · CC BY 4.0, adapted</p></details>
        </div>
      </section>
    </main>
    <footer className="journey-hud">
      <button onClick={toggleSound} aria-pressed={sound}>Sound: {sound?'on':'off'}</button>
      <nav className="journey-pilots" aria-label="Flight controls">
        <button type="button" aria-label="Previous stop" onClick={()=>scene.current?.step(-1)}>←</button>
        <span>Orla / {labels[active]}</span>
        <button type="button" aria-label="Next stop" onClick={()=>scene.current?.step(1)}>→</button>
      </nav>
      <div className="journey-instruments"><a href="/?view=static">Read without motion</a><span className="journey-z" aria-hidden>Z 030.00</span></div>
    </footer>
    <dialog className="journey-drawer" ref={modal} onClose={()=>setPanel(null)} onClick={e=>{if(e.target===modal.current)modal.current.close();}} aria-labelledby="journey-panel-title">
      <form method="dialog"><button className="journey-close" autoFocus>Close ×</button></form>
      {panel!==null&&<div className="journey-panel"><p>///// Field notes</p><h2 id="journey-panel-title">{stations[panel][0]}</h2>
        <p>{stations[panel][1]}</p><a href="/details#demo">[interactive demo] <span className="journey-arrow" aria-hidden>↗</span></a><a href="/details#baixar">[Windows preview] <span className="journey-arrow" aria-hidden>↗</span></a></div>}
    </dialog>
  </div>;
}
