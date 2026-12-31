import '@fontsource-variable/space-grotesk';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import '../tide.css';
import '../orbit.css';
import '../voyage.css';
import '../flight.css';
import { WorkspaceDemo } from '../../components/workspace-demo';
import { downloadInfo } from '../../lib/download';

export const metadata = { robots: { index: false, follow: true } };

const { href: preview, direct: download } = downloadInfo();
const chapters = [
  ['Workspaces', 'Keep the tabs for each project together. Pick up where you left off.'],
  ['Split view', 'Put two pages side by side and drag the divider until both fit.'],
  ['Capture & color', 'Capture a page and copy a sampled color in HEX, RGB, HSL or OKLCH.'],
  ['Saved sessions', 'Reopen a set of tabs on this device or export a copy as JSON.'],
  ['Tab search', 'Press Ctrl + L to find an open page or workspace from the address bar.'],
  ['Developer tools', 'Open DevTools with F12 and dock the inspector in the same window.'],
];
export default function Details() {
  return <div className="flight">
    <a className="skip-link" href="#conteudo">Skip to content</a>
    <header className="flight-header">
      <a className="flight-wordmark" href="/" aria-label="Orla Browser home">orla<span>.</span></a>
      <nav aria-label="Main">
        <a href="#recursos">Explore</a><a href="#demo">Demo</a>
        <a className="flight-top-download" href="#baixar">Windows preview <ArrowUpRight size={15}/></a>
      </nav>
    </header>
    <main id="conteudo">
      <section className="flight-shot flight-hero" id="inicio" data-flight-stop="0" aria-labelledby="hero-title">
        <p className="flight-coordinate" aria-hidden="true">01 / THEIA PRIME F</p>
        <div className="flight-copy">
          <h1 id="hero-title" tabIndex={-1}>Less noise.<br/>More <em>room.</em></h1>
          <p>Give every project its own space. Orla keeps your tabs, sessions and references where you left them.</p>
          <a className="flight-link" href="#recursos">Explore Orla <ArrowDownRight size={19}/></a>
        </div>
      </section>
      <div className="flight-chapters" id="recursos">
        {chapters.map(([title, text],i)=><section className="flight-shot flight-chapter" id={'station-'+(i+1)} key={title} data-flight-stop={i+1} aria-labelledby={'station-title-'+i}>
          <div className="flight-copy">
            <p className="flight-label">Field notes <i/> 0{i+1} / 06</p>
            <h2 id={'station-title-'+i}>{title}</h2>
            <p>{text}</p>
            <a className="flight-link" href={i<2?'#demo':i<5?'#station-'+(i+2):'#demo'}>{i<2||i===5?'Try the demo':'Next station'} <ArrowDownRight size={18}/></a>
          </div>
        </section>)}
      </div>
      <section className="flight-demo" id="demo" aria-labelledby="demo-title">
        <p className="flight-label">Interactive demo</p>
        <h2 id="demo-title">Try the browser.</h2>
        <p>Switch workspaces, split the view and drag the divider. No download required.</p>
        <div className="tide-demo"><WorkspaceDemo /></div>
      </section>
      <section className="flight-demo" id="perguntas" aria-labelledby="faq-title">
        <p className="flight-label">Windows preview</p>
        <h2 id="faq-title">Questions.</h2>
        <details><summary>Can I try Orla without installing it?</summary><p>Yes. The <a href="#demo">interactive demo</a> lets you try workspaces and split view.</p></details>
        <details><summary>Is this the public release?</summary><p>No. The current Windows builds are experimental previews.</p></details>
      </section>
    </main>
    <footer className="flight-shot flight-end" id="baixar" data-flight-stop="7" aria-labelledby="footer-title">
      <div className="flight-copy">
        <p className="flight-label">Orla Browser <i/> Experimental preview</p>
        <h2 id="footer-title">Open your<br/> first <em>space.</em></h2>
        <p>Available as an experimental preview for Windows x64.</p>
        <a className="flight-link" href={preview}>{download?'Download preview':'See releases on GitHub'} <ArrowUpRight size={19}/></a>
      </div>
      <div className="flight-credits">
        <a href="https://sketchfab.com/3d-models/theia-prime-f-the-black-hole-ebe9353f4766419e8b52ff0243e749a2">Theia Prime F: ADITYA 3D</a>
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0, adapted</a>
        <a href="https://www.nasa.gov/nasa-brand-center/images-and-media/">NASA media usage (no endorsement)</a>
      </div>
    </footer>
  </div>;
}
