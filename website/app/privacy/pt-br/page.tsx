import type { Metadata } from 'next';
import Link from 'next/link';
import { legalContact, legalController } from '../../../components/legal-copy';
import styles from '../../../components/legal-page.module.css';

export const metadata: Metadata = {
  title: 'Política de privacidade | Orla Browser',
  description: 'Como os dados são tratados no Orla para Windows e no site do Orla.',
};

const sections = [
  ['Dados neste dispositivo', 'O Orla guarda preferências, favoritos, histórico de navegação e de downloads, abas de espaços de trabalho, sessões salvas e notas no seu dispositivo. O Microsoft Edge WebView2 também gerencia dados dos sites, como cookies e cache. Sessões exportadas, capturas e downloads ficam nos locais em que você os salva.'],
  ['Sites e pesquisas', 'Quando você abre um site, ele recebe suas requisições, as informações de rede necessárias para responder e o que você envia. Os termos que você pesquisa vão para o provedor que você usa. Cada serviço tem sua própria política.'],
  ['Microsoft Edge WebView2 e SmartScreen', 'O Orla usa o Microsoft Edge WebView2 Runtime para exibir sites. O WebView2 envia dados de diagnóstico à Microsoft; os diagnósticos opcionais seguem Configurações do Windows → Privacidade e segurança → Diagnóstico e comentários. O Orla usa o Microsoft Defender SmartScreen pelo WebView2. Para verificar conteúdo potencialmente perigoso, o SmartScreen coleta e envia informações à Microsoft conforme a Declaração de Privacidade e a documentação vinculadas abaixo.'],
  ['Janela privada', 'A janela privada usa uma sessão separada. Ela não oculta sua atividade dos sites, do operador da rede nem do provedor de internet. Arquivos que você baixa ou salva podem permanecer no dispositivo.'],
  ['Site do Orla e suporte', 'Ao acessar o site do Orla, a infraestrutura de hospedagem processa dados técnicos da requisição, como o endereço IP, para entregar a página. Se você nos procurar, usamos as informações que você enviar para responder e acompanhar seu pedido. Não inclua senhas, chaves de API nem histórico pessoal em pedidos de suporte.'],
  ['Suas escolhas e seus direitos', 'Você pode apagar o histórico de navegação no painel Retomar e remover os arquivos que exportar ou baixar. Para dúvidas ou pedidos de acesso, correção ou exclusão de dados tratados pelo Orla, use o contato abaixo. Seus direitos dependem da legislação aplicável.'],
] as const;

export default function PrivacyPtBrPage() {
  return (
    <div lang="pt-BR" className={styles.shell}>
      <header className={styles.header}>
        <Link href="/">← Orla Browser</Link>
        <nav aria-label="Informações legais">
          <Link href="/privacy" lang="en">Privacy in English</Link>
          <Link href="/terms" lang="en">Terms</Link>
          <Link href="/cookies" lang="en">Cookies</Link>
        </nav>
      </header>
      <main className={styles.main}>
        <p className={styles.eyebrow}>NX Studio / Orla Browser</p>
        <h1>Política de privacidade</h1>
        <p className={styles.intro}>Esta política cobre a versão prévia do Orla para Windows e o site do Orla. Ela não cobre os serviços nem as páginas que você abre no navegador.</p>
        <p><strong>Controlador de dados:</strong> {legalController}. Para pedidos de privacidade, use o <a href={legalContact}>canal de contato da ENEX</a>.</p>
        {sections.map(([title, body]) => <section key={title}><h2>{title}</h2><p>{body}</p></section>)}
        <ul>
          <li><a href="https://privacy.microsoft.com/pt-br/privacystatement">Declaração de Privacidade da Microsoft</a></li>
          <li><a href="https://learn.microsoft.com/pt-br/microsoft-edge/webview2/concepts/data-privacy">Dados e privacidade no WebView2</a></li>
          <li><a href="https://learn.microsoft.com/pt-br/microsoft-edge/privacy-whitepaper/#microsoft-defender-smartscreen">Microsoft Defender SmartScreen</a></li>
        </ul>
      </main>
      <footer className={styles.footer}><a href={legalContact}>Fale com a NX Studio</a></footer>
    </div>
  );
}
