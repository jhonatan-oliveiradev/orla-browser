# Site do Orla Browser

Esta aplicação Next.js usa o App Router, React, TypeScript, Tailwind CSS e Motion. Ela é independente do aplicativo desktop.

```sh
cd website
npm ci
npm run dev
```

Acesse http://localhost:3000. Para validar a compilação de produção, execute `npm run build`.

Na Vercel, selecione o preset **Next.js** e configure `website` como **Root Directory**. Use Node.js 22 ou posterior. A página não depende de banco de dados nem de credenciais.

Sem `ORLA_DOWNLOAD_URL`, o botão aponta para o histórico de prévias no GitHub Actions, sem prometer um instalador disponível. Configure uma URL de prévia aprovada para destacar um instalador específico. Revise o texto e o fluxo antes de um lançamento oficial.

A demonstração usa dados de exemplo e três cenas na mesma janela. Pode ser explorada por abas, teclado ou em um tour iniciado pelo visitante. O tour pausa quando a janela sai da tela, a guia fica oculta ou o visitante interage com a demonstração. A ilustração da costa usa SVG local e CSS. A abertura não atrasa o acesso às ações nem inicia o tour sozinha. A preferência por movimento reduzido remove as transições entre as cenas.

A abertura Órbita de Vidro usa GSAP. Em desktop compatível, um único canvas WebGL desenha o espaço e o mesmo símbolo 3D na abertura e no rodapé. A cena é opcional: dispositivos de toque, sem WebGL ou com movimento reduzido mantêm a navegação e a demo em HTML e SVG. O botão no rodapé repete a abertura sem capturar a rolagem.

The English landing uses self-hosted Space Grotesk. Desktop motion adds a five-stop, scroll-driven feature guide; keyboard chapter buttons jump directly to each stop. Mobile and reduced-motion visitors get the same feature copy as a standard list.
