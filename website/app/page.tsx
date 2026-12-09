import { ArrowDownRight, ArrowUpRight, CornerUpLeft, Download } from 'lucide-react';
import { OrbitVoyage } from '../components/orbit-voyage';
import { OrbitScene } from '../components/orbit-scene';
import { TideExperience } from '../components/tide-experience';
import { TideSigil } from '../components/tide-sigil';
import { WorkspaceDemo } from '../components/workspace-demo';

const repository = 'https://github.com/jhonatan-oliveiradev/orla-browser';
const download = process.env.ORLA_DOWNLOAD_URL;
const previews = `${repository}/actions/workflows/windows-installer.yml`;
function Brand() {
  return <a href="#inicio" className="tide-brand" aria-label="Orla Browser, home">
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M26.9 6.35a15.2 15.2 0 1 0 .2 27.2M24.9 12a9.6 9.6 0 1 0 .2 15.8M29 20h7.1" stroke="currentColor" strokeWidth="2.9" strokeLinecap="round" />
    </svg><span>orla.</span>
  </a>;
}

export default function Home() {
  return (
    <TideExperience>
      <OrbitScene />
      <a className="skip-link" href="#conteudo">Skip to content</a>
      <header className="tide-header">
        <div className="tide-shell tide-nav">
          <Brand />
          <nav aria-label="Chapters" className="tide-chapters">
            <a data-chapter-link href="#inicio" aria-current="location"><span>01</span> Home</a>
            <a data-chapter-link href="#demo"><span>02</span> Demo</a>
            <a data-chapter-link href="#recursos"><span>03</span> Features</a>
          </nav>
          <a data-chapter-link href="#baixar" className="tide-get">Get the preview <ArrowUpRight size={16} /></a>
        </div>
        <div className="tide-progress" aria-hidden="true" />
      </header>
      <main id="conteudo">
        <section className="tide-hero tide-shell" id="inicio" aria-labelledby="hero-title">
          <div className="tide-intro" data-tide-intro>
            <p className="tide-kicker"><i /> Orla / web browser for Windows</p>
            <h1 id="hero-title" tabIndex={-1}>Your tabs,<br /><em>in orbit.</em></h1>
            <p>Give each project its own space. Orla remembers where you left off, so you can get straight back to it.</p>
            <a className="tide-button" href="#demo">Enter the demo <ArrowDownRight size={20} /></a>
          </div>
          <figure className="tide-portal orbit-object" data-tide-portal data-sculpture="hero" aria-label="The Orla emblem in three glass pieces">
            <div className="orbit-rings" aria-hidden="true"><i /><i /><i /></div>
            <div className="tide-glass orbit-fallback" aria-hidden="true">
              <TideSigil id="tide-opening-glass" scene="opening" />
            </div>
            <div className="tide-aperture" data-tide-opening-mark aria-hidden="true">
              <TideSigil id="tide-aperture-glass" />
            </div>
            <span className="orbit-prompt" aria-hidden="true">＋ &nbsp; Move your cursor</span>
          </figure>
          <div className="tide-hero-base"><span>01 / Departure</span><span>Scroll to explore <ArrowDownRight size={14} /></span></div>
        </section>
        <section className="tide-room" id="demo" aria-labelledby="demo-title">
          <div className="tide-shell">
            <div className="tide-heading">
              <div>
                <p className="tide-kicker"><i /> 02 / Inside Orla</p>
                <h2 id="demo-title">Take <em>the controls.</em></h2>
              </div>
              <p>Switch workspaces. Split the view. Drag the divider. This is a live demonstration, no installation required.</p>
            </div>
            <div className="orbit-demo-label"><span>Interactive demo</span><span>01 — 03</span></div>
            <div className="tide-demo" data-tide-demo><WorkspaceDemo /></div>
          </div>
        </section>
        <OrbitVoyage />
      </main>
      <footer className="tide-footer" id="baixar" data-tide-final aria-labelledby="footer-title">
        <div className="tide-shell">
          <div className="tide-finale">
            <div className="tide-final-copy">
              <p className="tide-kicker"><i /> 04 / Re-entry</p>
              <h2 id="footer-title">See you in<br /><em>the next tab.</em></h2>
              <p>Get the preview experimental para Windows x64.</p>
              <a className="tide-button" href={download ?? previews}>
                {download ? <><Download size={19} /> Download preview</> : <>View previews on GitHub <ArrowUpRight size={18} /></>}
              </a>
            </div>
            <div className="tide-rejoin">
              <div className="tide-ring orbit-object" data-sculpture="footer" aria-hidden="true">
                <div className="orbit-rings"><i /><i /><i /></div>
                <div className="orbit-fallback"><TideSigil id="tide-closing-glass" scene="closing" /></div>
              </div>
              <a href="#inicio" data-tide-replay className="tide-replay"><CornerUpLeft size={17} /> Return to orbit and replay the opening</a>
            </div>
          </div>
          <div className="tide-colophon">
            <Brand />
            <p>Orla Browser <span>•</span> Windows x64</p>
            <nav aria-label="Footer"><a href="#demo">Demo</a><a href="#recursos">Features</a><a href={repository}>GitHub <ArrowUpRight size={14} /></a></nav>
          </div>
        </div>
      </footer>
    </TideExperience>
  );
}
