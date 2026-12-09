import { capturePng, captureFilename, captureBlob } from './capture-image.js';
import { initPageColor } from './page-color.js';

export function initPageCapture({ invoke, align, open, layout }) {
  const byId = id => document.getElementById(id);
  const toggle = byId('page-capture');
  const actions = byId('capture-actions');
  const dialog = byId('capture-dialog');
  const preview = byId('capture-preview');
  const status = byId('capture-status');
  const dialogStatus = byId('capture-dialog-status');
  const save = byId('capture-save');
  const copy = byId('capture-copy');
  const canvas = byId('capture-color-canvas');
  const colorOptions = byId('capture-color-controls');
  const color = initPageColor({
    image: preview,
    canvas,
    swatch: byId('capture-color-swatch'),
    value: byId('capture-color-value'),
    format: byId('capture-color-format'),
    copy: byId('capture-color-copy'),
    status: byId('capture-color-status'),
  });
  let page;
  let result;
  let operation = 0;
  let busy = false;

  function setActions(opened) {
    actions.hidden = !opened;
    toggle.setAttribute('aria-expanded', String(opened));
    layout();
  }

  function releasePreview() {
    result = undefined;
    color.clear();
    preview.removeAttribute('src');
    dialogStatus.textContent = '';
  }

  function setPage(next) {
    if (page?.id !== next?.id || page?.url !== next?.url) {
      operation++;
      busy = false;
      setActions(false);
      status.textContent = '';
      if (!dialog.open) releasePreview();
      else dialog.close();
    }
    page = next;
    toggle.disabled = !page || busy;
    if (busy) toggle.setAttribute('aria-busy', 'true');
    else toggle.removeAttribute('aria-busy');
  }

  async function take(mode) {
    if (!page || busy || dialog.open) return;
    const current = page;
    const ticket = ++operation;
    const valid = () => ticket === operation && page?.id === current.id && page?.url === current.url;
    const picker = mode === 'color';
    busy = true;
    toggle.disabled = true;
    toggle.setAttribute('aria-busy', 'true');
    // Remove the tools row and restore the original viewport before the snapshot.
    setActions(false);
    status.textContent = 'Capturando a página…';
    try {
      await align(current.id);
      if (!valid()) return;
      const reply = await invoke('capture_page', { id: current.id, mode: picker ? 'viewport' : mode });
      if (!valid()) return;
      result = { ...capturePng(reply?.data), url: current.url, mode };
      preview.src = 'data:image/png;base64,' + result.data;
      preview.hidden = picker;
      canvas.hidden = !picker;
      colorOptions.hidden = !picker;
      save.hidden = copy.hidden = picker;
      byId('capture-title').textContent = picker ? 'Conta-gotas' : mode === 'full' ? 'Captura da página inteira' : 'Captura da área visível';
      byId('capture-size').textContent = result.width + ' × ' + result.height + ' px';
      dialogStatus.textContent = '';
      if (picker) await color.show();
      else await preview.decode();
      if (!valid() || !await open(dialog, valid)) {
        if (valid()) releasePreview();
        return;
      }
      if (picker) canvas.focus();
    } catch (error) {
      if (!valid()) return;
      releasePreview();
      setActions(true);
      status.textContent = String(error?.message ?? error);
      byId('capture-action-close').focus();
    } finally {
      if (valid()) {
        busy = false;
        toggle.disabled = !page;
        toggle.removeAttribute('aria-busy');
        if (actions.hidden) status.textContent = '';
      }
    }
  }

  toggle.addEventListener('click', () => {
    if (!page || busy) return;
    status.textContent = '';
    setActions(actions.hidden);
    if (!actions.hidden) byId('capture-viewport').focus();
  });
  byId('capture-action-close').addEventListener('click', () => {
    setActions(false);
    status.textContent = '';
    toggle.focus();
  });
  actions.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      byId('capture-action-close').click();
    }
  });
  for (const button of actions.querySelectorAll('[data-capture-mode]')) {
    button.addEventListener('click', () => void take(button.dataset.captureMode));
  }

  save.addEventListener('click', () => {
    if (!result) return;
    try {
      const file = captureBlob(result.data);
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = captureFilename(result.url, result.mode);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      dialogStatus.textContent = 'Download do PNG solicitado.';
    } catch {
      dialogStatus.textContent = 'Não foi possível iniciar o download.';
    }
  });

  copy.addEventListener('click', async () => {
    if (!result) return;
    try {
      const file = captureBlob(result.data);
      await navigator.clipboard.write([new ClipboardItem({ [file.type]: file })]);
      if (dialog.open) dialogStatus.textContent = 'PNG copiado.';
    } catch {
      if (dialog.open) dialogStatus.textContent = 'A área de transferência não aceitou a imagem. Use Baixar PNG.';
    }
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    releasePreview();
    if (page) toggle.focus();
  });
  return { setPage };
}
