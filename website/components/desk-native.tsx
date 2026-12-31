'use client';

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowLeft, ArrowRight, Bookmark, Camera, Check, ChevronDown, Code, Columns2, Copy, Download, Ellipsis, FileJson, Globe, History, Minus, PanelLeft, Pipette, Plus, RotateCcw, Search, Square, X } from 'lucide-react';
import { OrlaGlass } from './orla-glass';
import { chapters, type ChapterShots } from '../lib/chapters';


const names = ['Start', 'Widgets', 'Resume'] as const;
const spaces = {
  Studio: ['New tab', 'Landing spec · Figma', 'Preview · localhost:3000'],
  Research: ['New tab', 'View transitions · MDN', 'WebView2 release notes'],
} as const;
type Workspace = keyof typeof spaces;
type Page = typeof names[number] | 'Capture';

/* The five themes, with the colors Orla's own interface uses (ui/orla.css). */
const themes = [
  { key: 'lima', name: 'Lima', night: '#141310', toolbar: '#201e1a', graphite: '#2c2821', text: '#eee7da', muted: '#c1b5a2', accent: '#d9ff74', line: '#4b4337', hover: '#3c372d' },
  { key: 'lavanda', name: 'Lavanda', night: '#17151d', toolbar: '#211e2a', graphite: '#2d2939', text: '#eee7da', muted: '#c7bdce', accent: '#c8b7ff', line: '#524861', hover: '#3a334a' },
  { key: 'areia', name: 'Areia', night: '#eee7da', toolbar: '#e7ddcd', graphite: '#dbcfbb', text: '#141310', muted: '#564c3c', accent: '#42521a', line: '#a49680', hover: '#d2c4ad' },
  { key: 'oceano', name: 'Oceano', night: '#101a23', toolbar: '#182733', graphite: '#203442', text: '#e6f0f4', muted: '#a9c1cc', accent: '#80e6dc', line: '#395663', hover: '#2b4551' },
  { key: 'grafite', name: 'Grafite', night: '#16161a', toolbar: '#222227', graphite: '#303038', text: '#f0f0f3', muted: '#c0c0c8', accent: '#e2e4eb', line: '#4e4e59', hover: '#404049' },
] as const;
type Theme = typeof themes[number];
const themeStyle = (t: Theme) => ({ '--nw-night': t.night, '--nw-toolbar': t.toolbar, '--nw-graphite': t.graphite, '--nw-text': t.text, '--nw-muted': t.muted, '--nw-accent': t.accent, '--nw-line': t.line, '--nw-hover': t.hover }) as CSSProperties;

const sample = { hex: '#94B9D9', rgb: 'rgb(148 185 217)', hsl: 'hsl(208 49% 72%)', oklch: 'oklch(0.77 0.06 245)' };
type Format = keyof typeof sample;

const sessions = [
  { name: 'Studio', tabs: 'Landing spec · Preview · Palette', count: 6, when: 'Today, 18:40' },
  { name: 'Research', tabs: 'MDN · Release notes · Reading list', count: 4, when: 'Yesterday' },
  { name: 'Personal', tabs: 'Inbox · Calendar · Maps', count: 3, when: 'Dec 28' },
];

/* The six chapters share the expanded part of the scroll, between these two points. */
const START = .3, END = .86, SPAN = (END - START) / chapters.length;
const chapterAt = (p: number) => Math.min(chapters.length - 1, Math.max(0, Math.floor((p - START) / SPAN)));

