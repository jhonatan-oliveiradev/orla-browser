'use client';

import { ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, BookOpen, Circle, Columns2, Files, Globe, GripVertical, LayoutGrid, PanelLeft, Pause, Play, Plus, Search } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { CoastArt } from './coast-art';
import type { KeyboardEvent, PointerEvent } from 'react';

const modes = [
  { id: 'espacos', title: 'Workspaces', short: 'Spaces', icon: LayoutGrid, headline: 'Move between projects.', detail: 'Keep each project’s tabs together and return with everything in place.' },
  { id: 'dividir', title: 'Split view', short: 'Split', icon: Columns2, headline: 'Two pages, side by side.', detail: 'Compare two pages in one window. Drag the divider to adjust their width.' },
  { id: 'capturas', title: 'Captures', short: 'Captures', icon: Bookmark, headline: 'Keep the details worth revisiting.', detail: 'Search the snippets and links you saved to the workspace.' },
] as const;
type Mode = typeof modes[number]['id'];

const workspaces = [
  { name: 'Studio', initial: 'S', domain: 'studio.orla', tabs: ['New tab', 'Portfolio', 'Style guide'], paths: ['', 'portfolio', 'style-guide'], description: 'Identity, portfolio and references for the studio.' },
  { name: 'Research', initial: 'R', domain: 'research.orla', tabs: ['New tab', 'References', 'Field notes'], paths: ['', 'references', 'field-notes'], description: 'References, leituras e notas da pesquisa.' },
] as const;

const captures = [
  ['A flexible type scale', 'A typography reference for the next layout.', 'Style guide'],
  ['Contrast on dark surfaces', 'Notes on text and control contrast.', 'References'],
  ['Portfolio review', 'Group projects by type and save the drafts.', 'Portfolio'],
];

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('en');
}

