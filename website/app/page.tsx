import { ArrowDownRight, ArrowUpRight, CornerUpLeft, Download, Plus } from 'lucide-react';
import { OrbitScene } from '../components/orbit-scene';
import { TideExperience } from '../components/tide-experience';
import { TideSigil } from '../components/tide-sigil';
import { WorkspaceDemo } from '../components/workspace-demo';

const repository = 'https://github.com/jhonatan-oliveiradev/orla-browser';
const download = process.env.ORLA_DOWNLOAD_URL;
const previews = `${repository}/actions/workflows/windows-installer.yml`;
const records = [
  ['Espaços de trabalho', 'Separe o que é trabalho, pesquisa e vida pessoal. Ao voltar a um espaço, suas abas continuam organizadas nele.'],
  ['Tela dividida', 'Coloque duas páginas na mesma janela e arraste o divisor até encontrar a proporção certa.'],
  ['Captura e cor', 'Capture uma página e copie uma cor da imagem em HEX, RGB, HSL ou OKLCH.'],
  ['Sessões e referências', 'Reabra seu espaço de onde parou, busque referências salvas ou leve uma sessão em JSON.'],
  ['Ferramentas de desenvolvimento', 'Inspecione uma página sem sair da janela. Extensões locais dependem da compatibilidade do WebView2.'],
] as const;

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
      <OrbitScene />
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
            <p className="tide-kicker"><i /> Orla / navegador para Windows</p>
            <h1 id="hero-title" tabIndex={-1}>Suas abas,<br /><em>em órbita.</em></h1>
            <p>Separe pesquisa, trabalho e vida pessoal. O Orla guarda o ponto de cada projeto pra você voltar quando quiser.</p>
            <a className="tide-button" href="#demo">Entrar na demo <ArrowDownRight size={20} /></a>
          </div>
          <figure className="tide-portal orbit-object" data-tide-portal data-sculpture="hero" aria-label="O símbolo do Orla em três peças de vidro">
            <div className="orbit-rings" aria-hidden="true"><i /><i /><i /></div>
            <div className="tide-glass orbit-fallback" aria-hidden="true">
              <TideSigil id="tide-opening-glass" scene="opening" />
            </div>
            <div className="tide-aperture" data-tide-opening-mark aria-hidden="true">
              <TideSigil id="tide-aperture-glass" />
            </div>
            <span className="orbit-prompt" aria-hidden="true">＋ &nbsp; Mova o cursor</span>
          </figure>
          <div className="tide-hero-base"><span>01 / Órbita</span><span>Role para explorar <ArrowDownRight size={14} /></span></div>
        </section>
        <section className="tide-room" id="demo" aria-labelledby="demo-title">
          <div className="tide-shell">
            <div className="tide-heading">
              <div>
                <p className="tide-kicker"><i /> 02 / Dentro do Orla</p>
                <h2 id="demo-title">Ajuste <em>a janela.</em></h2>
              </div>
              <p>Troque de espaço. Divida a tela. Arraste o divisor. O que você fizer aqui é só demonstração: não precisa instalar nada.</p>
            </div>
            <div className="orbit-demo-label"><span>Ambiente de demonstração</span><span>01 — 03</span></div>
            <div className="tide-demo" data-tide-demo><WorkspaceDemo /></div>
          </div>
        </section>
        <section id="recursos" className="tide-index" aria-labelledby="features-title">
          <div className="tide-shell orbit-index">
            <div className="orbit-index-copy">
              <p className="tide-kicker"><i /> 03 / Inventário</p>
              <h2 id="features-title">Mais espaço,<br /><em>menos desvio.</em></h2>
              <p>As ferramentas ficam onde você está trabalhando: na janela do Orla.</p>
            </div>
            <ol className="orbit-records">
              {records.map(([title, detail], index) => <li key={title}><details>
                <summary><span aria-hidden="true">{String(index+1).padStart(2, '0')}</span>{title}<Plus size={20} /></summary>
                <p>{detail}</p>
              </details></li>)}
            </ol>
          </div>
        </section>
      </main>
      <footer className="tide-footer" id="baixar" data-tide-final aria-labelledby="footer-title">
        <div className="tide-shell">
          <div className="tide-finale">
            <div className="tide-final-copy">
              <p className="tide-kicker"><i /> 04 / Reentrada</p>
              <h2 id="footer-title">Até a<br /><em>próxima aba.</em></h2>
              <p>Prévia experimental para Windows x64.</p>
              <a className="tide-button" href={download ?? previews}>
                {download ? <><Download size={19} /> Baixar prévia</> : <>Ver prévias no GitHub <ArrowUpRight size={18} /></>}
              </a>
            </div>
            <div className="tide-rejoin">
              <div className="tide-ring orbit-object" data-sculpture="footer" aria-hidden="true">
                <div className="orbit-rings"><i /><i /><i /></div>
                <div className="orbit-fallback"><TideSigil id="tide-closing-glass" scene="closing" /></div>
              </div>
              <a href="#inicio" data-tide-replay className="tide-replay"><CornerUpLeft size={17} /> Voltar ao início e rever a abertura</a>
            </div>
          </div>
          <div className="tide-colophon">
            <Brand />
            <p>Orla Browser <span>•</span> Windows x64</p>
            <nav aria-label="Rodapé"><a href="#demo">Demo</a><a href="#recursos">Recursos</a><a href={repository}>GitHub <ArrowUpRight size={14} /></a></nav>
          </div>
        </div>
      </footer>
    </TideExperience>
  );
}
