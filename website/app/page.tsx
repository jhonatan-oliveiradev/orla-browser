import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, Columns2, PanelsTopLeft, Pipette, Plus } from 'lucide-react';
import { DeskMobileMenu, DeskTour } from '../components/desk-motion';
import { DeskOpening } from '../components/desk-opening';
import { DeskAssemble, DeskNativeStage } from '../components/desk-native';
import { OrlaGlass } from '../components/orla-glass';
import { WorkspaceDemo } from '../components/workspace-demo';
import { legalPages } from '../components/legal-copy';
import './journey.css';
import './desk.css';
import './desk-assembly.css';
import './desk-finish.css';

const repo = 'https://github.com/jhonatan-oliveiradev/orla-browser';
const workflow = repo + '/actions/workflows/windows-installer.yml';
const links = [['#walkthrough', 'Inside Orla'], ['#film', 'Film'], ['#demo', 'Live demo'], ['#download', 'Download'], ['#questions', 'Questions']] as const;
const workflows = [
  { icon: PanelsTopLeft, title: 'Leave a project open.', text: 'Put client work and personal tabs in separate workspaces. Switch back without rebuilding either set.' },
  { icon: Columns2, title: 'Keep the reference in view.', text: 'Open the spec beside the site you’re building. Resize the panes instead of switching windows.' },
  { icon: Pipette, title: 'Take a sample from the page.', text: 'Capture the full page or copy a color as HEX, RGB, HSL or OKLCH without installing an extension.' },
];