export function WorkspaceDemo() {
  const [mode, setMode] = useState<Mode>('espacos');
  const [tour, setTour] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [space, setSpace] = useState(0);
  const [tab, setTab] = useState(0);
  const [split, setSplit] = useState(53);
  const [query, setQuery] = useState('');
  const stage = useRef<HTMLDivElement>(null);
  const browser = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const reduce = useReducedMotion();
  const activeSpace = workspaces[space];
  const selectedMode = modes.find((item) => item.id === mode)!;
  const shownCaptures = captures.filter((capture) => normalize(capture.join(' ')).includes(normalize(query.trim())));

  useEffect(() => {
    if (tour !== 'playing') return;
    const current = modes.findIndex((item) => item.id === mode);
    const timer = window.setTimeout(() => {
      if (current === modes.length - 1) setTour('idle');
      else setMode(modes[current + 1].id);
    }, 5500);
    const onVisibility = () => { if (document.hidden) setTour('paused'); };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setTour('paused');
    });
    if (browser.current) observer.observe(browser.current);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [mode, tour]);

  useEffect(() => {
    function syncChapterLink() {
      const chapter = modes.find(({ id }) => window.location.hash === `#mode-${id}`);
      if (!chapter) return;
      setMode(chapter.id);
      setTour('idle');
    }
    syncChapterLink();
    window.addEventListener('hashchange', syncChapterLink);
    return () => window.removeEventListener('hashchange', syncChapterLink);
  }, []);

  function clearChapterLink() {
    if (modes.some(({ id }) => window.location.hash === `#mode-${id}`)) {
      window.history.replaceState(window.history.state, '', '#demo');
    }
  }

  function selectMode(next: Mode) {
    clearChapterLink();
    setTour('idle');
    setMode(next);
  }

  function toggleTour() {
    if (tour === 'playing') {
      setTour('paused');
      return;
    }
    if (tour === 'idle') {
      clearChapterLink();
      setMode(modes[0].id);
      setSpace(0);
      setTab(0);
      setSplit(53);
      setQuery('');
    }
    setTour('playing');
  }

  function changeWorkspace(index: number) {
    setSpace(index);
    setTab(0);
  }

  function changeSplit(value: number) {
    setSplit(Math.round(Math.min(71, Math.max(29, value))));
  }

  function dragDivider(event: PointerEvent<HTMLButtonElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId) || !stage.current) return;
    const bounds = stage.current.getBoundingClientRect();
    changeSplit((event.clientX - bounds.left) / bounds.width * 100);
  }

  function focusMode(event: KeyboardEvent, index: number) {
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? modes.length - 1 :
      event.key === 'ArrowRight' ? (index + 1) % modes.length :
      event.key === 'ArrowLeft' ? (index + modes.length - 1) % modes.length : null;
    if (next === null) return;
    event.preventDefault();
    selectMode(modes[next].id);
    tabRefs.current[next]?.focus();
  }

  const address = mode === 'capturas' ? 'orla://captures' : mode === 'dividir' ? activeSpace.domain : tab ? `${activeSpace.domain}/${activeSpace.paths[tab]}` : 'New tab';

  return (
    <div className="demo">
      <div className="demo-controls">
        <div className="demo-modes" role="tablist" aria-label="Demo features">
          {modes.map(({ id, title, short, icon: Icon }, index) => (
            <button key={id} type="button" id={`mode-${id}`} role="tab" aria-selected={mode === id} aria-controls="demo-panel" tabIndex={mode === id ? 0 : -1}
              ref={(element) => { tabRefs.current[index] = element; }} onClick={() => selectMode(id)} onKeyDown={(event) => focusMode(event, index)} aria-label={title}>
              <Icon size={17} /><span className="mode-full">{title}</span><span className="mode-short">{short}</span>
            </button>
          ))}
        </div>
        <button type="button" className="tour-control" onClick={toggleTour}>
          {tour === 'playing' ? <Pause size={15} /> : <Play size={15} />}
          {tour === 'playing' ? 'Pause tour' : tour === 'paused' ? 'Resume tour' : 'Play tour'}
        </button>
      </div>
      <div className="demo-shell">
        <div className="browser" ref={browser} id="demo-panel" role="tabpanel" aria-labelledby={`mode-${mode}`} onFocusCapture={() => { if (tour === 'playing') setTour('paused'); }} onPointerDownCapture={() => { if (tour === 'playing') setTour('paused'); }}>
          <div className="browser-bar" aria-hidden="true">
            <PanelLeft size={15} /><ArrowLeft className="chrome-extra" size={14} /><ArrowRight className="chrome-extra" size={14} />
            <div className="address"><Search size={13} /><span>{address}</span><kbd>Ctrl L</kbd></div>
            <Plus size={15} /><span className="window-controls">− <Circle size={8} /> ×</span>
          </div>
          <div className="browser-body">
            <aside className="demo-sidebar" aria-label="Example workspaces">
              <div className="sidebar-spaces">
                {workspaces.map(({ name, initial }, index) => (
                  <button key={name} type="button" aria-label={name} aria-pressed={space === index} onClick={() => changeWorkspace(index)}>
                    <span>{initial}</span><strong>{name}</strong>
                  </button>
                ))}
              </div>
              {mode === 'espacos' && <div className="sidebar-tabs">
                <span>Tabs</span>
                {activeSpace.tabs.map((label, index) => (
                  <button key={label} type="button" aria-pressed={tab === index} onClick={() => setTab(index)}>
                    <Globe size={13} /><span>{label}</span>
                  </button>
                ))}
              </div>}
              <span className="sidebar-foot"><span /> Saved on this device</span>
            </aside>
            <motion.div key={mode} className="demo-stage" ref={stage} initial={reduce ? false : { opacity: .45, y: 9 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : .34, ease: [.2, .75, .2, 1] }}>
              {mode === 'espacos' && <div className="demo-home" data-space={space}>
                <CoastArt />
                <div className="demo-home-content">
                  <p>Workspace · {activeSpace.name}</p>
                  <h3>{tab ? activeSpace.tabs[tab] : activeSpace.name}</h3>
                  <span>{activeSpace.description}</span>
                  <div className="demo-favorites">
                    {activeSpace.tabs.slice(1).map((label, index) => <button key={label} type="button" aria-pressed={tab === index + 1} onClick={() => setTab(index + 1)}><ArrowUpRight size={13} />{label}</button>)}
                  </div>
                </div>
              </div>}
              {mode === 'dividir' && <div className="split" style={{ gridTemplateColumns: `minmax(0, ${split}fr) 16px minmax(0, ${100 - split}fr)` }}>
                <article><BookOpen size={16} /><h3>{activeSpace.tabs[1]}</h3><p>Keep project links close and read your references while you write.</p></article>
                <button type="button" className="divider" role="separator" aria-label="Adjust pane widths" aria-orientation="vertical" aria-valuemin={29} aria-valuemax={71} aria-valuenow={split}
                  onPointerDown={(event) => { if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId); }}
                  onPointerMove={dragDivider} onKeyDown={(event) => {
                    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                    event.preventDefault();
                    changeSplit(split + (event.key === 'ArrowLeft' ? -3 : 3));
                  }}><GripVertical size={14} /></button>
                <article><Files size={16} /><h3>{activeSpace.tabs[2]}</h3><p>Record decisions and the next idea you want to test.</p></article>
              </div>}
              {mode === 'capturas' && <div className="capture">
                <h3>Captures</h3>
                <label><Search size={16} /><span className="sr-only">Search captures</span><input type="search" placeholder="Search captures" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
                <ul>
                  {shownCaptures.map(([title, description, source]) => <li key={title}><Bookmark size={14} /><div><strong>{title}</strong><p>{description}</p></div><small>{source}</small></li>)}
                </ul>
                {shownCaptures.length === 0 && <p role="status">No matching captures. Try another search.</p>}
              </div>}
            </motion.div>
          </div>
        </div>
      </div>
      <div className="demo-caption">
        <h2>{selectedMode.headline}</h2><p>{selectedMode.detail}</p>
      </div>
    </div>
  );
}
