'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowLeft, ArrowRight, Bookmark, ChevronDown, Code, Columns2, Download, Ellipsis, Globe, Minus, PanelLeft, Plus, RotateCcw, Search, Square, X } from 'lucide-react';
import { OrlaGlass } from './orla-glass';

const names = ['Start','Widgets','Resume'] as const;
const spaces = {
  Studio: ['New tab','Orla design notes','Component library'],
  Research: ['New tab','Reference notes','Reading list'],
} as const;
type Workspace = keyof typeof spaces;
type Page = typeof names[number];
const notes = [
  {title:'One space for every project.', text:'Open a new tab in Studio, then switch to Research without losing your place.'},
  {title:'Compare without switching.', text:'Put a reference beside your work and drag the divider to make room.'},
  {title:'A place to pause and pick up.', text:'Open your widgets, or resume a group of pages from your last session.'},
] as const;

export function DeskNativeStage() {
  const section=useRef<HTMLElement>(null);
  const frame=useRef<HTMLDivElement>(null);
  const lead=useRef<HTMLDivElement>(null);
  const scene=useRef(0);
  const [chapter,setChapter]=useState(0);
  const [workspace,setWorkspace]=useState<Workspace>('Studio');
  const [page,setPage]=useState<Page>('Start');
  const [tab,setTab]=useState(0);
  const [split,setSplit]=useState(false);
  const [divider,setDivider]=useState(54);
  const [sidebar,setSidebar]=useState(true);
  const [filter,setFilter]=useState('');
  const [query,setQuery]=useState('');
  const [note,setNote]=useState('Compare the navigation in both windows.');
  const tabs=spaces[workspace];
  const nextSpace=workspace==='Studio'?'Research':'Studio';

  function showChapter(next:number) {
    if(scene.current===next)return;
    scene.current=next;
    setChapter(next);
    setSplit(next===1);
    setTab(next===1?1:0);
    setPage(next===2?'Widgets':'Start');
  }

  useEffect(()=>{
    if(!section.current||!frame.current||!lead.current)return;
    gsap.registerPlugin(ScrollTrigger);
    const mm=gsap.matchMedia();
    mm.add('(min-width: 961px) and (min-height: 630px) and (prefers-reduced-motion: no-preference)',()=>{
      const el=section.current!, browser=frame.current!, copy=lead.current!;
      el.dataset.choreography='true';
      const timeline=gsap.timeline({
        defaults:{ease:'none'},
        scrollTrigger:{
          trigger:el,start:'top top',end:'bottom bottom',scrub:.25,
          onUpdate(self) {
            const p=self.progress;
            const step=p<.53?0:p<.77?1:2;
            showChapter(step);
            el.dataset.stage=p<.35?'approach':p>.84?'release':'expanded';
          },
        },
      });
      timeline.fromTo(browser,{xPercent:42,yPercent:17,scale:.56,borderRadius:'14px'},{xPercent:0,yPercent:0,scale:1,borderRadius:'0px',duration:.35,ease:'power2.inOut'},0);
      timeline.fromTo(copy,{autoAlpha:1,y:0},{autoAlpha:0,y:-20,duration:.17},.07);
      timeline.to(browser,{scale:.94,yPercent:3,xPercent:3,borderRadius:'14px',duration:.15,ease:'power2.inOut'},.85);
      ScrollTrigger.refresh();
      return()=>{timeline.scrollTrigger?.kill();timeline.kill();delete el.dataset.choreography;delete el.dataset.stage;};
    });
    return()=>mm.revert();
  },[]);

  useEffect(()=>{
    if(chapter===0||!frame.current||!section.current?.dataset.choreography||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const contents=frame.current.querySelectorAll('.desk-native-page > *, .desk-native-status p');
    const context=gsap.context(()=>{
      gsap.fromTo(contents,{opacity:0,y:9},{opacity:1,y:0,duration:.33,stagger:.025,ease:'power2.out',clearProps:'opacity,transform'});
    });
    return()=>context.revert();
  },[chapter]);

  function switchWorkspace() {
    setWorkspace(nextSpace);setTab(0);setPage('Start');setFilter('');setQuery('');
  }
  function openTab(index:number) { setTab(index);setPage('Start');setQuery(''); }

  return <section className="desk-takeover" aria-labelledby="desk-takeover-title" id="walkthrough" ref={section}>
    <div className="desk-takeover-stick">
      <div className="desk-takeover-lead" ref={lead}>
        <p>01 / INSIDE ORLA</p>
        <h2 id="desk-takeover-title">A closer look.</h2>
        <p>The actual browser layout, with sample tabs. Scroll to bring the window forward.</p>
        <span className="desk-takeover-hint"><ArrowDown size={15}/> Scroll to look inside</span>
      </div>
      <div className="desk-native-window" ref={frame} aria-label="Interactive Orla browser preview">
        <div className="desk-native-toolbar">
          <button aria-label="Toggle tabs sidebar" aria-expanded={sidebar} onClick={()=>setSidebar(!sidebar)}><PanelLeft size={17}/></button>
          <div className="desk-native-nav">
            <button aria-label="Previous demo tab" onClick={()=>openTab(Math.max(0,tab-1))}><ArrowLeft size={16}/></button>
            <button aria-label="Next demo tab" onClick={()=>openTab(Math.min(2,tab+1))}><ArrowRight size={16}/></button>
            <button aria-label="Reset preview" onClick={()=>{openTab(0);setSplit(false);}}><RotateCcw size={15}/></button>
          </div>
          <label className="desk-native-address"><Search size={15}/><input aria-label="Search demo tabs from address bar" value={query} onChange={e=>setQuery(e.target.value)} placeholder={tab===0?'Search or enter a URL':'studio.orla / '+tabs[tab]}/><kbd>Ctrl L</kbd></label>
          <div className="desk-native-icons"><Ellipsis size={17}/><Bookmark size={16}/></div>
          <button aria-label="Split preview" aria-pressed={split} onClick={()=>setSplit(!split)}><Columns2 size={17}/></button>
          <div className="desk-native-icons desk-native-tools"><Plus size={17}/><Download size={17}/><Code size={17}/></div>
          <div className="desk-native-icons desk-native-window-buttons"><Minus size={15}/><Square size={12}/><X size={16}/></div>
        </div>
        <div className="desk-native-body" data-sidebar={sidebar}>
          {sidebar&&<aside className="desk-native-sidebar" aria-label="Demo workspaces and tabs">
            <button className="desk-native-workspace" onClick={switchWorkspace} aria-label={nextSpace+' workspace'}><b>{workspace[0]}</b><span>{workspace}</span><ChevronDown size={13}/></button>
            <div className="desk-native-side-title"><span>Tabs</span><Plus size={15}/></div>
            <label className="desk-native-filter"><Search size={14}/><input aria-label="Filter demo tabs" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Find open tabs"/></label>
            <ul>{tabs.map((label,i)=>label.toLowerCase().includes(filter.toLowerCase())&&<li key={label}>
              <button aria-current={tab===i?'page':undefined} onClick={()=>openTab(i)}><Globe size={15}/>{label}</button>
            </li>)}</ul>
            <button className="desk-native-restore" onClick={()=>openTab(2)}>↶ <span>Reopen last tab</span></button>
          </aside>}
          <div className="desk-native-viewport">
            {query&&<div className="desk-native-results" role="region" aria-label="Matching open tabs">{tabs.map((label,i)=>label.toLowerCase().includes(query.toLowerCase())&&<button key={label} onClick={()=>openTab(i)}>{label}</button>)}</div>}
            <div className="desk-native-home-nav" role="group" aria-label="New tab views">
              {names.map(name=><button key={name} type="button" aria-pressed={page===name} onClick={()=>{setPage(name);setTab(0);}}>{name}</button>)}
            </div>
            <div className="desk-native-panes" data-split={split} style={{'--desk-split':divider+'%'} as React.CSSProperties}>
              <div className="desk-native-page">
                {tab>0?<><p className="desk-native-overline">{workspace} / Open tab</p><h3>{tabs[tab]}</h3><p>Keep working from the same workspace, without reopening your other tabs.</p></>:
                  page==='Start'?<><p className="desk-native-overline">Workspace / {workspace}</p><h3>New tab</h3><label className="desk-native-search"><Search size={16}/><input aria-label="Search the sample workspace" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search the web"/></label><div className="desk-native-bookmarks"><span>Favorites</span><button onClick={()=>openTab(1)}>{tabs[1]}</button><button onClick={()=>openTab(2)}>{tabs[2]}</button></div></>:
                  page==='Widgets'?<><p className="desk-native-overline">On this workspace</p><h3>Widgets</h3><div className="desk-native-widgets"><div><small>Pomodoro</small><b>25:00</b><span>Focus session</span></div><div><label htmlFor="desk-native-note">Notes</label><textarea id="desk-native-note" value={note} onChange={e=>setNote(e.target.value)}/></div></div></>:
                  <><p className="desk-native-overline">Saved on this device</p><h3>Resume</h3><button className="desk-native-session" onClick={()=>openTab(2)}>Reopen last session <ArrowRight size={14}/></button></>}
              </div>
              {split&&<><label className="desk-native-resize"><span className="desk-sr">Split pane width</span><input aria-label="Split pane width" type="range" min="33" max="66" value={divider} onChange={e=>setDivider(Number(e.target.value))}/></label><div className="desk-native-page desk-native-second"><p className="desk-native-overline">Split view / Reference</p><h3>Reference notes</h3><p>A second page, in the same window.</p><div className="desk-native-swatches"><i/><i/><i/></div></div></>}
            </div>
          </div>
        </div>
        <div className="desk-native-status"><span><OrlaGlass id="desk-preview-mark"/> Interactive preview</span><p><b>{notes[chapter].title}</b> <span>{notes[chapter].text}</span></p><span>0{chapter+1} / 03</span></div>
      </div>
    </div>
  </section>;
}

export function DeskAssemble() {
  useEffect(()=>{
    gsap.registerPlugin(ScrollTrigger);
    const media=gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)',()=>{
      const roots=Array.from(document.querySelectorAll<HTMLElement>('[data-desk-assemble]'));
      const context=gsap.context(()=>{
        roots.forEach(el=>{
          const pieces=el.querySelectorAll('[data-desk-piece]');
          gsap.fromTo(pieces,{opacity:0,y:25,clipPath:'inset(8% 0 16% 0)'},{
            opacity:1,y:0,clipPath:'inset(0% 0 0% 0)',stagger:.095,duration:.57,ease:'power3.out',
            scrollTrigger:{trigger:el,start:'top 86%',once:true},
          });
        });
      });
      return ()=>context.revert();
    });
    return()=>media.revert();
  },[]);
  return null;
}
