import { ArrowDownRight, ArrowUpRight, CornerUpLeft, Download, Plus } from 'lucide-react';
import { FeatureCatalog } from '../components/feature-catalog';
import { TideExperience } from '../components/tide-experience';
import { TideSigil } from '../components/tide-sigil';
import { TideWater } from '../components/tide-water';
import { WorkspaceDemo } from '../components/workspace-demo';

const repository = 'https://github.com/jhonatan-oliveiradev/orla-browser';
const download = process.env.ORLA_DOWNLOAD_URL;
const previews = `${repository}/actions/workflows/windows-installer.yml`;

function Brand() {
  return <a href="#inicio" className="tide-brand" aria-label="Orla Browser, início">
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M26.9 6.35a15.2 15.2 0 1 0 .2 27.2M24.9 12a9.6 9.6 0 1 0 .2 15.8M29 20h7.1" stroke="currentColor" strokeWidth="2.9" strokeLinecap="round" />
    </svg><span>orla.</span>
  </a>;
}

export default function Home() {
  return (
    <TideExperience>
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <header className="tide-header">
        <div className="tide-shell tide-nav">
          <Brand />
          <nav aria-label="Capítulos" className="tide-chapters">
            <a data-chapter-link href="#inicio" aria-current="location"><span>01</span> Início</a>
            <a data-chapter-link href="#demo"><span>02</span> Demo</a>
            <a data-chapter-link href="#recursos"><span>03</span> Recursos</a>
          </nav>
          <a data-chapter-link href="#baixar" className="tide-get">Prévia <ArrowUpRight size={16} /></a>
        </div>
        <div className="tide-progress" aria-hidden="true" />
      </header>
      <main id="conteudo">
        <section className="tide-hero tide-shell" id="inicio" aria-labelledby="hero-title">
          <div className="tide-intro" data-tide-intro>
            <p className="tide-kicker"><i /> Navegador para Windows</p>
            <h1 id="hero-title" tabIndex={-1}>A web, em<br /> <em>outro ritmo.</em></h1>
            <p>Um espaço pra cada projeto. Uma janela que lembra de onde você parou.</p>
            <a className="tide-button" href="#demo">Experimentar o Orla <ArrowDownRight size={20} /></a>
          </div>
          <figure className="tide-portal" data-tide-portal aria-label="Símbolo do Orla feito de três peças de vidro sobre a água">
            <TideWater />
            <div className="tide-glass" aria-hidden="true">
              <div className="tide-topline"><span /><span /><span /><b>orla / superfície</b></div>
              <TideSigil id="tide-opening-glass" scene="opening" />
              <p>Vidro e maré <span>01</span></p>
            </div>
            <div className="tide-aperture" data-tide-opening-mark aria-hidden="true">
              <TideSigil id="tide-aperture-glass" />
            </div>
          </figure>
          <div className="tide-hero-base"><span>01 / Superfície</span><span>Role para explorar <ArrowDownRight size={14} /></span></div>
        </section>
        <section className="tide-room" id="demo" aria-labelledby="demo-title">
          <div className="tide-shell">
            <div className="tide-heading">
              <div>
                <p className="tide-kicker"><i /> 02 / Dentro do Orla</p>
                <h2 id="demo-title">Da maré<br /><em>ao seu espaço.</em></h2>
              </div>
              <p>Entre no Estúdio, troque para Pesquisa e compare duas páginas lado a lado. É o Orla em movimento, sem instalar nada.</p>
            </div>
            <div className="tide-demo" data-tide-demo><WorkspaceDemo /></div>
          </div>
        </section>
        <section id="recursos" className="tide-index" aria-labelledby="features-title">
          <div className="tide-shell">
            <div className="tide-heading">
              <div>
                <p className="tide-kicker"><i /> 03 / Inventário</p>
                <h2 id="features-title">O que cabe<br /><em>na mesma janela.</em></h2>
              </div>
              <p>Espaços, capturas, busca e ferramentas pra desenvolver. Abra cada recurso e veja o que ele faz.</p>
            </div>
            <FeatureCatalog />
            <div className="faq tide-faq" id="perguntas" aria-labelledby="faq-title">
              <h2 id="faq-title">Antes de instalar</h2>
              <div>
                <details><summary>Em quais sistemas o Orla funciona?<Plus size={19} /></summary><p>A prévia é para Windows x64. Se o WebView2 Runtime estiver ausente, o instalador pode baixá-lo durante a instalação.</p></details>
                <details><summary>Onde ficam as sessões e as capturas?<Plus size={19} /></summary><p>Elas ficam no dispositivo. Você pode exportar uma sessão do Orla em JSON e reabri-la em outra instalação.</p></details>
                <details><summary>Posso instalar extensões?<Plus size={19} /></summary><p>Escolha a pasta de uma extensão descompactada. A compatibilidade depende dos recursos disponíveis no WebView2.</p></details>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer className="tide-footer" id="baixar" data-tide-final aria-labelledby="footer-title">
        <div className="tide-shell">
          <div className="tide-finale">
            <div className="tide-final-copy">
              <p className="tide-kicker"><i /> 04 / De volta à superfície</p>
              <h2 id="footer-title">Até a<br /><em>próxima aba.</em></h2>
              <p>Prévia experimental para Windows x64.</p>
              <a className="tide-button" href={download ?? previews}>
                {download ? <><Download size={19} /> Baixar prévia</> : <>Ver prévias no GitHub <ArrowUpRight size={18} /></>}
              </a>
            </div>
            <div className="tide-rejoin">
              <div className="tide-ring" aria-hidden="true"><TideSigil id="tide-closing-glass" scene="closing" /></div>
              <a href="#inicio" data-tide-replay className="tide-replay"><CornerUpLeft size={17} /> Voltar ao início e rever a abertura</a>
            </div>
          </div>
          <div className="tide-colophon">
            <Brand />
            <p>Orla Browser <span>•</span> Windows x64</p>
            <nav aria-label="Rodapé"><a href="#demo">Demo</a><a href="#perguntas">Perguntas</a><a href={repository}>GitHub <ArrowUpRight size={14} /></a></nav>
          </div>
        </div>
      </footer>
    </TideExperience>
  );
}