export function DeskNativeStage({ shots = {} }: { shots?: ChapterShots }) {
  const section = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const lead = useRef<HTMLDivElement>(null);
  const panes = useRef<HTMLDivElement>(null);
  const scene = useRef(-1);
  const [choreography, setChoreography] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [workspace, setWorkspace] = useState<Workspace>('Studio');
  const [page, setPage] = useState<Page>('Start');
  const [tab, setTab] = useState(0);
  const [split, setSplit] = useState(false);
  const [devtools, setDevtools] = useState(false);
  const [divider, setDivider] = useState(54);
  const [sidebar, setSidebar] = useState(true);
  const [filter, setFilter] = useState('');
  const [query, setQuery] = useState('');
  const [format, setFormat] = useState<Format>('hex');
  const [copied, setCopied] = useState(false);
  const [theme, setTheme] = useState(3);
  const [note, setNote] = useState('Check the nav spacing against the spec.');
  const tabs = spaces[workspace];
  const nextSpace = workspace === 'Studio' ? 'Research' : 'Studio';
  const shot = shots[chapters[chapter].key];

  function showChapter(next: number) {
    if (scene.current === next) return;
    scene.current = next;
    const key = chapters[next].key;
    setChapter(next);
    setWorkspace('Studio');
    setSplit(key === 'split');
    setDevtools(key === 'devtools');
    setTab(key === 'split' || key === 'devtools' ? 2 : 0);
    setPage(key === 'capture' ? 'Capture' : key === 'sessions' ? 'Resume' : 'Start');
    setQuery(key === 'search' ? 'spec' : '');
    setFilter('');
    setCopied(false);
  }

  /* Chapter buttons: during the scroll scene they move the page to that chapter; elsewhere they switch it directly. */
  function goTo(next: number) {
    const el = section.current;
    if (el?.dataset.choreography) {
      const travel = el.offsetHeight - innerHeight;
      const top = el.getBoundingClientRect().top + scrollY + travel * (START + (next + .5) * SPAN);
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top, behavior: reduce ? 'instant' : 'smooth' });
    }
    scene.current = -1;
    showChapter(next);
  }

  useEffect(() => { showChapter(0); }, []);

  useEffect(() => {
    if (!section.current || !frame.current || !lead.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add('(min-width: 961px) and (min-height: 630px) and (prefers-reduced-motion: no-preference)', () => {
      const el = section.current!, browser = frame.current!, copy = lead.current!;
      el.dataset.choreography = 'true';
      setChoreography(true);
      const timeline = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: el, start: 'top top', end: 'bottom bottom', scrub: .25,
          onUpdate(self) {
            const p = self.progress;
            showChapter(chapterAt(p));
            el.dataset.stage = p < .35 ? 'approach' : p > END ? 'release' : 'expanded';
          },
        },
      });
      timeline.fromTo(browser, { xPercent: 42, yPercent: 17, scale: .56, borderRadius: '14px' }, { xPercent: 0, yPercent: 0, scale: 1, borderRadius: '0px', duration: .3, ease: 'power2.inOut' }, 0);
      timeline.fromTo(copy, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -20, duration: .15 }, .06);
      timeline.to(browser, { scale: .94, yPercent: 3, xPercent: 3, borderRadius: '14px', duration: 1 - END, ease: 'power2.inOut' }, END);
      ScrollTrigger.refresh();
      return () => { timeline.scrollTrigger?.kill(); timeline.kill(); delete el.dataset.choreography; delete el.dataset.stage; setChoreography(false); };
    });
    return () => mm.revert();
  }, []);

  useEffect(() => {
    if (!frame.current || !section.current?.dataset.choreography || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const contents = frame.current.querySelectorAll('.desk-native-page > *, .desk-native-devtools > *, .desk-native-status p');
    const context = gsap.context(() => {
      gsap.fromTo(contents, { opacity: 0, y: 9 }, { opacity: 1, y: 0, duration: .33, stagger: .025, ease: 'power2.out', clearProps: 'opacity,transform' });
    });
    return () => context.revert();
  }, [chapter]);

  function switchWorkspace() {
    setWorkspace(nextSpace); setTab(0); setPage('Start'); setFilter(''); setQuery('');
  }
  function openTab(index: number) { setTab(index); setPage('Start'); setQuery(''); }

  function drag(event: ReactPointerEvent<HTMLDivElement>) {
    const box = panes.current?.getBoundingClientRect();
    if (!box || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    setDivider(Math.round(Math.min(66, Math.max(33, (event.clientX - box.left) / box.width * 100))));
  }

  async function copySample() {
    try { await navigator.clipboard.writeText(sample[format]); setCopied(true); }
    catch { setCopied(false); }
  }

  const results = query ? tabs.map((label, i) => [label, i] as const).filter(([label]) => label.toLowerCase().includes(query.toLowerCase())) : [];

  return <section className="desk-takeover" aria-labelledby="desk-takeover-title" id="walkthrough" ref={section}>
    <div className="desk-takeover-stick">
      <div className="desk-takeover-lead" ref={lead}>
        <p>Inside Orla</p>
        <h2 id="desk-takeover-title">A closer look.</h2>
        <p>{choreography
          ? 'The browser layout with sample tabs. Scroll through six things you can do in it.'
          : 'The browser layout with sample tabs. Use the numbers under the window to go through six things you can do in it.'}</p>
        {choreography && <span className="desk-takeover-hint"><ArrowDown size={15} /> Scroll to look inside</span>}
      </div>
      <div className="desk-native-window" ref={frame} aria-label="Interactive Orla browser preview" data-theme={themes[theme].key} style={themeStyle(themes[theme])}>
        <div className="desk-native-toolbar">
          <button aria-label="Toggle tabs sidebar" aria-expanded={sidebar} onClick={() => setSidebar(!sidebar)}><PanelLeft size={17} /></button>
          <div className="desk-native-nav">
            <button aria-label="Previous demo tab" onClick={() => openTab(Math.max(0, tab - 1))}><ArrowLeft size={16} /></button>
            <button aria-label="Next demo tab" onClick={() => openTab(Math.min(tabs.length - 1, tab + 1))}><ArrowRight size={16} /></button>
            <button aria-label="Reset preview" onClick={() => { scene.current = -1; showChapter(chapter); }}><RotateCcw size={15} /></button>
          </div>
          <label className="desk-native-address"><Search size={15} /><input aria-label="Search open tabs from the address bar" value={query} onChange={e => setQuery(e.target.value)} placeholder={tab === 0 ? 'Search or enter a URL' : tabs[tab]} /><kbd>Ctrl L</kbd></label>
          <div className="desk-native-icons"><Ellipsis size={17} /><Bookmark size={16} /></div>
          <button aria-label="Split view" aria-pressed={split} onClick={() => { setSplit(!split); if (!split && tab === 0) setTab(2); }}><Columns2 size={17} /></button>
          <button aria-label="Capture and color picker" aria-pressed={page === 'Capture'} onClick={() => setPage(page === 'Capture' ? 'Start' : 'Capture')}><Pipette size={16} /></button>
          <button aria-label="Developer tools" aria-pressed={devtools} onClick={() => setDevtools(!devtools)}><Code size={17} /></button>
          <div className="desk-native-icons desk-native-tools"><Plus size={17} /><Download size={17} /></div>
          <div className="desk-native-icons desk-native-window-buttons" aria-hidden="true"><Minus size={15} /><Square size={12} /><X size={16} /></div>
        </div>
        <div className="desk-native-body" data-sidebar={sidebar}>
          {sidebar && <aside className="desk-native-sidebar" aria-label="Demo workspaces and tabs">
            <button className="desk-native-workspace" onClick={switchWorkspace} aria-label={'Switch to the ' + nextSpace + ' workspace'}><b>{workspace[0]}</b><span>{workspace}</span><ChevronDown size={13} /></button>
            <div className="desk-native-side-title"><span>Tabs</span><Plus size={15} /></div>
            <label className="desk-native-filter"><Search size={14} /><input aria-label="Filter demo tabs" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Find open tabs" /></label>
            <ul>{tabs.map((label, i) => label.toLowerCase().includes(filter.toLowerCase()) && <li key={label}>
              <button aria-current={tab === i ? 'page' : undefined} onClick={() => openTab(i)}><Globe size={15} />{label}</button>
            </li>)}</ul>
            <div className="desk-native-themes" role="group" aria-labelledby="desk-native-theme-label">
              <span id="desk-native-theme-label">Theme · <b aria-live="polite">{themes[theme].name}</b></span>
              <div>{themes.map((item, i) => <button key={item.key} type="button" aria-label={item.name + ' theme'} aria-pressed={theme === i} title={item.name} style={{ background: `linear-gradient(135deg, ${item.graphite} 50%, ${item.accent} 50%)` }} onClick={() => setTheme(i)} />)}</div>
            </div>
          </aside>}
          <div className="desk-native-viewport">
            {results.length > 0 && <div className="desk-native-results" role="region" aria-label="Matching open tabs">
              <small>Switch to tab</small>
              {results.map(([label, i]) => <button key={label} onClick={() => openTab(i)}><Globe size={14} />{label}<span>{workspace}</span></button>)}
            </div>}
            {shot ? <figure className="desk-native-shot"><img src={shot} alt={'Orla Browser: ' + chapters[chapter].name} /></figure> : <>
              <div className="desk-native-home-nav" role="group" aria-label="New tab views">
                {names.map(name => <button key={name} type="button" aria-pressed={page === name} onClick={() => { setPage(name); setTab(0); }}>{name}</button>)}
              </div>
              <div className="desk-native-panes" ref={panes} data-split={split} data-devtools={devtools && !split} style={{ '--desk-split': divider + '%' } as CSSProperties}>
                <div className="desk-native-page">
                  {page === 'Capture' ? <>
                    <p className="desk-native-overline">Page tools / Capture & color</p>
                    <h3>Colors on this page</h3>
                    <div className="desk-native-palette" aria-hidden="true"><i /><i /><i /><i /></div>
                    <div className="desk-native-picker">
                      <span className="desk-native-chip"><i style={{ background: sample.hex }} />{sample[format]}</span>
                      <div role="group" aria-label="Color format">{(Object.keys(sample) as Format[]).map(key => <button key={key} type="button" aria-pressed={format === key} onClick={() => { setFormat(key); setCopied(false); }}>{key.toUpperCase()}</button>)}</div>
                      <button type="button" className="desk-native-session" onClick={copySample}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied' : 'Copy'}</button>
                    </div>
                    <p className="desk-native-toast"><Camera size={14} /> Full page saved · 1440 × 6120</p>
                  </> : tab > 0 ? (tab === 1 ? <>
                    <p className="desk-native-overline">{workspace} / {tabs[1]}</p>
                    <h3>Display type</h3>
                    <dl className="desk-native-spec"><div><dt>H1</dt><dd>108 / 0.95</dd></div><div><dt>Body</dt><dd>21 / 1.45</dd></div><div><dt>Gutter</dt><dd>24 px</dd></div></dl>
                  </> : <>
                    <p className="desk-native-overline">{workspace} / {tabs[2]}</p>
                    <div className="desk-native-mini" aria-hidden="true"><b>A browser with room</b><b>for each project.</b><span /><span /></div>
                  </>) : page === 'Start' ? <>
                    <p className="desk-native-overline">Workspace / {workspace}</p>
                    <h3>New tab</h3>
                    <label className="desk-native-search"><Search size={16} /><input aria-label="Search the web" placeholder="Search the web" /></label>
                    <div className="desk-native-bookmarks"><span>Favorites</span><button onClick={() => openTab(1)}>{tabs[1]}</button><button onClick={() => openTab(2)}>{tabs[2]}</button></div>
                  </> : page === 'Widgets' ? <>
                    <p className="desk-native-overline">On this workspace</p>
                    <h3>Widgets</h3>
                    <div className="desk-native-widgets"><div><small>Clock</small><b>18:42</b><span>Wednesday, Dec 31</span></div><div><label htmlFor="desk-native-note">Workspace notes</label><textarea id="desk-native-note" value={note} onChange={e => setNote(e.target.value)} /></div></div>
                  </> : <>
                    <p className="desk-native-overline">Saved on this device</p>
                    <h3>Sessions</h3>
                    <ul className="desk-native-sessions">{sessions.map(item => <li key={item.name}>
                      <History size={15} /><span><b>{item.name}</b><small>{item.tabs}</small></span><small>{item.count} tabs · {item.when}</small>
                      <button type="button" onClick={() => { setWorkspace(item.name === 'Research' ? 'Research' : 'Studio'); setPage('Start'); setTab(1); }}>Reopen</button>
                    </li>)}</ul>
                    <p className="desk-native-export"><FileJson size={14} /> Export a copy as JSON</p>
                  </>}
                </div>
                {split && <>
                  <label className="desk-native-resize"><span className="desk-sr">Split pane width</span><input className="desk-sr" type="range" min="33" max="66" value={divider} onChange={e => setDivider(Number(e.target.value))} /></label>
                  <div className="desk-native-handle" aria-hidden="true" onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag}><i /></div>
                  <div className="desk-native-page desk-native-second">
                    <p className="desk-native-overline">Split view / {tabs[1]}</p>
                    <h3>Landing spec</h3>
                    <dl className="desk-native-spec"><div><dt>H1</dt><dd>108 / 0.95</dd></div><div><dt>Accent</dt><dd>#94B9D9</dd></div></dl>
                  </div>
                </>}
                {devtools && !split && <div className="desk-native-devtools" aria-label="Docked developer tools">
                  <p className="desk-native-overline">Elements · Console <span>Docked right · F12</span></p>
                  <pre>{'<main class="hero">\n  <h1>\n    A browser with room\n  </h1>\n  <a href="#download">\n    Get Orla\n  </a>\n</main>'}</pre>
                  <p className="desk-native-css"><code>h1</code> font-size: 108px;</p>
                </div>}
              </div>
            </>}
          </div>
        </div>
        <div className="desk-native-status">
          <span><OrlaGlass id="desk-preview-mark" /> {chapters[chapter].name}</span>
          <p aria-live="polite"><b>{chapters[chapter].title}</b> <span>{chapters[chapter].text}</span></p>
          <ol className="desk-native-chapters" aria-label="Chapters">{chapters.map((item, i) => <li key={item.key}>
            <button type="button" aria-label={item.name} aria-current={chapter === i ? 'step' : undefined} onClick={() => goTo(i)}>0{i + 1}</button>
          </li>)}</ol>
        </div>
      </div>
    </div>
  </section>;
}

export function DeskAssemble() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const roots = Array.from(document.querySelectorAll<HTMLElement>('[data-desk-assemble]'));
      const context = gsap.context(() => {
        roots.forEach(el => {
          const pieces = el.querySelectorAll('[data-desk-piece]');
          gsap.fromTo(pieces, { opacity: 0, y: 25, clipPath: 'inset(8% 0 16% 0)' }, {
            opacity: 1, y: 0, clipPath: 'inset(0% 0 0% 0)', stagger: .095, duration: .57, ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 86%', once: true },
          });
        });
      });
      return () => context.revert();
    });
    return () => media.revert();
  }, []);
  return null;
}
