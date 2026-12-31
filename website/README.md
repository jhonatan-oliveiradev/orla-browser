# Site do Orla Browser

Esta aplicação Next.js usa o App Router, React, TypeScript, Tailwind CSS e Motion. Ela é independente do aplicativo desktop.

```sh
cd website
npm ci
npm run dev
```

Acesse http://localhost:3000. Para validar a compilação de produção, execute `npm run build`.

Na Vercel, selecione o preset **Next.js** e configure `website` como **Root Directory**. Use Node.js 22 ou posterior. A página não depende de banco de dados nem de credenciais.

## Download

Os botões de download apontam para o GitHub Releases do repositório [orla-releases](https://github.com/jhonatan-oliveiradev/orla-releases), não para o GitHub Actions: os artefatos do Actions pedem login e expiram em 7 dias.

- `ORLA_DOWNLOAD_URL`: link direto do instalador publicado numa release, por exemplo `https://github.com/jhonatan-oliveiradev/orla-releases/releases/download/v0.1.0/<arquivo>-setup.exe`. Links do Actions são ignorados.
- `ORLA_DOWNLOAD_VERSION` e `ORLA_DOWNLOAD_SIZE` (opcionais): versão e tamanho mostrados ao lado do botão, como `0.1.0` e `6.8 MB`.
- `ORLA_SITE_URL` (opcional): endereço público do site, usado no canonical, no sitemap e no cartão social. O padrão é `https://orla-browser.apps.enex.studio`.

Sem `ORLA_DOWNLOAD_URL`, o botão abre a página da última release do orla-releases. A seção também avisa sobre o alerta do SmartScreen, porque o build ainda não é assinado.

## Inside Orla

A home tem uma demonstração só: a janela da seção "Inside Orla", com seis capítulos (espaços, tela dividida, captura e cor, sessões, busca de abas e DevTools). Em desktop compatível a rolagem passa pelos capítulos; no celular e com movimento reduzido, os números embaixo da janela trocam o capítulo. Capturas reais em `public/orla-screens/` substituem a tela desenhada de cada capítulo; veja o README da pasta.

A abertura com o logo de partículas toca uma vez por sessão do navegador, e o título fica visível desde o início.

A abertura Órbita de Vidro usa GSAP. Em desktop compatível, um único canvas WebGL desenha o espaço e o mesmo símbolo 3D na abertura e no rodapé. A cena é opcional: dispositivos de toque, sem WebGL ou com movimento reduzido mantêm a navegação e a demo em HTML e SVG. O botão no rodapé repete a abertura sem capturar a rolagem.

The English landing uses self-hosted Space Grotesk. Desktop motion adds a five-stop, scroll-driven feature guide; keyboard chapter buttons jump directly to each stop. Mobile and reduced-motion visitors get the same feature copy as a standard list.
