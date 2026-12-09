import { ArrowDownRight, ArrowUpRight, CornerUpLeft } from 'lucide-react';
import { Flight } from '../components/flight';
import { WorkspaceDemo } from '../components/workspace-demo';

const project = 'https://github.com/jhonatan-oliveiradev/orla-browser';
const download = process.env.ORLA_DOWNLOAD_URL;
const preview = download ?? project + '/actions/workflows/windows-installer.yml';
const chapters = [
  ['Workspaces', 'Keep the tabs for each project together. Pick up where you left off.'],
  ['Split view', 'Put two pages side by side and drag the divider until both fit.'],
  ['Capture & color', 'Capture a page and copy a sampled color in HEX, RGB, HSL or OKLCH.'],
  ['Saved sessions', 'Reopen a set of tabs on this device or export a copy as JSON.'],
  ['Tab search', 'Press Ctrl + L to find an open page or workspace from the address bar.'],
  ['Developer tools', 'Open DevTools with F12 and dock the inspector in the same window.'],
];
export default function Home() {
  return <Flight>
    <a className="skip-link" href="#conteudo">Skip to content</a>
    <header className="flight-header">
      <a className="flight-wordmark" href="#inicio" aria-label="Orla Browser home">orla<span>.</span></a>
      <nav aria-label="Main">
        <a href="#recursos">Explore</a><a href="#demo">Demo</a>
        <a className="flight-top-download" href="#baixar">Windows preview <ArrowUpRight size={15}/></a>
      </nav>
    </header>
    <main id="conteudo">
      <section className="flight-shot flight-hero" id="inicio" data-flight-stop="0" aria-labelledby="hero-title">
        <div className="flight-copy">
          <p className="flight-label">Orla Browser <i/> Windows x64</p>
          <h1 id="hero-title" tabIndex={-1}>Less noise.<br/>More <em>room.</em></h1>
          <p>Give every project its own space. Orla keeps your tabs, sessions and references where you left them.</p>
          <a className="flight-link" href="#recursos">Explore workspaces <ArrowDownRight size={19}/></a>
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
    </main>
    <footer className="flight-shot flight-end" id="baixar" data-flight-stop="7" aria-labelledby="footer-title">
      <div className="flight-copy">
        <p className="flight-label">Orla Browser <i/> Experimental preview</p>
        <h2 id="footer-title">Open your<br/> first <em>space.</em></h2>
        <p>Available as an experimental preview for Windows x64.</p>
        <a className="flight-link" href={preview}>{download?'Download preview':'View previews on GitHub'} <ArrowUpRight size={19}/></a>
        <a className="flight-link flight-replay" href="#inicio" data-flight-replay><CornerUpLeft size={16}/> Replay the opening</a>
      </div>
    </footer>
  </Flight>;
}
