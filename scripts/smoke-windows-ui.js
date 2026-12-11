(async () => {
  const { url, extension, phase } = window.orlaSmoke;
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const get = (selector) => document.querySelector(selector);
  const contains = (selector, value) => get(selector)?.innerText.includes(value);
  const click = (selector) => get(selector).click();
  const fill = (selector, value) => {
    const field = get(selector);
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const shortcut = (key, ctrlKey = false) => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey, bubbles: true }));
  };

  async function until(message, check, timeout = 10000) {
    const end = Date.now() + timeout;
    let lastError;
    while (Date.now() < end) {
      try {
        if (await check()) return;
      } catch (error) {
        lastError = String(error.message ?? error);
      }
      await delay(125);
    }
    throw new Error(message + (lastError ? ' (' + lastError + ')' : ''));
  }

  function activeTabId() {
    return Number(get('#tab-list [aria-current="true"]')?.dataset.tabId);
  }

  function browserState() {
    return JSON.stringify({
      dialogs: [...document.querySelectorAll('dialog[open]')].map(({ id }) => id),
      page: get('#address')?.value,
      activeTab: activeTabId(),
      savedPair: splitSnapshot(),
      shownPair: {
        visible: !get('#split-view').hidden,
        left: get('#split-left-title').textContent,
        right: get('#split-right-title').textContent,
        ratio: get('#split-divider').getAttribute('aria-valuenow'),
        activeLeft: get('#split-left-title').getAttribute('aria-current'),
      },
      shell: get('#status').hidden ? '' : get('#status').textContent,
      find: get('#find-status').textContent,
      findError: get('#find-status').title,
      devtoolsOpen: !get('#devtools-panel').hidden,
      devtools: get('#devtools-status').textContent,
      tree: get('#devtools-tree')?.textContent.trim().slice(0, 300),
      offline: {
        open: !get('#offline-view').hidden,
        activeElement: document.activeElement?.id,
        focused: document.hasFocus(),
        visibility: document.visibilityState,
        play: get('#offline-play-label').textContent,
        held: get('#offline-duck').hasAttribute('data-held'),
        message: get('#offline-message').textContent,
      },
    });
  }

  function evaluatePage(expression) {
    return window.__TAURI__.core.invoke('devtools_action', {
      id: activeTabId(),
      action: 'evaluate',
      expression,
    });
  }

  async function navigateLogin(path, title) {
    const address = new URL(path, url).href;
    fill('#address', address);
    get('#address-form').requestSubmit();
    await until('A página de login de teste não abriu: ' + title, () =>
      get('#address').value === address && contains('#tab-list', title)
    );
    if (get('#devtools-panel').hidden) shortcut('F12');
    await until('O documento de login não ficou pronto.', async () => (
      await evaluatePage('location.href === ' + JSON.stringify(address) + ' && document.readyState === "complete"')
    ).text === 'true');
  }

  async function exerciseLogin() {
    await navigateLogin('/orla-test-login', 'Entrada de teste');
    await evaluatePage(`(() => {
      document.querySelector('[name=password]').value = 'orla-fixture-only';
      setTimeout(() => document.forms[0].requestSubmit(), 100);
      return true;
    })()`);
    await until('A segunda etapa do login não abriu.', async () => (
      await evaluatePage('location.pathname === "/orla-test-login/code" && !!document.querySelector("[name=code]")')
    ).text === 'true');
    await evaluatePage(`(() => {
      document.querySelector('[name=code]').value = '162534';
      setTimeout(() => document.forms[0].requestSubmit(), 100);
      return true;
    })()`);
    await until('O formulário não abriu a sessão de teste.', async () => (
      await evaluatePage('location.pathname === "/orla-test-login/session" && document.title === "Sessão de teste ativa"')
    ).text === 'true');
    click('#devtools-close');
  }

  async function exercisePopups() {
    await navigateLogin('/orla-test-login/popup', 'Pop-up de teste');
    await until('Uma página abriu um pop-up sem gesto de usuário.', async () => (
      await evaluatePage('document.documentElement.dataset.automaticPopupComplete')
    ).text === 'blocked');
    await window.__TAURI__.core.invoke('devtools_action', { id: activeTabId(), action: 'smoke-click-popup' });
    await until('A janela de teste não conseguiu responder à aba de origem.', async () => (
      await evaluatePage('document.documentElement.dataset.popupRoundTripComplete')
    ).text === 'yes');
    click('#devtools-close');
  }

  async function verifyLoginAfterRestart() {
    await navigateLogin('/orla-test-login/session', 'Sessão de teste ativa');
    await until('O navegador expôs o cookie HttpOnly ao JavaScript.', async () => (
      await evaluatePage('!document.cookie.includes("orla_session=")')
    ).text === 'true');
    await evaluatePage('setTimeout(() => document.forms[0].requestSubmit(), 100); true');
    await until('O logout de teste não abriu a página de entrada.', async () => (
      await evaluatePage('location.pathname === "/orla-test-login" && document.readyState === "complete" && document.title === "Entrada de teste"')
    ).text === 'true');
    // Keep the signed-out page loaded: a top-level 401 correctly opens Orla's
    // offline panel, leaving no inspectable WebView. Check the protected route
    // using the real browser's same-origin cookies from the signed-out page.
    await evaluatePage(`(() => {
      fetch('/orla-test-login/session', { credentials: 'same-origin', cache: 'no-store' })
        .then(response => { document.documentElement.dataset.sessionAfterLogout = String(response.status); })
        .catch(() => { document.documentElement.dataset.sessionAfterLogout = 'network-error'; });
      return true;
    })()`);
    await until('A rota protegida não respondeu 401 após o logout.', async () => {
      const result = await evaluatePage('document.documentElement.dataset.sessionAfterLogout || ""');
      if (result.text && result.text !== '401') throw new Error('Resposta: ' + result.text);
      return result.text === '401';
    });
    click('#devtools-close');
  }

  async function exercisePageCapture() {
    const dialog = get('#capture-dialog');
    async function open(mode, description) {
      await until('A captura não ficou disponível.', () => !get('#page-capture').disabled);
      click('#page-capture');
      await until('A barra de captura não abriu.', () => !get('#capture-actions').hidden);
      click('#capture-' + mode);
      await until(description, () => {
        const problem = get('#capture-status').textContent;
        if (!get('#capture-actions').hidden && problem && !get('#page-capture').disabled) throw new Error(problem);
        return dialog.open;
      });
    }
    await open('viewport', 'A captura da área visível não abriu.');
    const preview = get('#capture-preview');
    const height = preview.naturalHeight;
    if (!(height > 0 && preview.naturalWidth > 0)) throw new Error('O PNG da área visível está vazio.');
    dialog.close();

    await open('full', 'A captura da página inteira não abriu.');
    if (preview.naturalHeight <= height * 1.5) throw new Error('A captura inteira não inclui a área abaixo da dobra.');
    dialog.close();

    await open('color', 'O conta-gotas não abriu.');
    await until('O conta-gotas não leu a cor da página.', () => get('#capture-color-value').textContent === '#3B6C9A');
    if (get('#capture-color-copy').disabled) throw new Error('O código HEX não ficou disponível para cópia.');
    const formats = get('#capture-color-format');
    for (const [format, pattern] of [['rgb', /^rgb\(59 108 154\)$/], ['hsl', /^hsl\(/], ['oklch', /^oklch\(/], ['hex', /^#3B6C9A$/]]) {
      formats.value = format;
      formats.dispatchEvent(new Event('change', { bubbles: true }));
      if (!pattern.test(get('#capture-color-value').textContent)) throw new Error('O conta-gotas não converteu a cor para ' + format);
    }
    dialog.close();
  }

  async function exercisePomodoroAlarm() {
    const { event, core } = window.__TAURI__;
    const token = Date.now() + 300;
    let received = false;
    const unlisten = await event.listen('orla-pomodoro-complete', ({ payload }) => {
      if (payload === token) received = true;
    });
    try {
      await core.invoke('set_pomodoro_alarm', { token, delayMs: 300 });
      await until('O relógio nativo do Pomodoro não emitiu o aviso.', () => received);
    } finally {
      await unlisten();
    }
  }

  async function exerciseWorkspaceLinks() {
    const prior = get('#workspace-name').textContent;
    click('#workspace-toggle');
    await until('A lista de espaços não abriu.', () => get('#workspaces-dialog').open);
    get('#workspace-link-panel').open = true;
    fill('#workspace-link-name', 'Links de teste do Orla');
    const link = new URL('fila-importada', url).href;
    fill('#workspace-link-input', [link, link, 'inválido'].join('\n'));
    click('#workspace-link-review');
    await until('A prévia dos links não contabilizou as entradas.', () =>
      contains('#workspace-link-preview', '1 links válidos · 1 repetidos · 1 inválidos'));
    click('#workspace-link-confirm');
    await until('O espaço novo não abriu em uma aba em branco.', () =>
      get('#workspace-name').textContent === 'Links de teste do Orla' &&
      !get('#workspaces-dialog').open && !get('#home').hidden && get('#address').value === '');
    await until('A aba importada não foi salva sem abrir a URL.', () => {
      const snapshot = JSON.parse(localStorage.getItem('orla.session.v1') || '{}');
      return snapshot.workspaces?.some(space =>
        space.name === 'Links de teste do Orla' && space.tabs[0] === '' && space.tabs[1] === link && space.activeIndex === 0);
    });
    click('#workspace-toggle');
    await until('A lista de espaços não reabriu.', () => get('#workspaces-dialog').open);
    const previous = [...get('#workspaces-list').querySelectorAll('button')].find(button => button.querySelector('strong')?.textContent === prior);
    previous.click();
    await until('O espaço anterior não voltou com o par de abas.', restoredPair);
  }

  async function exerciseOfflineGame() {
    fill('#address', new URL('/offline-test', url).href);
    get('#address-form').requestSubmit();
    await until('A falha de navegação não abriu o Sinal de Volta.', () => !get('#offline-view').hidden);
    // The error panel renders before the asynchronous native focus transfer completes.
    // Wait for browser.js to finish hiding the failed WebView and focus Retry.
    await until('A aba offline não devolveu o foco ao Orla.', () => document.activeElement === get('#offline-retry'));
    const canvas = get('#offline-game');
    const pixels = canvas.getContext('2d');
    // The top of the packaged track sprite differs from the built-in fallback.
    await until('O cenário do Sinal de Volta não foi carregado.', () => {
      const [red, green, blue] = pixels.getImageData(2, 190, 1, 1).data;
      return red === 238 && green === 112 && blue === 176;
    });
    const duck = get('#offline-duck');
    click('#offline-play');
    await until('O Sinal de Volta não iniciou com foco no jogo.', () => (
      contains('#offline-play-label', 'Pausar') && document.activeElement === canvas
    ));
    canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await until('O personagem não agachou com a seta para baixo.', () => duck.hasAttribute('data-held'));
    canvas.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown', bubbles: true }));
    await until('O personagem ficou agachado depois de soltar a tecla.', () => !duck.hasAttribute('data-held'));
    canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await until('O Sinal de Volta não pausou.', () => contains('#offline-play-label', 'Continuar'));
  }

  async function prepareBookmarkImport() {
    const file = new File([`<!DOCTYPE NETSCAPE-Bookmark-file-1>
      <META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
      <TITLE>Bookmarks</TITLE><H1>Bookmarks</H1>
      <DL><p>
        <DT><H3 PERSONAL_TOOLBAR_FOLDER="true">Barra de teste</H3>
        <DL><p>
          <DT><H3>Projeto Orla</H3>
          <DL><p>
            <DT><A HREF="${url}favorito-teste">Favorito de migração</A>
            <DT><A HREF="${url}favorito-teste">Repetido</A>
            <DT><A HREF="mailto:nobody@example.invalid">Incompatível</A>
          </DL><p>
        </DL><p>
      </DL><p>`], 'vivaldi-favoritos.html', { type: 'text/html' });
    const input = get('#bookmarks-file');
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await until('A prévia da importação HTML não abriu.', () => get('#bookmark-import-dialog')?.open);
    if (!contains('#bookmarks-preview-summary', '1 novos') ||
        !contains('#bookmarks-preview-summary', '1 repetidos') ||
        !contains('#bookmarks-preview-summary', '1 incompatíveis')) {
      throw new Error('A prévia não contabilizou um favorito novo, um repetido e um incompatível.');
    }
  }

  async function prepareProfileBookmarkImport() {
    const folder = (name, ...children) => ({ type: 'folder', name, children });
    const link = (name, address) => ({ type: 'url', name, url: new URL(address, url).href });
    const profile = { version: 1, roots: {
      bookmark_bar: folder('Favoritos do perfil', folder('Projeto JSON', link('Favorito do perfil', 'perfil-teste'))),
      trash: folder('Lixeira', link('Favorito apagado', 'apagado-teste')),
    } };
    const transfer = new DataTransfer();
    transfer.items.add(new File([JSON.stringify(profile)], 'Bookmarks'));
    const input = get('#bookmarks-profile-file');
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await until('A prévia do arquivo Bookmarks não abriu.', () => get('#bookmark-import-dialog').open);
    if (!contains('#bookmarks-preview-summary', '1 novos') || !contains('#bookmarks-preview-folders', 'Projeto JSON')) {
      throw new Error('O arquivo Bookmarks não mostrou a pasta nova ou incluiu a lixeira.');
    }
  }

  function updateQuickSetup(name, value) {
    const field = get('#quick-setup-form').elements.namedItem(name);
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
  }

  const restoredQuickSetup = () => (
    document.documentElement.dataset.theme === 'grafite' &&
    document.documentElement.dataset.density === 'compact' &&
    get('#tab-sidebar').style.getPropertyValue('--sidebar-width') === '272px' &&
    JSON.parse(localStorage.getItem('orla.session.v1') || '{}').searchEngine === 'duckduckgo'
  );

  function splitSnapshot() {
    const saved = JSON.parse(localStorage.getItem('orla.session.v1') || '{}');
    const workspace = saved.workspaces?.find(({ id }) => id === saved.activeWorkspaceId);
    if (!workspace?.split) return null;
    const { left, right, ratio } = workspace.split;
    return {
      left: workspace.tabs[left],
      right: workspace.tabs[right],
      ratio: Math.round(ratio * 100),
      active: workspace.tabs[workspace.activeIndex],
    };
  }

  const persistedPair = () => {
    const split = splitSnapshot();
    const second = new URL('/second', url).href;
    return split?.left === second && split.right === url &&
      split.ratio === 54 && split.active === second;
  };

  const restoredPair = () => {
    const view = get('#split-view');
    const left = get('#split-left-title');
    const right = get('#split-right-title');
    if (!view || view.hidden || !left || !right) return false;
    const titles = left.textContent + ' ' + right.textContent;
    return titles.includes('Teste local Orla') && titles.includes('Segundo painel Orla') &&
      get('#split-divider').getAttribute('aria-valuenow') === '54' &&
      left.getAttribute('aria-current') === 'true';
  };

  const restoredBookmark = () => (
    get('#favorites-list details details button[title$="/favorito-teste"]')?.textContent.includes('Favorito de migração')
  );

  const restoredNativeFavicon = () => (
    [...get('#favorites-list').querySelectorAll('button[title]')].some(button => (
      button.title === url && button.querySelector('.favorite-mark[data-favicon="visible"] img')?.src.startsWith('data:image/png;base64,')
    ))
  );

  const restoredProfileBookmark = () => (
    get('#favorites-list details details button[title$="/perfil-teste"]')?.textContent.includes('Favorito do perfil') &&
    !get('#favorites-list button[title$="/apagado-teste"]')
  );

  try {
    await until('A interface do Orla não abriu.', () => get('#address') && get('#tab-list button'));
    if (phase === 'verify') {
      await until('A pasta aninhada não foi restaurada após reinício.', restoredBookmark);
      await until('O favorito importado do perfil não persistiu sem a lixeira.', restoredProfileBookmark);
      await until('O tema, a busca ou a barra lateral não persistiram.', restoredQuickSetup);
      await until('O favicon do favorito salvo não foi restaurado.', restoredNativeFavicon);
      let splitFailure;
      try {
        await until('O snapshot do par, divisor ou painel ativo não persistiu.', persistedPair);
        await until('O par salvo não foi apresentado corretamente após reiniciar.', restoredPair);
      } catch (error) {
        // Check authentication independently without suppressing the split regression.
        splitFailure = error.message + '\nEstado da tela dividida: ' + browserState();
      }
      await until('A aba do projeto não foi restaurada.', () => contains('#tab-list', 'Teste local Orla'));
      await until('O par de abas não foi restaurado.', () => !get('#split-view').hidden && get('#split-divider').getAttribute('aria-valuenow') === '54');
      click('#downloads-toggle');
      await until('O gerenciador de downloads não abriu.', () => get('#downloads-dialog').open);
      await until('O histórico de downloads não foi restaurado.', () => contains('#downloads-list', 'orla-smoke.txt'));
      get('#downloads-dialog').close();
      await delay(250);
      click('#extensions-toggle');
      await until('A extensão não permaneceu instalada.', () => contains('#extensions-list', 'Orla smoke fixture'));
      get('#extensions-dialog').close();
      await delay(250);
      try {
        click('#new-tab');
        await until('A aba para verificar a sessão não abriu.', () => get('#address').value === '');
        await verifyLoginAfterRestart();
      } catch (error) {
        throw new Error([splitFailure, error.message].filter(Boolean).join('\n'));
      }
      if (splitFailure) throw new Error(splitFailure);
    } else {
      await prepareBookmarkImport();
      click('#bookmarks-cancel');
      if (restoredBookmark()) throw new Error('O cancelamento não deve importar favoritos.');

      await prepareBookmarkImport();
      click('#bookmarks-confirm');
      await until('O favorito não apareceu dentro das duas pastas.', restoredBookmark);
      click('#bookmarks-undo');
      if (restoredBookmark()) throw new Error('Desfazer não removeu o favorito importado.');

      await prepareBookmarkImport();
      click('#bookmarks-confirm');
      await until('A nova importação não foi salva.', restoredBookmark);
      await prepareProfileBookmarkImport();
      click('#bookmarks-confirm');
      await until('A importação do arquivo Bookmarks não apareceu sem a lixeira.', restoredProfileBookmark);
      await until('O diálogo de favoritos não fechou.', () => !get('#bookmark-import-dialog').open);
      get('#appearance').focus();
      click('#appearance');
      await until('Aparência não abriu com foco na paleta selecionada.', () =>
        get('#appearance-dialog').open && document.activeElement === get('#appearance-dialog input[name="theme"]:checked')
      );
      click('#appearance-dialog .dialog-actions [data-dismiss]');
      await until('Concluir não devolveu foco ao botão Aparência.', () =>
        !get('#appearance-dialog').open && document.activeElement === get('#appearance')
      );
      click('#appearance');
      await until('Aparência não reabriu.', () => get('#appearance-dialog').open);
      click('#about-open');
      await until('Sobre o Orla não abriu com foco no botão da Store.', () =>
        !get('#appearance-dialog').open && get('#about-dialog').open &&
        document.activeElement === get('#about-check-updates')
      );
      // The Microsoft Store is not launched on the unattended runner.
      click('#about-dialog [data-dismiss]');
      await until('Sobre o Orla não fechou.', () => !get('#about-dialog').open);
      click('#quick-setup-open');
      await until('O ajuste rápido não abriu.', () => get('#quick-setup-dialog')?.open);
      await until('Configuração rápida não começou no provedor de busca.', () =>
        document.activeElement === get('#quick-setup-form [name="searchEngine"]')
      );
      updateQuickSetup('theme', 'grafite');
      click('#quick-setup-cancel');
      if (document.documentElement.dataset.theme === 'grafite') throw new Error('Cancelar alterou o tema.');
      click('#quick-setup-open');
      // Opening is queued behind native view updates. Do not submit while the dialog is still closed.
      await until('O ajuste rápido não reabriu após cancelar.', () => get('#quick-setup-dialog').open);
      updateQuickSetup('theme', 'grafite');
      updateQuickSetup('density', 'compact');
      updateQuickSetup('searchEngine', 'duckduckgo');
      updateQuickSetup('sidebarMode', 'expanded');
      updateQuickSetup('width', '272');
      get('#quick-setup-form').requestSubmit();
      await until('O ajuste rápido não foi salvo.', restoredQuickSetup);
      await until('Uma janela modal continuou aberta após o ajuste rápido.', () => !get('dialog[open]'));
      click('#home-widgets-tab');
      fill('#widget-notes', '# Foco\n- **Primeiro passo**');
      click('#notes-preview-toggle');
      if (!contains('#notes-preview h3', 'Foco') || !contains('#notes-preview li strong', 'Primeiro passo')) {
        throw new Error('A prévia Markdown não formatou os títulos ou a lista.');
      }
      click('#notes-preview-toggle');
      fill('#widget-notes', 'Nota de teste do Orla');
      click('#pomodoro-toggle');
      await until('O Pomodoro não iniciou.', () => contains('#pomodoro-toggle', 'Pausar'));
      click('#pomodoro-toggle');
      await until('O Pomodoro não pausou.', () => !contains('#pomodoro-toggle', 'Pausar'));
      click('#pomodoro-reset');
      await exercisePomodoroAlarm();

      await exerciseOfflineGame();

      // A title can arrive before WebView2 finishes navigation. Subscribe before submitting.
      const label = 'tab-' + activeTabId();
      let completed;
      const unlisten = await window.__TAURI__.event.listen('orla-location', ({ payload }) => {
        if (payload.id === label && payload.url === url && payload.finished) completed = payload;
      });
      try {
        fill('#address', url);
        get('#address-form').requestSubmit();
        await until('O Sinal de Volta não fechou ao restabelecer a navegação.', () => get('#offline-view').hidden);
        await until('A página de teste não abriu.', () => contains('#tab-list', 'Teste local Orla'));
        await until('O WebView2 não confirmou a navegação da página de teste.', () => completed);
        if (completed.failure) throw new Error('Falha na navegação: ' + completed.failure);
      } finally {
        await unlisten();
      }

      click('#favorite-page');
      await until('O WebView2 não salvou o favicon real da página nos favoritos.', restoredNativeFavicon);
      await exercisePageCapture();

      // Keep the checks independent so a failure in one does not mask the other.
      let findFailure;
      shortcut('f', true);
      try {
        await until('Ctrl+F não abriu a barra de busca.', () => !get('#find-bar').hidden);
        fill('#find-query', 'marcador');
        await until('A busca nativa não retornou duas ocorrências.', () => (
          /^\d+ \/ 2$/.test(get('#find-status').textContent.trim())
        ));
      } catch (error) {
        findFailure = error.message + ' ' + browserState();
      } finally {
        if (!get('#find-bar').hidden) click('#find-close');
      }

      shortcut('F12');
      try {
        await until('F12 não abriu a DevTools.', () => !get('#devtools-panel').hidden);
        await until('A DevTools integrada não inspecionou o documento.', () => (
          [...get('#devtools-tree').querySelectorAll('[data-inspect-node]')]
            .some((node) => node.textContent === '<body>')
        ));
        await until('O documento de teste não contém os dois marcadores esperados.', async () => (
          await evaluatePage('document.readyState === "complete" && document.querySelectorAll("main p[data-smoke-marker]").length === 2')
        ).text === 'true');
      } catch (error) {
        throw new Error([findFailure, error.message + ' ' + browserState()].filter(Boolean).join(' | '));
      }
      if (findFailure) throw new Error(findFailure);
      const stage = get('#site-stage');
      const select = get('#devtools-position');
      const previous = get('#site-viewport').getBoundingClientRect();
      select.value = 'left';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await until('A DevTools não reservou espaço à esquerda.', () => stage.dataset.devtoolsDock === 'left' && get('#site-viewport').getBoundingClientRect().x > previous.x);
      const body = [...get('#devtools-tree').querySelectorAll('[data-inspect-node]')].find((node) => node.textContent === '<body>');
      body.click();
      const styleMode = get('#devtools-style-view');
      styleMode.value = 'rules';
      styleMode.dispatchEvent(new Event('change', { bubbles: true }));
      await until('As regras CSS do elemento não apareceram.', () => get('#devtools-rules section'));
      click('#devtools-close');

      click('#page-options');
      await until('O menu da página não abriu.', () => get('#page-dialog').open);
      click('#page-zoom-in');
      await until('O zoom não mudou para 110%.', () => get('#page-zoom-reset').textContent === '110%');
      click('#page-zoom-reset');
      await until('O zoom não voltou a 100%.', () => get('#page-zoom-reset').textContent === '100%');
      get('#page-dialog').close();

      click('#extensions-toggle');
      await until('O gerenciador de extensões não abriu.', () => get('#extensions-dialog').open && !get('#extensions-dialog').hasAttribute('aria-busy'));
      fill('#extension-path', extension);
      get('#extension-form').requestSubmit();
      await until('A revisão do manifesto não abriu.', () => !get('#extension-review').hidden);
      click('#extension-confirm');
      await until('A extensão não foi instalada.', () => {
        const status = get('#extensions-status').innerText;
        if (!get('#extensions-dialog').hasAttribute('aria-busy') && !contains('#extensions-list', 'Orla smoke fixture')) {
          throw new Error(status);
        }
        return contains('#extensions-list', 'Orla smoke fixture');
      });
      get('#extensions-dialog').close();
      await delay(250);
      click('[data-tab-action="reload"]');
      click('#devtools-toggle');
      await until('A extensão não foi executada na página.', async () => (
        await evaluatePage('document.documentElement.dataset.orlaSmoke')
      ).text === 'loaded');
      await until('O service worker MV3 não respondeu ao script da página.', async () => (
        await evaluatePage('document.documentElement.dataset.orlaSmokeWorker')
      ).text === 'worker-ready');
      await evaluatePage(`(() => {
        const range = document.createRange();
        range.selectNodeContents(document.querySelector('main p[data-smoke-marker]'));
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      })()`);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, shiftKey: true, bubbles: true }));
      await until('A seleção não chegou à captura.', () => get('#clip-dialog').open && get('#clip-text').value === 'marcador');
      fill('#clip-note', 'Anotação para a pesquisa');
      get('#clip-form').requestSubmit();
      await until('A captura não foi salva.', () => !get('#clip-dialog').open);
      click('#quick-tabs-toggle');
      await until('A busca rápida não abriu.', () => get('#quick-tabs').open);
      fill('#quick-tabs-query', 'anotacao pesquisa');
      await until('A captura não apareceu na busca rápida.', () => contains('#quick-tabs-results', 'Captura'));
      get('#quick-tabs').close();
      await delay(250);
      await evaluatePage("document.cookie = 'orla_profile=regular; path=/'");
      await until('O cookie do perfil padrão não foi criado.', async () => (await evaluatePage('document.cookie')).text.includes('orla_profile=regular'));
      await evaluatePage('document.getElementById("download").click()');
      click('#downloads-toggle');
      await until('O gerenciador de downloads não abriu.', () => get('#downloads-dialog').open);
      await until('O download não foi concluído.', () => contains('#downloads-list', 'Concluído'));
      get('#downloads-dialog').close();
      if (!get('#devtools-close').hidden && !get('#devtools-close').closest('[hidden]')) click('#devtools-close');
      click('#page-options');
      await until('As ações da página não abriram.', () => get('#page-dialog').open);
      click('#page-reader');
      await until('O texto do artigo não apareceu.', () => contains('#reader-content', 'Artigo Orla'));
      get('#reader-dialog').close();
      click('#workspace-toggle');
      await until('Os espaços de trabalho não abriram.', () => get('#workspaces-dialog').open);
      fill('#workspace-create-name', 'Perfil isolado');
      get('#workspace-isolated').checked = true;
      get('#workspace-create-form').requestSubmit();
      await until('O perfil separado não abriu.', () => contains('#workspace-name', 'Perfil isolado'));
      fill('#address', url);
      get('#address-form').requestSubmit();
      await until('O perfil separado não navegou.', () => contains('#tab-list', 'Teste local Orla'));
      click('#devtools-toggle');
      await until('O perfil separado não concluiu a navegação.', async () => (
        await evaluatePage('document.readyState === "complete"')
      ).text === 'true');
      if ((await evaluatePage('Boolean(document.documentElement.dataset.orlaSmoke)')).text !== 'false') {
        throw new Error('A extensão do perfil principal foi executada no perfil separado.');
      }
      await until('O cookie vazou entre perfis.', async () => (await evaluatePage('document.cookie')).text === '');
      click('#devtools-close');
      click('#quick-tabs-toggle');
      await until('A busca entre espaços não abriu.', () => get('#quick-tabs').open);
      fill('#quick-tabs-query', 'Principal');
      get('#quick-tabs-results button').click();
      await until('O espaço Principal não voltou.', () => contains('#workspace-name', 'Principal'));

      for (const [stage, message] of [
        [1, 'A sessão privada não navegou.'],
        [2, 'A janela privada aberta não foi reutilizada e fechada.'],
        [3, 'Uma nova sessão privada não abriu.'],
      ]) {
        await window.__TAURI__.core.invoke('open_private');
        window.orlaSmokePrivate = stage;
        await until(message, () => window.orlaSmokePrivatePassed === stage, 20000);
      }
      click('#devtools-toggle');
      await until('Os cookies da janela privada e do perfil padrão não ficaram separados.', async () => (
        await evaluatePage('document.cookie.includes("orla_profile=regular") && !document.cookie.includes("orla_private_smoke=")')
      ).text === 'true');
      click('#devtools-close');
      const persisted = Object.keys(localStorage).filter(key => key.startsWith('orla.'))
        .some(key => localStorage.getItem(key)?.includes('/private-check'));
      if (persisted) throw new Error('O endereço privado foi persistido pelo Orla.');
      click('#new-tab');
      // Finish the independent login/pop-up round trip before constructing
      // the split and selecting the pane expected at restart.
      await until('A aba independente de login não abriu.', () => get('#address').value === '');
      const loginTab = activeTabId();
      await exerciseLogin();
      await exercisePopups();
      shortcut('w', true);
      await until('A aba independente de login não fechou.', () =>
        !get('#tab-list [data-tab-id="' + loginTab + '"]') && get('#address').value === url
      );
      click('#new-tab');
      await until('A nova aba do segundo painel não abriu.', () => get('#address').value === '');
      fill('#address', new URL('/second', url).href);
      get('#address-form').requestSubmit();
      await until('O segundo site não abriu.', () => contains('#tab-list', 'Segundo painel Orla'));
      const firstRow = [...get('#tab-list').children].find((row) => row.innerText.includes('Teste local Orla'));
      firstRow.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      await until('As ações da aba não abriram para criar o par.', () => get('#tab-dialog').open);
      if (document.querySelectorAll('#tab-menu-split').length !== 1 ||
          !get('#tab-dialog .tab-dialog-actions').contains(document.activeElement)) {
        throw new Error('Ações da aba sem foco inicial ou com comandos duplicados.');
      }
      click('#tab-menu-split');
      await until('As páginas não abriram lado a lado.', () => !get('#split-view').hidden &&
        get('#split-left').getBoundingClientRect().right < get('#split-right').getBoundingClientRect().left);
      get('#split-divider').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      click('#split-left-title');
      await until('A posição do divisor ou a seleção do painel não foram atualizadas.', restoredPair);
      await exerciseWorkspaceLinks();
      await until('O par restaurado não foi persistido antes de encerrar.', persistedPair);
    }
    if (get('#widget-notes').value !== 'Nota de teste do Orla') throw new Error('A nota do espaço ficou indisponível.');
    if (phase === 'verify') {
      if (get('#devtools-panel').hidden) click('#devtools-toggle');
      await until('Não foi possível abrir o DevTools completo na aba web ativa.', () => !get('#devtools-open-full').disabled);
      click('#devtools-open-full');
      await until('O WebView2 não aceitou abrir sua janela de DevTools.', () => contains('#devtools-status', 'DevTools completo solicitado'));
    }
    window.orlaSmokeResult = 'ok';
  } catch (error) {
    window.orlaSmokeResult = String(error.stack ?? error) + '\nInterface: ' + browserState();
  }
})();
