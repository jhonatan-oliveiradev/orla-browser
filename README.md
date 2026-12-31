# Orla Browser

Orla é um navegador desktop para Windows com uma barra compacta e abas recolhíveis.

## Rodar no Windows

Instale Node.js, Rust com a toolchain MSVC, os componentes C++ do Visual Studio Build Tools e o WebView2 Runtime. Na raiz do repositório:

```powershell
npm ci
npm run dev
```

`npm run build` compila o executável sem empacotar um instalador. `npm run check` valida os scripts e as regras de interpretação da barra de endereço.

## Instalador do Windows

Em um ambiente de desenvolvimento Windows x64, execute `npm ci` e `npm run build:installer`. O Tauri gera o instalador NSIS em `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/`.

O instalador configura o Orla para o usuário atual e usa a internet para obter o WebView2 caso o runtime esteja ausente. Os builds de teste são gerados sem assinatura de código.

No GitHub Actions, o workflow **Windows validation** executa os testes JavaScript e verifica o código Rust nos PRs. Quando for hora de empacotar uma entrega, uma execução manual do workflow ou o rótulo `windows-preview` em um PR interno gera o instalador, verifica a inicialização do aplicativo instalado e testa busca na página, DevTools, uma extensão local e a restauração de abas e downloads em uma compilação de teste com WebView2 e disponibiliza o artefato **orla-browser-windows-x64**.

## Primeiro recorte

