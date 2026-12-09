import { ArrowDown, ArrowUpRight, Download, Plus } from 'lucide-react';
import { FeatureCatalog } from '../components/feature-catalog';
import { HorizonScene } from '../components/horizon-scene';
import { WorkspaceDemo } from '../components/workspace-demo';

const repository = 'https://github.com/jhonatan-oliveiradev/orla-browser';
const download = process.env.ORLA_DOWNLOAD_URL;
const previews = `${repository}/actions/workflows/windows-installer.yml`;

function Mark() {
  return <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className="brand-mark">
    <path d="M26.9 6.35a15.2 15.2 0 1 0 .2 27.2M24.9 12a9.6 9.6 0 1 0 .2 15.8M29 20h7.1" stroke="currentColor" strokeWidth="2.9" strokeLinecap="round" />
  </svg>;
}

function Brand() {
  return <a href="#" className="brand inline-flex items-center gap-1.5" aria-label="Orla Browser, início"><Mark /><span>orla<span className="brand-period">.</span></span></a>;
}

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <header className="site-header">
        <div className="shell flex items-center justify-between">
          <Brand />
          <nav aria-label="Navegação principal" className="nav-links flex items-center">
            <a href="#demo">Demonstração</a><a href="#recursos">Recursos</a>
          </nav>
          <a href="#baixar" className="header-cta inline-flex items-center gap-2">Prévia <Download size={15} /></a>
        </div>
      </header>
      <main id="conteudo">
        <section className="horizon" aria-labelledby="hero-title">
          <HorizonScene />
          <div className="shell horizon-intro">
            <p className="horizon-kicker"><span /> Orla Browser <span className="horizon-kicker-rule" /> Windows x64</p>
            <h1 id="hero-title">Menos ruído.<br /><em>Mais espaço pra navegar.</em></h1>
            <p className="horizon-description">Um navegador que organiza suas abas por projeto e guarda o ponto de onde você parou.</p>
            <div className="horizon-actions">
              <a className="primary-button inline-flex items-center gap-2" href="#demo">Experimentar a demo <ArrowDown size={16} /></a>
              <a className="demo-link inline-flex items-center gap-2" href="#baixar">Conhecer a prévia <ArrowUpRight size={15} /></a>
            </div>
          </div>
          <div className="shell horizon-demo" id="demo">
            <div className="horizon-demo-heading">
              <div>
                <p className="horizon-index"><span /> 01 / Em ação</p>
                <h2>Um espaço para cada projeto.</h2>
              </div>
              <p>Troque de espaço, abra duas páginas lado a lado ou faça uma captura. É uma demonstração, sem instalar nada.</p>
            </div>
            <WorkspaceDemo />
          </div>
        </section>
        <section id="recursos" className="features" aria-labelledby="features-title">
          <div className="shell">
            <div className="section-heading">
              <h2 id="features-title">O que vem<br /> no <em>Orla.</em></h2>
              <p>Da primeira aba à próxima sessão, explore as ferramentas que cabem na mesma janela.</p>
            </div>
            <FeatureCatalog />
          </div>
        </section>
        <section className="install" id="baixar" aria-labelledby="install-title">
          <div className="shell install-inner">
            <Mark />
            <div>
              <p className="kicker">Prévia para Windows x64</p>
              <h2 id="install-title">Abra seu<br />primeiro espaço.</h2>
            </div>
            <div className="install-action">
              <a className="primary-button inline-flex items-center gap-2.5" href={download ?? previews}>
                {download ? <Download size={18} /> : <ArrowUpRight size={18} />}
                {download ? 'Baixar prévia para Windows' : 'Ver prévias no GitHub'}
              </a>
              <p>{download
                ? 'Versão de avaliação para Windows x64, não é o lançamento oficial.'
                : 'As prévias são experimentais. O lançamento oficial ainda não está disponível.'}</p>
            </div>
          </div>
        </section>
        <section className="shell faq" id="perguntas" aria-labelledby="faq-title">
          <h2 id="faq-title">Antes de instalar</h2>
          <div>
            <details><summary>Em quais sistemas o Orla funciona?<Plus size={19} /></summary><p>A prévia é para Windows x64. Se o WebView2 Runtime estiver ausente, o instalador pode baixá-lo durante a instalação.</p></details>
            <details><summary>Onde ficam as sessões e as capturas?<Plus size={19} /></summary><p>Elas ficam no dispositivo. Você pode exportar uma sessão do Orla em JSON e reabri-la em outra instalação.</p></details>
            <details><summary>Posso instalar extensões?<Plus size={19} /></summary><p>Sim. No painel de extensões, escolha a pasta de uma extensão descompactada. A compatibilidade depende dos recursos disponíveis no WebView2.</p></details>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="shell footer-inner">
          <div><Brand /><p>Navegador para Windows.</p></div>
          <nav aria-label="Produto"><h2>Produto</h2><a href="#demo">Demonstração</a><a href="#recursos">Recursos</a><a href="#baixar">Baixar</a></nav>
          <nav aria-label="Documentação"><h2>Documentação</h2><a href="#perguntas">Perguntas frequentes</a><a href={repository} className="inline-flex items-center gap-1">GitHub <ArrowUpRight size={14} /></a></nav>
        </div>
      </footer>
    </>
  );
}
