'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

const nav=['References','Style guide','Field notes'];
const rows=[
  ['Studio','Portfolio · Style guide · References'],
  ['Research','Sources · Notes · Reading list'],
  ['Personal','Inbox · Calendar · Maps'],
];
const palettes=['#94b9d9','#87b2a0','#d5bbdf'];
export const fieldNotes=[
  { title:'One window. Separate projects.', name:'Workspaces', summary:'Switch projects without closing the tabs you’ll need when you come back.', detail:'Open a workspace for each project. Orla remembers its tabs on this device, so research doesn’t end up mixed with the rest of your day.' },
  { title:'See both pages at once.', name:'Split view', summary:'Put the pages you’re comparing side by side, then drag the divider.', detail:'Keep the Figma spec next to the preview, or a reference next to your notes. Resize either side without opening a second window.' },
  { title:'Take the page with you.', name:'Capture & color', summary:'Capture a full page or copy a color straight from it.', detail:'Use the built-in screenshot and color picker instead of switching extensions. Copy the same sample in HEX, RGB, HSL or OKLCH.' },
  { title:'Pick up where you left off.', name:'Saved sessions', summary:'Save a set of tabs before you close it. Reopen it later on this device.', detail:'Save a group of open pages as a session. Keep it on this device or export a copy as JSON.' },
  { title:'Find the tab you lost.', name:'Tab search', summary:'Press Ctrl + L to find open tabs and workspaces from the address bar.', detail:'Type part of the page title. Jump to the matching tab rather than opening another copy.' },
  { title:'Inspect without leaving the page.', name:'Docked DevTools', summary:'Open DevTools with F12 and inspect the page in the same window.', detail:'Dock the inspector next to the page you are working on. You can keep the rendering and its markup in view at the same time.' },
] as const;

export function OrlaFeatureScene({index,active}:{index:number;active:boolean}){
  const root=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!root.current||!active)return;
    const media=gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)',()=>{
      const scope=root.current;if(!scope)return;
      const tl=gsap.timeline({defaults:{ease:'power2.out'}});
      tl.fromTo(scope,{opacity:0,scale:.95},{opacity:1,scale:1,duration:.54},0);
      tl.fromTo(scope.querySelectorAll('[data-beat]'),{y:8,opacity:0},{y:0,opacity:1,duration:.38,stagger:.07},.18);
      const action=scope.querySelector('[data-action]');
      if(action){
        if(index===1)tl.fromTo(action,{'--split':'47%'},{'--split':'59%',duration:1.15,ease:'power2.inOut'},.38);
        if(index===2)tl.fromTo(action,{scale:.82,opacity:0},{scale:1,opacity:1,duration:.52},.51);
        if(index===4)tl.fromTo(action,{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:.72},.37);
        if(index===5)tl.fromTo(action,{xPercent:24},{xPercent:0,duration:.72},.37);
      }
    },root);
    return()=>media.revert();
  },[active,index]);
  return <div className="orla-instrument" aria-hidden>
    <div className="orla-model-frame" ref={root}>
      <div className="orla-model-chrome"><strong>orla.</strong><span>studio.orla/{['workspace','preview','style-guide','sessions','tabs','preview'][index]}</span><i>● ● ●</i></div>
      {index===0&&<div className="orla-model-content orla-model-split"><aside><small>WORKSPACES</small>{rows.map(([name],i)=><div key={name} data-beat style={{color:palettes[i]}}>{name}</div>)}</aside><div><small>STUDIO</small><h3 data-beat>Project tabs</h3>{nav.map(v=><div className="orla-model-row" data-beat key={v}>{v}</div>)}</div></div>}
      {index===1&&<div className="orla-model-content orla-demo-divider" data-action><section><small>FIGMA SPEC</small><h3>Display type</h3><div className="orla-demo-art"/><p>Text, color and spacing</p></section><section><small>LIVE PREVIEW</small><h3>Studio index</h3><div className="orla-demo-art orla-demo-alt"/><p>Compare in the same window</p></section></div>}
      {index===2&&<div className="orla-model-content"><small>STYLE GUIDE</small><h3>Colors in use</h3><div className="orla-model-swatches">{palettes.map(v=><div key={v} data-beat style={{background:v}}/>)}</div><div className="orla-model-chip" data-action><b style={{color:palettes[0]}}>●</b> HEX <strong>#94B9D9</strong><span>Copy</span></div></div>}
      {index===3&&<div className="orla-model-content"><small>ON THIS DEVICE</small><h3>Saved sessions</h3>{rows.map(([name,all],i)=><div className="orla-model-row" data-beat key={name}><span><strong>{name}</strong><br/>{all}</span><kbd>{6-i*2} tabs</kbd></div>)}</div>}
      {index===4&&<div className="orla-model-content"><small>ADDRESS BAR · CTRL + L</small><div className="orla-search-preview"><span>⌕</span><span data-action>style guide</span><kbd>Ctrl L</kbd></div>{['Switch to tab · Style guide','Search in Studio','Open workspace · Research'].map(v=><div className="orla-model-row" data-beat key={v}>{v}</div>)}</div>}
      {index===5&&<div className="orla-model-content orla-dev-preview"><section><small>PAGE</small><h3>Studio index</h3><div className="orla-demo-art"/></section><section data-action><small>ELEMENTS · CONSOLE</small><pre>{'<main>\n  <article>\n    <h1>Studio</h1>\n  </article>\n</main>'}</pre><span>Docked right · F12</span></section></div>}
    </div>
  </div>;
}