- Nova aba com favoritos de início e interface baseada no [Figma V3](https://www.figma.com/design/z0VTjnV3KAlis2UDNxif9b?node-id=15-29).
- A nova aba oferece **Início**, **Widgets** (hora local, Pomodoro de 25/5 e nota do espaço com prévia Markdown) e **Retomar** (páginas abertas e páginas fechadas na sessão atual).
- O botão **Aparência** troca a aparência entre Lima, Lavanda, Areia, Oceano e Grafite. Escolha uma cor de destaque, densidade compacta e painéis translúcidos ou opacos. As faixas e luzes da Nova Aba só se movem em Início; ficam estáticas com movimento reduzido no sistema ou com a animação desligada no menu. A escolha é salva no dispositivo.
- Arraste o espaço livre da barra superior para mover a janela. Use as bordas e os cantos para redimensionar.
- As ações de fixar abas, favoritar páginas, recolher a lateral, maximizar a janela e controlar o jogo usam ícones animados com Morphicons. Com movimento reduzido, o estado muda imediatamente.
- As abas ficam na lateral. Arraste o divisor ou use as setas do teclado para mudar a largura. O botão na barra de ferramentas recolhe a lateral para mostrar apenas a aba atual. A largura, o estado recolhido e as abas fixadas são restaurados quando você reabre o Orla.
- Navegação HTTP(S) em webviews nativas e controles de histórico por aba. O Orla salva localmente os endereços, a aba selecionada e uma cópia anterior da sessão para recuperação. Ao reiniciar, carrega a aba selecionada e deixa as demais aguardando seleção. O histórico de voltar e avançar recomeça com cada nova execução.
- O painel de abas permite buscar entre as abertas e reabrir a última aba fechada, inclusive após reiniciar. A estrela na barra adiciona ou remove páginas dos favoritos da nova aba. O ícone de um favorito aparece após visitar o site; o Orla reaproveita o PNG fornecido pelo WebView2 e guarda uma cópia pequena apenas para origens favoritas. Não usa serviço externo de favicons nem abre sites em segundo plano; antes da visita, usa uma inicial quando não há ícone local. GitHub, MDN e Figma vêm com ícones locais.
- No Windows, use Ctrl+L para focar a barra de endereço, Ctrl+T para abrir aba, Ctrl+W para fechar e Ctrl+Shift+T para reabrir, inclusive com foco dentro de um site. Use as setas e Enter para escolher sugestões locais.
- Nos widgets, o Pomodoro conserva o horário de término ao trocar de aba ou reabrir o Orla. Os ciclos não começam sozinhos. No fim do ciclo o Orla destaca o relógio ou mostra **Ver Pomodoro**. Se a janela não estiver em foco, sinaliza pela barra de tarefas do Windows sem ativar a janela. As notas guardam o texto Markdown original por espaço. **Prévia Markdown** exibe títulos, negrito, itálico, listas, citações e código, sem renderizar HTML ou abrir links.
- **Espaços de trabalho** organizam abas e fixados pela lateral. É possível criar e renomear espaços, mover a aba atual e excluir espaços vazios. O Orla restaura cada conjunto e o último espaço ativo. Favoritos e histórico são compartilhados.
- Em **Espaços de trabalho → Criar espaço a partir de links**, informe um nome e cole até 100 URLs HTTP(S), uma por linha. Revise as contagens de válidos, repetidos e inválidos, depois confirme. O Orla cria um espaço separado com a nova aba selecionada: cada link será carregado apenas quando você escolher a aba correspondente. A lista não altera os espaços anteriores.
- Em **Retomar → Sessões salvas**, guarde e reabra cópias das abas, dos fixados e das notas de um espaço. É possível exportar e importar os arquivos JSON do Orla. Cada sessão reaberta aparece em um novo espaço.
- A barra de endereços procura abas e nomes de espaços. Em **Início → Favoritos → Importar favoritos**, selecione o HTML de favoritos exportado pelo Vivaldi (menu **Arquivo → Exportar favoritos**) ou por outro navegador. Confira a prévia e confirme para preservar a hierarquia das pastas que contêm links novos. O Orla ignora protocolos diferentes de HTTP(S), não duplica URLs e não move favoritos existentes. Se houver repetições no arquivo, é mantida a primeira ocorrência. Use **Desfazer última importação** nesta execução para remover apenas os favoritos adicionados por ela. Se a opção de exportar não aparecer no Vivaldi, abra `vivaldi://about`, localize a pasta do perfil e **copie só o arquivo `Bookmarks`**. No Orla, expanda **Não encontrou a opção de exportar no Vivaldi?** e selecione a cópia. A mesma prévia mostra o que entra antes de confirmar. A importação é local: o Orla não abre nem altera o perfil, não importa a lixeira, senhas, histórico ou configurações e não envia o arquivo pela rede.
- A barra sugere abas abertas, favoritos e visitas locais. O painel **Retomar** inclui as últimas 500 visitas, com filtro e opções de apagar uma visita ou limpar tudo.
- Em **Nova aba → Configurar para começar** ou **Aparência → Configuração rápida**, escolha manualmente o tema, a densidade, como a barra lateral abre e a busca padrão. A prévia não altera nada; **Aplicar preferências** salva as escolhas neste dispositivo. O Orla não lê nem muda as preferências do Vivaldi. Busca padrão oferece Orla, DuckDuckGo, Google ou Bing sem enviar consultas até você pesquisar.
- Com a busca padrão **Orla**, digite uma pesquisa na barra ou na Nova Aba para abrir a **Busca do Orla**. Em **Configurar provedor**, informe o endereço de uma instância SearXNG com JSON ativado em `search.formats`. O Orla envia apenas a consulta confirmada e oferece o DuckDuckGo como ação separada. Um provedor HTTPS remoto ou uma instância HTTP no próprio computador são aceitos. O Orla não inclui uma instância SearXNG hospedada.
- Abra o **DevTools** integrado com **F12**, **Ctrl+Shift+I** ou pelo botão na barra. O painel inferior inspeciona o DOM e os estilos computados, exibe mensagens do console e permite executar JavaScript na aba ativa. **Rede** lista as requisições capturadas enquanto o painel está aberto.
- O painel Agente é apenas informativo. A interface local tem permissões próprias e os webviews de sites não recebem acesso aos comandos do aplicativo.
- Links HTTP(S) que pedem uma nova janela em resposta a uma ação do usuário abrem uma aba. Pop-ups automáticos continuam bloqueados. O histórico de downloads persiste entre execuções e permite acompanhar, cancelar e localizar arquivos concluídos. Um download deixado em andamento aparece como interrompido após reabrir.
- Quando a navegação falhar, a aba mostra **Tentar novamente** e o jogo offline **Sinal de Volta**. Use Espaço, ↑ ou **Pular** para saltar sobre as antenas e coletar sinais. Segure ↓, S ou **Agachar** para passar sob drones. O recorde fica no dispositivo; a arte editável está em [Sinal de Volta](art/sinal-de-volta/README.md).
- Em **Aparência → Provedor de busca** você pode testar uma instância SearXNG antes de salvá-la. O teste envia a consulta padrão `Orla`.

## Busca na página e extensões

- **Captura e conta-gotas** (ícone de moldura na barra): escolha **Área visível** ou **Página inteira** e baixe ou copie o PNG. Em **Conta-gotas**, clique no pixel da prévia ou use as setas; escolha e copie HEX, RGB, HSL ou OKLCH; apenas a aba ou o painel ativo é capturado, não a área de trabalho. O Orla não envia a imagem, e fechar a prévia descarta a captura da memória da interface. Páginas muito longas podem exceder o limite de captura inteira; use a área visível nesse caso.
- Use **Ctrl+F** para localizar texto na aba. **Enter** e **Shift+Enter** percorrem as ocorrências. **Esc** fecha a busca.
- Em **Extensões**, selecione a pasta de uma extensão descompactada que contém `manifest.json`. É possível desativá-la, reativá-la e removê-la. Mantenha a pasta no local original.
- O perfil WebView2 dos sites fica separado da interface do Orla. A atualização preserva os dados do Orla, mas os sites podem pedir login novamente. A instalação é por pasta. Dependendo da extensão, recursos que exigem um botão ou pop-up do Chrome podem ficar indisponíveis.

### DevTools e ações da página

- **DevTools completo** abre a janela de desenvolvimento do Microsoft Edge WebView2 para a aba HTTP(S) ativa. O painel de inspeção rápido do Orla continua disponível em **F12**. Este botão não está disponível na janela privada nem para páginas internas.

- Em **DevTools → Posição**, encaixe o painel embaixo, à esquerda ou à direita. Arraste o divisor ou use as setas com o foco nele. O Orla lembra a posição e o tamanho.
- **Elementos** destaca o nó na página ao apontar ou focar na árvore. O painel de estilos alterna entre valores computados e regras CSS que correspondem ao nó.
- **Console** filtra texto e nível. Use as setas para percorrer as expressões enviadas na aba em inspeção. **Rede** mostra estados e permite abrir os detalhes de cada requisição, incluindo protocolo, duração e bytes quando disponíveis.
- **Ações da página** reúne zoom, duplicação e cópia do endereço. O zoom é salvo por domínio e aceita **Ctrl++**, **Ctrl+-** e **Ctrl+0**. Use **Ctrl+Tab** e **Ctrl+Shift+Tab** para alternar abas do espaço atual.
- **Extensões** mostra nome, versão e permissões declaradas no manifesto antes de confirmar a instalação de uma pasta local.

### Organização de abas

- Arraste uma aba pela barra lateral para reordená-la dentro do seu grupo. Com foco na aba, use **Alt+↑** ou **Alt+↓**. A ordem é restaurada ao reabrir o Orla.
- Abra **Ações da aba** pelo botão ao lado dela, com o botão direito ou com **Shift+F10**. O menu permite fixar, duplicar, reordenar, mover para outro espaço ou fechar a aba. O botão do meio também fecha a aba.

### Tela dividida por espaço

No menu de outra aba deste espaço, escolha **Abrir lado a lado**. Arraste o divisor (ou use as setas com foco nele) para ajustar as larguras. Use os títulos dos painéis para alternar o foco. Ao selecionar uma aba fora do par, o Orla volta temporariamente ao modo de uma aba; volte a uma das abas do par para restaurá-lo. O par e a proporção são salvos por espaço, inclusive em sessões exportadas. Fechar ou mover uma das abas encerra o par.

- Use **Ctrl+Shift+K** ou a lupa da barra para encontrar abas e espaços por nome ou endereço.
- Em **Favoritos → Gerenciar**, crie e renomeie pastas, mova favoritos e subpastas e exporte para o formato HTML de favoritos. A importação HTML preserva a hierarquia.
- Nas ações da página, use **Modo de leitura** para simplificar artigos com texto detectável e ajustar fonte, tamanho e largura. **Salvar para ler depois** guarda o endereço em **Retomar**, no espaço atual.
- Ao criar um espaço, marque **Usar perfil de navegação separado** para ter cookies e logins próprios. Mover uma aba entre perfis recarrega a página no destino. As extensões do perfil padrão não são carregadas nesses espaços.
- Pressione **Ctrl+Shift+N** ou selecione **Nova janela privada** nos espaços. A janela oferece uma página e controles de navegação e mantém as visitas fora da sessão e do histórico do Orla. Arquivos baixados permanecem no dispositivo.

### Capturas de pesquisa

Selecione um trecho de uma página e pressione **Ctrl+Shift+Y**. Você pode editar o trecho ou acrescentar uma nota antes de salvar. Também pode usar **Ações da página → Capturar referência** para guardar só a referência.

As capturas ficam em **Retomar**, no espaço em que foram salvas, e podem ser encontradas pelo texto ou pela nota em **Ctrl+Shift+K**. Ao exportar um projeto, suas capturas seguem junto no arquivo de sessão.
