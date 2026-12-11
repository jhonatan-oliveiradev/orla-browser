import { websiteAddress, workspaceName } from './session.js';

const MAX_INPUT = 20_000;
const MAX_LINES = 100;

export function planWorkspaceLinks(raw) {
  if (raw.length > MAX_INPUT) throw new Error('Cole até 20.000 caracteres por importação.');
  const lines = raw.split(/\r\n?|\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length > MAX_LINES) throw new Error('Cole até 100 links, um por linha.');
  const urls = new Set();
  let duplicates = 0;
  let invalid = 0;
  for (const line of lines) {
    const url = /\s|[\u0000-\u001f\u007f]/u.test(line) ? '' : websiteAddress(line);
    if (!url) invalid++;
    else if (urls.has(url)) duplicates++;
    else urls.add(url);
  }
  return { urls: [...urls], duplicates, invalid };
}

export function workspaceLinkSeed({ urls }) {
  return urls.length ? { tabs: ['', ...urls], activeIndex: 0 } : null;
}

export function initWorkspaceLinkImport(dialog, create) {
  const panel = dialog.querySelector('#workspace-link-panel');
  const form = panel.querySelector('form');
  const name = panel.querySelector('#workspace-link-name');
  const links = panel.querySelector('#workspace-link-input');
  const preview = panel.querySelector('#workspace-link-preview');
  const confirm = panel.querySelector('#workspace-link-confirm');
  const review = panel.querySelector('#workspace-link-review');
  let pending = null;
  let creating = false;

  function invalidate() {
    pending = null;
    preview.textContent = '';
    confirm.disabled = true;
  }

  form.addEventListener('input', invalidate);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (creating) return;
    invalidate();
    try {
      const title = workspaceName(name.value);
      if (!title) {
        preview.textContent = 'Informe um nome para o novo espaço.';
        name.focus();
        return;
      }
      const plan = planWorkspaceLinks(links.value);
      const seed = workspaceLinkSeed(plan);
      preview.textContent = `${plan.urls.length} links válidos · ${plan.duplicates} repetidos · ${plan.invalid} inválidos.` +
        (seed ? ' Nenhum link será aberto antes de você selecionar a aba.' : ' Cole pelo menos um link HTTP(S) válido.');
      if (!seed) return;
      pending = { title, seed };
      confirm.disabled = false;
    } catch (error) {
      preview.textContent = error.message;
    }
  });
  confirm.addEventListener('click', async () => {
    if (!pending || creating) return;
    const { title, seed } = pending;
    creating = true;
    confirm.disabled = review.disabled = name.disabled = links.disabled = true;
    try {
      const saved = await create(title, seed);
      if (!saved && dialog.open) {
        preview.textContent = 'Não foi possível salvar o espaço. Seus espaços anteriores não foram alterados.';
      }
    } finally {
      creating = false;
      review.disabled = name.disabled = links.disabled = false;
      confirm.disabled = !pending;
    }
  });
  dialog.addEventListener('close', () => {
    form.reset();
    panel.open = false;
    invalidate();
  });
}
