import { isSearchEngine, SEARCH_ENGINES } from './address.js';
import { readAppearance, THEMES } from './appearance.js';
import { SIDEBAR_MAX, SIDEBAR_MIN, sidebarWidth } from './sidebar.js';

export function readQuickSetup(current, choices) {
  const width = typeof choices.width === 'string' && choices.width.trim() ? Number(choices.width) : NaN;
  const density = ['compact', 'comfortable'].includes(choices.density) ? choices.density : current.appearance.density;
  return {
    searchEngine: isSearchEngine(choices.searchEngine) ? choices.searchEngine : current.searchEngine,
    appearance: readAppearance({
      ...current.appearance,
      theme: typeof choices.theme === 'string' && Object.hasOwn(THEMES, choices.theme) ? choices.theme : current.appearance.theme,
      density,
    }),
    sidebar: {
      width: Number.isFinite(width) ? sidebarWidth(width) : current.sidebar.width,
      collapsed: choices.sidebarMode === 'collapsed' || (choices.sidebarMode !== 'expanded' && current.sidebar.collapsed),
    },
  };
}

export function initQuickSetup({ getCurrent, apply, openDialog }) {
  const dialog = document.getElementById('quick-setup-dialog');
  const form = document.getElementById('quick-setup-form');
  const preview = document.getElementById('quick-setup-preview');
  const status = document.getElementById('quick-setup-status');
  const width = form.elements.namedItem('width');
  const search = form.elements.namedItem('searchEngine');
  const theme = form.elements.namedItem('theme');
  let opener = null;
  width.min = SIDEBAR_MIN;
  width.max = SIDEBAR_MAX;
  document.getElementById('quick-setup-width-hint').textContent = `Entre ${SIDEBAR_MIN} e ${SIDEBAR_MAX} px.`;
  const addOption = (select, value, label) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.append(option);
  };
  for (const [value, { label }] of Object.entries(SEARCH_ENGINES)) addOption(search, value, label);
  for (const [value, label] of Object.entries(THEMES)) addOption(theme, value, label);
  const choices = () => readQuickSetup(getCurrent(), Object.fromEntries(new FormData(form)));
  function updatePreview() {
    const next = choices();
    const mode = next.sidebar.collapsed ? 'Recolhida' : 'Expandida';
    const density = next.appearance.density === 'compact' ? 'Compacta' : 'Confortável';
    const engine = SEARCH_ENGINES[next.searchEngine].label;
    status.textContent = '';
    preview.textContent = `Busca: ${engine} · Tema: ${THEMES[next.appearance.theme]} · Densidade: ${density} · Barra lateral: ${mode} (${next.sidebar.width} px quando expandida).`;
  }
  function open(from) {
    const current = getCurrent();
    opener = from;
    search.value = current.searchEngine;
    theme.value = current.appearance.theme;
    form.elements.namedItem('density').value = current.appearance.density ?? 'comfortable';
    form.elements.namedItem('sidebarMode').value = current.sidebar.collapsed ? 'collapsed' : 'expanded';
    width.value = current.sidebar.width;
    updatePreview();
    openDialog(dialog);
  }
  document.getElementById('quick-setup-open').addEventListener('click', (event) => open(event.currentTarget));
  document.getElementById('quick-setup-settings').addEventListener('click', () => {
    document.getElementById('appearance-dialog').close();
    open(document.getElementById('appearance'));
  });
  form.addEventListener('input', updatePreview);
  document.getElementById('quick-setup-cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    const active = document.activeElement;
    if (!active || active === document.body || dialog.contains(active)) opener?.focus({ preventScroll: true });
    opener = null;
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!apply(choices())) {
      status.textContent = 'Não foi possível salvar. O Orla manteve as preferências anteriores.';
      return;
    }
    dialog.close();
  });
}