export default function Home() {
  const download = process.env.ORLA_DOWNLOAD_URL;
  return <div className="desk" id="top">
    <a href="#desk-main" className="skip-link">Skip to content</a>
    <header className="desk-header">
      <div className="desk-width desk-header-inner">
        <a href="#top" className="desk-brand" data-orla-logo><OrlaGlass id="desk-sigil" className="desk-glass" /> <b>Orla</b><span>PREVIEW</span></a>
        <nav aria-label="Main navigation" data-orla-reveal>{links.map(([href, label]) => <a href={href} key={href}>{label}</a>)}</nav>
        <div className="desk-header-actions" data-orla-reveal><DeskMobileMenu links={links} /><a className="desk-button desk-header-github" href={repo}>GitHub</a><a className="desk-button desk-button-fill" href="#download">Get Orla</a></div>
      </div>
    </header>
    <main id="desk-main">
      <section className="desk-hero" aria-labelledby="desk-title">
        <div className="desk-hero-stage">
          <DeskOpening />
          <div className="desk-width desk-hero-inner">
            <div className="desk-release" data-orla-reveal><span>Early preview</span><span>Windows x64</span></div>
            <h1 id="desk-title"><span data-orla-reveal data-orla-line><span>A browser with room</span></span> <span data-orla-reveal data-orla-line><span>for each project.</span></span></h1>
            <div className="desk-hero-bottom">
              <p data-orla-reveal>Group tabs by project, compare two pages in the same window, and capture what’s on screen without an extension.</p>
              <div className="desk-hero-actions" data-orla-reveal><a className="desk-button desk-button-fill" href="#download">Get Orla <ArrowDown size={16} /></a><a className="desk-button" href="#demo">Try the demo <ArrowRight size={16} /></a></div>
            </div>
          </div>
        </div>
        <dl className="desk-width desk-data" data-orla-reveal>
          <div><dt>Platform</dt><dd>Windows x64</dd></div><div><dt>Channel</dt><dd>Experimental preview</dd></div><div><dt>In the browser</dt><dd>Workspaces + split view</dd></div><div><dt>Try online</dt><dd><a href="#demo">No install needed <ArrowUpRight size={14} /></a></dd></div>
        </dl>
      </section>
      <DeskNativeStage />
      <section className="desk-section desk-guides" id="film" aria-labelledby="desk-film-title">
        <div className="desk-width">
          <div className="desk-section-head" data-desk-assemble><div data-desk-piece><p>02 / PRODUCT FILM</p><h2 id="desk-film-title">Make room.</h2></div><p data-desk-piece>A motion study in workspaces, split view, and the new-tab dashboard.</p></div>
          <figure className="desk-film"><video aria-label="Orla product film" controls playsInline preload="none" poster="/orla-assembly/orla-reel-poster.webp" width="1280" height="720" ><source src="/orla-assembly/orla-reel.webm" type="video/webm"/><source src="/orla-assembly/orla-reel.mp4" type="video/mp4"/></video><figcaption>Make Room · 15 seconds · No audio</figcaption></figure>
        </div>
      </section>
      <section className="desk-section desk-guides" id="features" aria-labelledby="desk-features">
        <div className="desk-width">
          <div className="desk-section-head" data-desk-assemble><div data-desk-piece><p>03 / WALKTHROUGH</p><h2 id="desk-features">From tabs to projects.</h2></div><p>Follow six things you can do in Orla, from opening a workspace to docking the inspector.</p></div>
          <DeskTour />
        </div>
      </section>
      <section className="desk-section desk-guides" id="demo" aria-labelledby="desk-demo">
        <div className="desk-width">
          <div className="desk-section-head" data-desk-assemble><div data-desk-piece><p>04 / INTERACTIVE DEMO</p><h2 id="desk-demo">Take the controls.</h2></div><p>Switch between Studio and Research, drag the divider, or search the demo’s saved captures.</p></div>
          <div className="desk-demo-preview tide-demo"><WorkspaceDemo /></div>
        </div>
      </section>
      <section className="desk-section desk-guides" aria-labelledby="desk-use">
        <div className="desk-width">
          <div className="desk-section-head" data-desk-assemble><div data-desk-piece><p>05 / IN PRACTICE</p><h2 id="desk-use">Keep the useful parts near.</h2></div></div>
          <div className="desk-use-grid" data-desk-assemble>{workflows.map(({ icon: Icon, title, text }, index) => <article key={title} data-desk-piece><div><Icon size={20} /><span>0{index + 1}</span></div><h3>{title}</h3><p>{text}</p></article>)}</div>
        </div>
      </section>
      <section className="desk-section desk-download desk-guides" id="download" aria-labelledby="desk-download">
        <div className="desk-width">
          <div className="desk-section-head" data-desk-assemble><div data-desk-piece><p>06 / DOWNLOAD</p><h2 id="desk-download">Orla for Windows.</h2></div><p>An experimental build for Windows x64. Keep your current browser while you try Orla.</p></div>
          <div className="desk-download-card"><div><h3>Windows x64</h3><p>Early preview · Not for sensitive browsing yet</p></div><a className="desk-button desk-button-fill" href={download ?? workflow}>{download ? 'Download preview' : 'View preview builds'} <ArrowUpRight size={16} /></a></div>
        </div>
      </section>
      <section className="desk-section desk-guides" id="questions" aria-labelledby="desk-questions">
        <div className="desk-width desk-faq">
          <div className="desk-section-head" data-desk-assemble><div data-desk-piece><p>07 / BEFORE YOU INSTALL</p><h2 id="desk-questions">Questions.</h2></div></div>
          <div>
            <details><summary>Can I try it without installing? <Plus size={18} /></summary><p>Yes. The <a href="#demo">interactive demo</a> shows the workspace and split-view controls with sample content.</p></details>
            <details><summary>Is this the public release? <Plus size={18} /></summary><p>No. Orla is an early Windows preview, not a stable release or a Microsoft Store listing.</p></details>
            <details><summary>Should I move my passwords over? <Plus size={18} /></summary><p>Not yet. Keep saved passwords in your current browser or password manager while Orla’s credential handling is being validated.</p></details>
            <details><summary>Where do I report a problem? <Plus size={18} /></summary><p>Open an issue on <a href={repo + '/issues'}>GitHub</a> with the preview version and what you were trying to do. Don’t include passwords or private browsing data.</p></details>
          </div>
        </div>
      </section>
    </main>
    <footer className="desk-footer">
      <div className="desk-width">
        <div className="desk-footer-main">
          <div className="desk-footer-identity">
            <a className="desk-brand" href="#top"><OrlaGlass id="desk-footer-sigil" className="desk-glass" /><b>Orla Browser</b></a>
            <p>Pick up where<br />you left off.</p>
            <a className="desk-button desk-button-fill" href="#download">Get Orla <ArrowUpRight size={16} /></a>
          </div>
          <div className="desk-footer-directory">
            <nav aria-label="Explore Orla">
              <p className="desk-footer-label">Explore</p>
              <a href="#walkthrough">Inside Orla <ArrowUpRight size={14} /></a>
              <a href="#film">Product film <ArrowUpRight size={14} /></a>
              <a href="#demo">Live demo <ArrowUpRight size={14} /></a>
            </nav>
            <nav aria-label="Orla resources">
              <p className="desk-footer-label">Resources</p>
              <a href="#questions">Questions <ArrowUpRight size={14} /></a>
              <a href={repo}>GitHub <ArrowUpRight size={14} /></a>
              <a href={repo + '/issues'}>Report an issue <ArrowUpRight size={14} /></a>
              {Object.values(legalPages).map((page) => <a href={page.href} key={page.href}>{page.label} <ArrowUpRight size={14} /></a>)}
            </nav>
          </div>
        </div>
        <div className="desk-footer-end">
          <span className="desk-footer-channel">Windows x64 / Early preview</span>
          <p className="desk-credits">powered by: <a href="https://github.com/jhonatan-oliveiradev">@p3ves</a> and <a href="https://enex.studio">@nx-studio</a></p>
          <a className="desk-footer-top" href="#top">Back to top <ArrowUp size={15} /></a>
        </div>
      </div>
    </footer>
    <DeskAssemble />
  </div>;
}
