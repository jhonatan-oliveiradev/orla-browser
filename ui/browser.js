import { initToolbarTools, initShellStatus } from './toolbar-feedback.js';
import { CLIP_LIMIT, initClips } from './clips.js';
import { bindSplit } from './split.js';
import { initQuickTabs } from './quick-tabs.js';
import { initReader } from './reader.js';
import { initTabDrag } from './tab-drag.js';
import { reorderTabs } from './tab-order.js';
import { duckDuckGo, externalSearch, resolveNavigation } from './address.js';
import { initBookmarks, planBookmarkImport, readBookmarkFile } from './bookmarks.js';
import { initProjects } from './projects.js';
import { initPageActions } from './page-actions.js';
import { initPageCapture } from './page-capture.js';
import { initDevTools } from './devtools.js';
import { initExtensions } from './extensions.js';
import { initFind } from './find.js';
import { initDownloads } from './downloads.js';
import { initOffline } from './offline.js';
import { releaseIcon, setIcon } from './icons.js';
import { initAppearance } from './appearance.js';
import { initQuickSetup } from './quick-setup.js';
import { addVisit, HISTORY_KEY, matchesPage, pageTitle, readHistory, suggestPages } from './history.js';
import { initOmnibox } from './omnibox.js';
import { initWebSearch, providerAddress } from './web-search.js';
import { initHome } from './home.js';
import { renderNotesMarkdown } from './notes-markdown.js';
import { createFavoriteIcons, encodeFavoriteIcon, favoriteIconOrigin, setFavoriteMark } from './favorite-icons.js';
import { initSidebar } from './sidebar.js';
import { LEGACY_NOTE_KEY, readSavedProject, readSession, saveSnapshot, SESSION_BACKUP_KEY, SESSION_KEY, websiteAddress, workspaceNotes } from './session.js';
import { initWorkspaces } from './workspaces.js';

const tauri = window.__TAURI__;
const byId = (id) => document.getElementById(id);
const address = byId('address');
const home = byId('home');
const shellStatus = initShellStatus({
  notice: byId('status'), message: byId('status-message'), announcer: byId('status-announcement'),
  dismiss: byId('status-dismiss'), fallback: address,
});
initToolbarTools({
  toolbar: byId('toolbar-tools'), compactTools: byId('compact-tools'), toggle: byId('tools-toggle'),
  fallback: byId('new-tab'), media: window.matchMedia('(max-width: 760px)'),
});
const homeSearch = byId('home-search');
const providerInput = byId('search-provider-url');
const providerDialog = byId('search-provider-dialog');
const providerStatus = byId('provider-status');
let providerTestRequest = 0;
const stage = byId('site-viewport');
const historyFilter = byId('history-filter');
const historyList = byId('history-list');
const historyClear = byId('history-clear');
const historyConfirm = byId('history-confirm');
const visitDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const tabFilter = byId('tab-filter');
const tabList = byId('tab-list');
const reopenButton = byId('reopen-tab');
const favoriteButton = byId('favorite-page');
const notesInput = byId('widget-notes');
const notesStatus = byId('notes-status');
const notesPreview = byId('notes-preview');
const toggleNotesPreview = byId('notes-preview-toggle');
let previewedNote;

let snapshot = null;
let backup = null;
let history = [];
let legacyNote;
try {
  if (tauri) {
    snapshot = localStorage.getItem(SESSION_KEY);
    backup = localStorage.getItem(SESSION_BACKUP_KEY);
    legacyNote = localStorage.getItem(LEGACY_NOTE_KEY);
    history = readHistory(localStorage.getItem(HISTORY_KEY));
  }
} catch {
  // Navigation remains available if the WebView storage cannot be read.
}
const session = readSession(snapshot, legacyNote, backup);
const projects = session.projects;
const knownTitles = new Map(history.slice().reverse().map(({ url, title }) => [url, title]));
const favorites = session.favorites;
let iconStorage;
try { iconStorage = tauri ? window.localStorage : undefined; } catch { /* Storage is optional. */ }
const favoriteIcons = createFavoriteIcons(favorites, iconStorage);
const favoriteMarks = new Map();
const favoriteFolders = session.favoriteFolders;
const folders = session.folders;
const tabs = new Map();
const workspaces = new Map();
let nextId = 0;
for (const group of session.workspaces) {
  mountWorkspace({ ...group, notes: session.notes.get(group.id) });
}
let activeWorkspace = workspaces.get(session.activeWorkspaceId);
let sidebarSettings = session.sidebar;
let appearance = session.appearance;
let searchProvider = session.searchProvider;
let searchEngine = session.searchEngine;
let addressDirty = false;
let pending = Promise.resolve();
let storageFailed = false;

function showError(error) {
  shellStatus.show(String(error?.message ?? error));
}

function schedule(action) {
  pending = pending.then(action).catch(showError);
  return pending;
}

async function invoke(command, args = {}) {
  if (!tauri) throw new Error('Abra o Orla pelo aplicativo desktop.');
  return tauri.core.invoke(command, args);
}

function mountWorkspace({ id, name, notes = '', tabs: urls = [''], queries = [], pinnedIndices = [], activeIndex = 0, recentlyClosed = [], split, profile = null, reading = [], clips = [] }) {
  const workspace = { id, name, notes, activeId: nextId + activeIndex, recentlyClosed, profile, reading, clips,
    split: split ? { left: nextId + split.left, right: nextId + split.right, ratio: split.ratio } : null };

  workspaces.set(id, workspace);
  const pinned = new Set(pinnedIndices);
  for (const [index, url] of urls.entries()) {
    const tab = { workspaceId: id, url, loaded: false, pinned: pinned.has(index), title: knownTitles.get(url) || '' };
    if (queries[index]) tab.webSearch = searchState(queries[index], 'Pesquise novamente para atualizar os resultados.');
    tabs.set(nextId++, tab);
  }
  return workspace;
}

function newWorkspace(name, project = {}) {
  let id = 0;
  while (workspaces.has(id)) id++;
  return mountWorkspace({ ...project, id, name });
}

function serializeTabs(entries, activeId, split) {
  const left = split ? entries.findIndex(([id]) => id === split.left) : -1;
  const right = split ? entries.findIndex(([id]) => id === split.right) : -1;
  return {
    tabs: entries.map(([, tab]) => tab.url),
    queries: entries.map(([, tab]) => tab.webSearch?.query || ''),
    activeIndex: Math.max(0, entries.findIndex(([id]) => id === activeId)),
    ...(left >= 0 && right >= 0 ? { split: { left, right, ratio: split.ratio } } : {}),
    pinnedIndices: entries.flatMap(([, tab], index) => tab.pinned ? [index] : []),
  };
}

function saveSession() {
  if (!tauri) return false;
  try {
    const groups = new Map([...workspaces.keys()].map((id) => [id, []]));
    for (const [id, tab] of tabs) groups.get(tab.workspaceId).push([id, tab]);
    saveSnapshot(localStorage, {
      workspaces: [...workspaces.values()].map(({ id, name, notes, activeId, recentlyClosed, split, profile, reading, clips }) => ({
        id, name, notes, recentlyClosed, profile, reading, clips, ...serializeTabs(groups.get(id), activeId, split),
      })),
      projects,
      activeWorkspaceId: activeWorkspace.id,
      favorites: Array.from(favorites, ([url, title]) => ({ url, title, ...(favoriteFolders.has(url) ? { folder: favoriteFolders.get(url) } : {}) })),
      folders,
      sidebar: sidebarSettings,
      appearance,
      searchProvider,
      searchEngine,
    });
    storageFailed = false;
    return true;
  } catch {
    if (!storageFailed) showError('O Orla não conseguiu salvar a sessão neste dispositivo.');
    storageFailed = true;
    return false;
  }
}

const showOffline = initOffline();
const downloads = initDownloads(invoke);
const extensions = initExtensions(invoke);
const find = initFind(invoke, (focusId) => {
  if (focusId !== undefined) schedule(() => syncView(focusId));
  else scheduleLayout();
});
const devtools = initDevTools(invoke, scheduleLayout);
const pageActions = initPageActions(invoke,
  () => byId('page-dialog').close(),
  (url) => schedule(() => openTab(url)),
);

const pageCapture = initPageCapture({
  invoke,
  open: openDialog,
  layout: scheduleLayout,
  align: async (id) => {
    const panes = visiblePanes();
    if (!panes.some(pane => pane.id === id)) throw new Error('Selecione uma aba visível para capturar.');
    await invoke('show_tab', { id, focus: false, panes });
  },
});

function render() {
  const tab = tabs.get(activeWorkspace.activeId);
  const page = tab.loaded && tab.url && !tab.failure ? { id: activeWorkspace.activeId, url: tab.url } : null;
  devtools.setPage(page);
  find.setPage(page);
  pageActions.set(page);
  pageCapture.setPage(page);
  byId('page-reading-save').textContent = activeWorkspace.reading.some((item) => item.url === tab.url) ? 'Remover de Ler depois' : 'Salvar para ler depois';
  workspaceControls.renderCurrent(activeWorkspace.name);
  if (notesInput.value !== activeWorkspace.notes) notesInput.value = activeWorkspace.notes;
  if (!notesPreview.hidden && previewedNote !== notesInput.value) {
    previewedNote = notesInput.value;
    renderNotesMarkdown(previewedNote, notesPreview);
  }
  byId('notes-workspace').textContent = activeWorkspace.name;
  notesStatus.textContent = storageFailed ? 'Alterações ainda não salvas.' : 'Salvo neste dispositivo';
  updateWindowTitle();
  if (!addressDirty) address.value = tab.url || tab.webSearch?.query || '';
  home.hidden = tab.loaded || Boolean(tab.webSearch);
  showOffline(tab.failure);
  renderSplit();
  webSearch.render(tab.webSearch);
  for (const button of document.querySelectorAll('[data-tab-action]')) {
    button.disabled = !tab.loaded;
  }

  const saved = favorites.has(tab.url);
  const label = saved ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
  favoriteButton.disabled = !tab.url;
  favoriteButton.setAttribute('aria-pressed', String(saved));
  favoriteButton.title = label;
  setIcon(favoriteButton, saved ? 'starred' : 'star');
}

function renderFavorites() {
  const list = byId('favorites-list');
  const expanded = new Set([...list.querySelectorAll('details[open]')].map((node) => node.dataset.folder));
  list.replaceChildren();
  favoriteMarks.clear();
  favoriteIcons.prune();
  const folders = new Map();
  byId('favorites-empty').hidden = favorites.size > 0;
  for (const [url, title] of favorites) {
    const button = document.createElement('button');
    const mark = document.createElement('span');
    mark.className = 'favorite-mark';
    mark.setAttribute('aria-hidden', 'true');
    const placeholder = document.createElement('span');
    placeholder.textContent = Array.from(title)[0].toLocaleUpperCase('pt-BR');
    mark.append(placeholder);
    setFavoriteMark(mark, favoriteIcons.get(url));
    const origin = favoriteIconOrigin(url);
    const marks = favoriteMarks.get(origin) || [];
    marks.push(mark);
    favoriteMarks.set(origin, marks);
    const text = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = title;
    const host = document.createElement('small');
    host.textContent = new URL(url).hostname.replace(/^www\./, '');
    text.append(name, host);
    button.append(mark, text);
    button.title = url;
    button.addEventListener('click', () => schedule(() => go(url)));
    let destination = list;
    const path = favoriteFolders.get(url) || [];
    for (let i = 0; i < path.length; i++) {
      const key = JSON.stringify(path.slice(0, i + 1));
      if (!folders.has(key)) {
        const folder = document.createElement('details');
        folder.className = 'bookmark-folder';
        folder.dataset.folder = key;
        folder.open = expanded.has(key);
        const name = document.createElement('summary');
        name.textContent = path[i];
        const contents = document.createElement('div');
        contents.className = 'bookmark-folder-items';
        folder.append(name, contents);
        destination.append(folder);
        folders.set(key, contents);
      }
      destination = folders.get(key);
    }
    destination.append(button);
  }
}

const bookmarkFile = byId('bookmarks-file');
const bookmarkProfileFile = byId('bookmarks-profile-file');
const bookmarkDialog = byId('bookmark-import-dialog');
const bookmarkChoose = byId('bookmarks-import');
const bookmarkProfileChoose = byId('bookmarks-import-profile');
const bookmarkUndo = byId('bookmarks-undo');
const bookmarkStatus = byId('bookmarks-status');
const bookmarkConfirm = byId('bookmarks-confirm');
let bookmarkPreview = null;
let undoBookmarks = [];
let bookmarkOpener = bookmarkChoose;
let bookmarkReading = false;

bookmarkChoose.addEventListener('click', () => bookmarkFile.click());
byId('start-import').addEventListener('click', () => bookmarkFile.click());
bookmarkProfileChoose.addEventListener('click', () => bookmarkProfileFile.click());

async function openBookmarkPreview(input, opener, profile) {
  const file = input.files[0];
  input.value = '';
  if (!file || bookmarkReading || bookmarkDialog.open) return;
  bookmarkReading = true;
  bookmarkOpener = opener;
  bookmarkChoose.disabled = true;
  bookmarkProfileChoose.disabled = true;
  bookmarkStatus.textContent = '';
  try {
    bookmarkPreview = await readBookmarkFile(file, { profile });
    const { additions, duplicates, ignored, folderCount } = planBookmarkImport(bookmarkPreview, favorites);
    byId('bookmarks-preview-summary').textContent =
      `${additions.length} novos · ${folderCount} pastas · ${duplicates} repetidos · ${ignored} incompatíveis`;
    const paths = [...new Set(additions.map(({ folder }) => folder.join(' › ')).filter(Boolean))];
    const sample = byId('bookmarks-preview-folders');
    sample.textContent = paths.slice(0, 4).join(' · ') + (paths.length > 4 ? ' · …' : '');
    sample.hidden = paths.length === 0;
    bookmarkConfirm.disabled = additions.length === 0;
    bookmarkDialog.showModal();
  } catch (error) {
    bookmarkStatus.textContent = error.message;
  } finally {
    bookmarkReading = false;
    bookmarkChoose.disabled = false;
    bookmarkProfileChoose.disabled = false;
  }
}

bookmarkFile.addEventListener('change', () => openBookmarkPreview(bookmarkFile, bookmarkChoose, false));
bookmarkProfileFile.addEventListener('change', () => openBookmarkPreview(bookmarkProfileFile, bookmarkProfileChoose, true));

byId('bookmarks-cancel').addEventListener('click', () => bookmarkDialog.close());
bookmarkDialog.addEventListener('close', () => {
  // Guard against a queued close event from a previous opening.
  if (!bookmarkDialog.open) bookmarkPreview = null;
  if (!bookmarkDialog.open && !home.hidden) bookmarkOpener.focus();
});
bookmarkConfirm.addEventListener('click', () => {
  if (!bookmarkPreview) return;
  const { additions, duplicates, ignored } = planBookmarkImport(bookmarkPreview, favorites);
  if (!additions.length) {
    bookmarkStatus.textContent = 'Nenhum favorito novo para importar.';
    bookmarkDialog.close();
    return;
  }
  for (const { url, title, folder } of additions) {
    favorites.set(url, title);
    if (folder.length) favoriteFolders.set(url, folder);
  }
  if (!saveSession()) {
    for (const { url } of additions) {
      favorites.delete(url);
      favoriteFolders.delete(url);
    }
    bookmarkStatus.textContent = 'Não foi possível salvar os favoritos neste dispositivo.';
    bookmarkDialog.close();
    return;
  }
  undoBookmarks = additions;
  bookmarkUndo.hidden = false;
  renderFavorites();
  render();
  bookmarkStatus.textContent = `Importados: ${additions.length}. Repetidos: ${duplicates}. Incompatíveis: ${ignored}.`;
  bookmarkDialog.close();
});
bookmarkUndo.addEventListener('click', () => {
  if (!undoBookmarks.length) return;
  for (const { url } of undoBookmarks) {
    favorites.delete(url);
    favoriteFolders.delete(url);
  }
  if (!saveSession()) {
    for (const { url, title, folder } of undoBookmarks) {
      favorites.set(url, title);
      if (folder.length) favoriteFolders.set(url, folder);
    }
    bookmarkStatus.textContent = 'Não foi possível desfazer a importação neste dispositivo.';
    return;
  }
  undoBookmarks = [];
  bookmarkUndo.hidden = true;
  renderFavorites();
  render();
  bookmarkStatus.textContent = 'Última importação desfeita.';
  bookmarkChoose.focus();
});

toggleNotesPreview.addEventListener('click', () => {
  const show = notesPreview.hidden;
  notesPreview.hidden = !show;
  notesInput.hidden = show;
  toggleNotesPreview.textContent = show ? 'Editar nota' : 'Prévia Markdown';
  toggleNotesPreview.setAttribute('aria-pressed', String(show));
  if (show) {
    previewedNote = notesInput.value;
    renderNotesMarkdown(previewedNote, notesPreview);
  } else notesInput.focus();
});

notesInput.addEventListener('input', () => {
  activeWorkspace.notes = workspaceNotes(notesInput.value);
  notesStatus.textContent = saveSession() ? 'Salvo neste dispositivo' : 'Alterações ainda não salvas.';
});

function resumeRow(url, activate, title = '', date = null) {
  const row = document.createElement('li');
  const button = document.createElement('button');
  const host = document.createElement('strong');
  const detail = document.createElement('span');
  const address = new URL(url);
  host.textContent = title || address.hostname;
  detail.textContent = date ? visitDate.format(date) + ' · ' + address.hostname : address.pathname + address.search + address.hash;
  button.title = url;
  button.append(host, detail);
  button.addEventListener('click', () => schedule(activate));
  row.append(button);
  return row;
}

function workspaceTabs(workspace = activeWorkspace) {
  return [...tabs].filter(([, tab]) => tab.workspaceId === workspace.id);
}

function orderedTabs() {
  return workspaceTabs().sort(([, first], [, second]) => Number(second.pinned) - Number(first.pinned));
}

function renderResume() {
  clipControls.render(activeWorkspace);
  renderReadingList();
  const open = byId('resume-open');
  const closed = byId('resume-closed');
  open.replaceChildren();
  closed.replaceChildren();
  for (const [id, tab] of orderedTabs()) {
    if (!tab.url || id === activeWorkspace.activeId) continue;
    open.append(resumeRow(tab.url, () => selectTab(id), tab.title));
  }
  for (let index = activeWorkspace.recentlyClosed.length - 1; index >= 0; index--) {
    const entry = activeWorkspace.recentlyClosed[index];
    closed.append(resumeRow(entry.url, () => reopenTab(entry), entry.title));
  }
  byId('resume-open-empty').hidden = open.childElementCount > 0;
  byId('resume-closed-empty').hidden = closed.childElementCount > 0;
  renderHistory();
}

function saveHistory() {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    showError('O Orla não conseguiu salvar o histórico neste dispositivo.');
  }
}

function renderHistory() {
  const empty = byId('history-empty');
  const query = historyFilter.value.trim();
  const entries = history.filter((entry) => matchesPage(query, entry.url, entry.title));
  historyList.replaceChildren();
  historyClear.disabled = !history.length;
  if (!history.length) historyConfirm.hidden = true;
  empty.hidden = entries.length > 0;
  empty.textContent = query ? 'Nenhuma visita encontrada.' : 'As páginas visitadas aparecem aqui.';
  for (const entry of entries) {
    const row = resumeRow(entry.url, () => go(entry.url), entry.title, entry.visitedAt);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'delete-visit';
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Apagar visita a ' + (entry.title || new URL(entry.url).hostname));
    remove.addEventListener('click', () => {
      history = history.filter((item) => item !== entry);
      saveHistory();
      renderHistory();
      historyFilter.focus();
    });
    row.append(remove);
    historyList.append(row);
  }
}

historyFilter.addEventListener('input', renderHistory);
historyClear.addEventListener('click', () => {
  historyConfirm.hidden = false;
  byId('history-cancel').focus();
});
byId('history-cancel').addEventListener('click', () => {
  historyConfirm.hidden = true;
  historyClear.focus();
});
byId('history-delete-all').addEventListener('click', () => {
  history = [];
  historyConfirm.hidden = true;
  saveHistory();
  renderHistory();
  historyFilter.focus();
});

const pomodoroNotice = byId('pomodoro-notice');
const pomodoroNoticeText = byId('pomodoro-notice-text');
const { reset: resetHome, showPomodoro, pomodoro } = initHome(renderResume, {
  syncAlarm: (token, delayMs) => {
    if (tauri) void invoke('set_pomodoro_alarm', { token, delayMs }).catch(() => {});
  },
  onNotice: (message) => {
    if (pomodoroNoticeText.textContent === message) return;
    pomodoroNotice.hidden = !message;
    pomodoroNoticeText.textContent = message;
    queueMicrotask(scheduleLayout);
  },
});
byId('pomodoro-notice-open').addEventListener('click', () => schedule(async () => {
  if (home.hidden) await openTab();
  showPomodoro();
}));
byId('pomodoro-notice-dismiss').addEventListener('click', () => {
  pomodoro.acknowledge();
  address.focus();
});

function showCurrentAddress() {
  addressDirty = false;
  address.setCustomValidity('');
  const tab = tabs.get(activeWorkspace.activeId);
  address.value = tab.url || tab.webSearch?.query || '';
}

const splitView = byId('split-view');

function presentedSplit() {
  const split = activeWorkspace.split;
  if (!split || ![split.left, split.right].includes(activeWorkspace.activeId)) return null;
  return [split.left, split.right].every((id) => tabs.get(id)?.url && !tabs.get(id).failure) ? split : null;
}

function renderSplit() {
  const split = presentedSplit();
  splitView.hidden = !split;
  if (!split) return;
  const percent = Math.round(split.ratio * 100);
  splitView.style.setProperty('--split-left', percent + '%');
  byId('split-divider').setAttribute('aria-valuenow', percent);
  for (const side of ['left', 'right']) {
    const id = split[side];
    const tab = tabs.get(id);
    const button = byId('split-' + side + '-title');
    button.textContent = tab.title || new URL(tab.url).hostname;
    button.title = tab.url;
    button.setAttribute('aria-current', String(id === activeWorkspace.activeId));
  }
}

function viewportFor(id) {
  const split = presentedSplit();
  const pane = split ? byId(id === split.left ? 'split-left' : 'split-right') : stage;
  const { x, y, width, height } = pane.getBoundingClientRect();
  return { x, y, width, height };
}

function visibleIds() {
  const split = presentedSplit();
  return split ? [split.left, split.right] : [activeWorkspace.activeId];
}

function visiblePanes() {
  return document.querySelector('dialog[open]') ? [] : visibleIds().filter((id) => {
    const tab = tabs.get(id);
    return tab.loaded && tab.url && !tab.failure;
  }).map((id) => ({ id, viewport: viewportFor(id) }));
}

bindSplit(splitView, (ratio) => {
  const split = presentedSplit();
  if (!split) return;
  split.ratio = ratio;
  renderSplit();
  scheduleLayout();
}, saveSession);
for (const side of ['left', 'right']) {
  byId('split-' + side + '-title').addEventListener('click', () => schedule(() => selectTab(presentedSplit()?.[side])));
}
byId('split-close').addEventListener('click', () => schedule(async () => {
  activeWorkspace.split = null;
  saveSession();
  await syncView();
}));

function setSplitFocus(id) {
  const split = presentedSplit();
  if (!split || activeWorkspace.activeId === id || (id !== split.left && id !== split.right)) return;
  activeWorkspace.activeId = id;
  omnibox.close();
  showCurrentAddress();
  render();
  refreshTabList();
  saveSession();
}

async function selectTab(id) {
  omnibox.close();
  const workspace = workspaces.get(tabs.get(id)?.workspaceId);
  if (!workspace) return;
  if (workspace !== activeWorkspace) switchWorkspace(workspace, id);
  if (id !== activeWorkspace.activeId) {
    activeWorkspace.activeId = id;
    showCurrentAddress();
    saveSession();
  }
  await syncView(id);
}

async function closeTab(id) {
  const tab = tabs.get(id);
  if (tab?.workspaceId !== activeWorkspace.id) return;
  if (tab.loaded) await invoke('tab_action', { id, action: 'close' });

  if (tab.url) {
    activeWorkspace.recentlyClosed.push({ url: tab.url, pinned: tab.pinned, title: tab.title });
    if (activeWorkspace.recentlyClosed.length > 20) activeWorkspace.recentlyClosed.shift();
  }
  detachActiveWorkspaceTab(id);
  saveSession();
  await syncView();
}

const tabPreview = byId('tab-preview');
const previewImage = byId('tab-preview-image');
let previewTarget;
let previewTimer;

function closeTabPreview() {
  clearTimeout(previewTimer);
  previewTarget?.removeAttribute('aria-describedby');
  previewTarget = undefined;
  tabPreview.hidden = true;
}

function renderTabPreview() {
  if (!previewTarget) return;
  const tab = tabs.get(Number(previewTarget.dataset.tabId));
  if (!tab?.url) return;
  const description = byId('tab-preview-description');
  description.textContent = tab.description || '';
  description.hidden = !description.textContent;
  byId('tab-preview-title').textContent = tab.socialTitle || tab.title || new URL(tab.url).hostname;
  byId('tab-preview-host').textContent = new URL(tab.url).hostname;
  previewImage.hidden = !tab.thumbnail;
  if (tab.thumbnail) previewImage.src = tab.thumbnail;
  else previewImage.removeAttribute('src');
  previewTarget.setAttribute('aria-describedby', 'tab-preview');
  tabPreview.hidden = false;
}

function queueTabPreview(button) {
  if (previewTarget === button) return;
  closeTabPreview();
  const id = Number(button.dataset.tabId);
  const tab = tabs.get(id);
  if (!tab?.url || sidebarSettings.collapsed) return;
  previewTarget = button;
  previewTimer = setTimeout(() => {
    renderTabPreview();
    if (!tauri || !tab.loaded || !tab.ready || tab.failure || tab.thumbnail ||
        presentedSplit() || activeWorkspace.activeId !== id) return;
    const { width, height } = stage.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;
    invoke('tab_preview', { id, width: Math.round(width * scale), height: Math.round(height * scale) }).catch(() => {
      // Metadata remains available if a page cannot be captured.
    });
  }, 350);
}

function updateWindowTitle() {
  const title = tabs.get(activeWorkspace.activeId)?.title;
  const fullTitle = title ? title + ' · Orla Browser' : 'Orla Browser';
  if (document.title === fullTitle) return;
  document.title = fullTitle;
  tauri?.window?.getCurrentWindow().setTitle?.(fullTitle).catch(showError);
}

function updateTabTitle(id, url, title) {
  const tab = tabs.get(id);
  if (!tab || !title) return;
  tab.pendingTitle = { url, title };
  if (tab.url !== url || tab.title === title) return;
  tab.title = title;
  if (id === activeWorkspace.activeId) updateWindowTitle();
  if (tab.visit?.url === url && history.includes(tab.visit)) {
    tab.visit.title = title;
    saveHistory();
  }
  if (tab.workspaceId === activeWorkspace.id) {
    refreshTabList();
    renderSplit();
  }
}

function resetTabPreview(tab) {
  delete tab.socialTitle;
  delete tab.description;
  delete tab.thumbnail;
  delete tab.favicon;
  delete tab.ready;
}

const tabRows = new Map();

function canReorder(id) {
  return !sidebarSettings.collapsed && !tabFilter.value.trim() && tabs.get(id)?.workspaceId === activeWorkspace.id;
}

function moveTabWithinSpace(source, destination, after) {
  if (!canReorder(source) || !canReorder(destination)) return;
  const updated = reorderTabs(orderedTabs(), source, destination, after);
  if (!updated) return;
  for (const [id] of updated) tabs.delete(id);
  for (const [id, tab] of updated) tabs.set(id, tab);
  saveSession();
  refreshTabList();
  if (!home.hidden && !byId('home-resume').hidden) renderResume();
  const position = updated.findIndex(([id]) => id === source) + 1;
  byId('tab-order-status').textContent = 'Aba movida para a posição ' + position + ' de ' + updated.length + '.';
}

function neighboringTab(id, delta) {
  if (!canReorder(id)) return;
  const entries = orderedTabs();
  const position = entries.findIndex(([tabId]) => tabId === id);
  const neighbor = entries[position + delta];
  return neighbor?.[1].pinned === entries[position][1].pinned ? neighbor[0] : undefined;
}

function nudgeTab(id, delta) {
  const neighbor = neighboringTab(id, delta);
  if (neighbor !== undefined) moveTabWithinSpace(id, neighbor, delta > 0);
}

const tabDrag = initTabDrag(tabList, {
  canDrag: canReorder,
  canDrop: (source, destination) => source !== destination && canReorder(source) && canReorder(destination)
    && tabs.get(source).pinned === tabs.get(destination).pinned,
  move: (source, destination, after) => schedule(() => moveTabWithinSpace(source, destination, after)),
  onStart: closeTabPreview,
});

function buildTabRow(id) {
  const row = document.createElement('li');
  row.dataset.tabRow = String(id);
  const select = document.createElement('button');
  select.className = 'tab-select';
  select.dataset.tabId = String(id);
  select.dataset.focusKey = 'select-' + id;
  select.setAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown Shift+F10');
  const mark = document.createElement('span');
  mark.className = 'tab-mark';
  mark.setAttribute('aria-hidden', 'true');
  const text = document.createElement('span');
  text.className = 'tab-title';
  select.append(mark, text);
  select.addEventListener('click', () => {
    closeTabPreview();
    schedule(() => selectTab(id));
  });
  select.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'touch') queueTabPreview(select);
  });
  select.addEventListener('pointerleave', () => {
    if (previewTarget === select) closeTabPreview();
  });
  select.addEventListener('focus', () => {
    if (select.matches(':focus-visible')) queueTabPreview(select);
  });
  select.addEventListener('blur', () => {
    if (previewTarget === select) closeTabPreview();
  });
  select.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && previewTarget === select) closeTabPreview();
    if (event.key === 'ContextMenu' || event.key === 'F10' && event.shiftKey) {
      event.preventDefault();
      openTabOptions(id);
    } else if (event.altKey && !event.ctrlKey && !event.shiftKey && !event.metaKey && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      schedule(() => nudgeTab(id, event.key === 'ArrowUp' ? -1 : 1));
    }
  });

  row.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    openTabOptions(id);
  });
  select.addEventListener('auxclick', (event) => {
    if (event.button === 1) {
      event.preventDefault();
      schedule(() => closeTab(id));
    }
  });
  const actions = document.createElement('div');
  actions.className = 'tab-actions';
  const menu = document.createElement('button');
  menu.className = 'icon';
  menu.dataset.focusKey = 'menu-' + id;
  menu.setAttribute('aria-haspopup', 'dialog');
  menu.setAttribute('aria-controls', 'tab-dialog');
  menu.addEventListener('click', () => openTabOptions(id, menu));
  setIcon(menu, 'more');
  const pin = document.createElement('button');
  pin.className = 'icon';
  pin.dataset.pin = String(id);
  pin.dataset.focusKey = 'pin-' + id;
  pin.addEventListener('click', () => schedule(() => togglePin(id)));
  const close = document.createElement('button');
  close.className = 'icon';
  close.dataset.focusKey = 'close-' + id;
  close.addEventListener('click', () => schedule(() => closeTab(id)));
  setIcon(close, 'close');
  actions.append(pin, menu, close);
  row.append(select, actions);
  const parts = { row, select, mark, text, actions, pin, menu, close };
  tabRows.set(id, parts);
  return parts;
}

function togglePin(id) {
  const tab = tabs.get(id);
  if (tab?.workspaceId !== activeWorkspace.id || !tab.url) return;
  const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const positions = new Map();
  if (animate) {
    for (const row of tabList.children) {
      positions.set(row, row.getBoundingClientRect().top);
      for (const animation of row.getAnimations()) animation.cancel();
    }
  }
  tab.pinned = !tab.pinned;
  saveSession();
  refreshTabList(id);
  for (const [row, top] of positions) {
    const delta = top - row.getBoundingClientRect().top;
    if (row.isConnected && delta) {
      row.animate([{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }], {
        duration: 180, easing: 'cubic-bezier(.2,.75,.25,1)',
      });
    }
  }
}

function refreshTabList(animatedPinId) {
  const target = document.activeElement?.closest('#tab-list button')?.dataset.focusKey;
  const scroll = tabList.scrollTop;
  const visible = new Set();
  closeTabPreview();
  reopenButton.disabled = !activeWorkspace.recentlyClosed.length;
  const filter = sidebarSettings.collapsed ? '' : tabFilter.value.trim().toLocaleLowerCase('pt-BR');
  let index = 0;
  for (const [id, tab] of orderedTabs()) {
    if (sidebarSettings.collapsed && id !== activeWorkspace.activeId) continue;
    const title = tab.url ? tab.title || new URL(tab.url).hostname : tab.webSearch?.query || 'Nova aba';
    if (filter && !title.toLocaleLowerCase('pt-BR').includes(filter) && !tab.url.toLowerCase().includes(filter)) continue;
    const { row, select, mark, text, actions, pin, menu, close } = tabRows.get(id) ?? buildTabRow(id);
    visible.add(id);
    row.dataset.pinned = String(tab.pinned);
    row.dataset.active = String(id === activeWorkspace.activeId);
    select.setAttribute('aria-label', title);
    select.draggable = canReorder(id);
    menu.setAttribute('aria-label', 'Ações da aba ' + title);
    menu.title = 'Ações da aba';
    if (id === activeWorkspace.activeId) select.setAttribute('aria-current', 'true');
    else select.removeAttribute('aria-current');
    if (!tab.url || sidebarSettings.collapsed) select.title = title;
    else select.removeAttribute('title');
    setIcon(mark, tab.url ? 'globe' : tab.webSearch ? 'search' : 'page');
    text.textContent = title;
    pin.hidden = !tab.url;
    actions.hidden = sidebarSettings.collapsed;
    setIcon(pin, tab.pinned ? 'pinned' : 'pin', id === animatedPinId);
    pin.setAttribute('aria-label', 'Fixar aba ' + title);
    pin.setAttribute('aria-pressed', String(tab.pinned));
    pin.title = tab.pinned ? 'Desafixar aba' : 'Fixar aba';
    close.setAttribute('aria-label', 'Fechar aba ' + title);
    close.title = 'Fechar aba';
    const slot = tabList.children[index++];
    if (slot !== row) tabList.insertBefore(row, slot ?? null);
  }
  for (const [id, { row, pin }] of tabRows) {
    if (visible.has(id)) continue;
    releaseIcon(pin);
    row.remove();
    tabRows.delete(id);
  }
  byId('tabs-empty').hidden = visible.size > 0;
  tabList.scrollTop = scroll;
  if (target) {
    const next = tabList.querySelector(`[data-focus-key="${target}"]:not([hidden])`)
      ?? tabList.querySelector('[aria-current="true"]') ?? tabFilter;
    if (next !== document.activeElement) next.focus({ preventScroll: true });
  }
}

function createTab(url = '', pinned = false, workspace = activeWorkspace) {
  const id = nextId++;
  tabs.set(id, { workspaceId: workspace.id, url, loaded: false, pinned, title: knownTitles.get(url) || '' });
  if (workspace === activeWorkspace) workspace.activeId = id;
  return id;
}

function detachActiveWorkspaceTab(id) {
  const ids = orderedTabs().map(([tabId]) => tabId);
  const index = ids.indexOf(id);
  tabs.delete(id);
  if (activeWorkspace.split && [activeWorkspace.split.left, activeWorkspace.split.right].includes(id)) activeWorkspace.split = null;
  if (id !== activeWorkspace.activeId) return;
  if (ids.length === 1) createTab();
  else activeWorkspace.activeId = ids[index + 1] ?? ids[index - 1];
  showCurrentAddress();
}

function searchState(query, status = '') {
  return { query, results: [], status };
}

async function syncView(focusTabId) {
  render();
  refreshTabList();
  if (!home.hidden && !byId('home-resume').hidden) renderResume();
  if (!tauri) return;
  if (!document.querySelector('dialog[open]')) {
    for (const id of visibleIds()) {
      const tab = tabs.get(id);
      if (!tab?.url || tab.failure || tab.loaded) continue;
      // If one split navigation already failed, use the now-visible layout for the next view.
      renderSplit();
      try {
        await invoke('navigate_tab', { id, address: tab.url, viewport: viewportFor(id), profile: activeWorkspace.profile });
      } catch {
        tab.failure = 'navigation';
      }
      tab.loaded = true;
    }
    render();
    await pageActions.apply().catch(showError);
  }
  const panes = visiblePanes();
  const active = tabs.get(activeWorkspace.activeId);
  const hasActivePane = panes.some(({ id }) => id === activeWorkspace.activeId);
  await invoke('show_tab', {
    id: hasActivePane ? activeWorkspace.activeId : null,
    focus: (hasActivePane && focusTabId === activeWorkspace.activeId) || Boolean(active.failure && !panes.length),
    panes,
  });
}

async function go(url) {
  shellStatus.clear();
  omnibox.close();
  const target = websiteAddress(url);
  if (!target) throw new Error('Use um endereço HTTP ou HTTPS válido, sem credenciais.');

  const id = activeWorkspace.activeId;
  const tab = tabs.get(id);
  try {
    await invoke('navigate_tab', { id, address: target, viewport: viewportFor(id), profile: activeWorkspace.profile });
    delete tab.failure;
  } catch {
    tab.failure = 'navigation';
  }
  if (tab.url !== target) {
    resetTabPreview(tab);
    tab.title = '';
  }
  tab.url = target;
  delete tab.webSearch;
  tab.loaded = true;
  showCurrentAddress();
  homeSearch.value = '';
  saveSession();
  await syncView(id);
}

function openDialog(dialog, canOpen = () => true, initialFocus) {
  return schedule(async () => {
    if (document.querySelector('dialog[open]') || !canOpen()) return false;
    omnibox.close();
    if (tauri) await invoke('show_tab', { id: null });
    if (!canOpen()) {
      await syncView();
      return false;
    }
    if (initialFocus?.isConnected && dialog.contains(initialFocus)) {
      dialog.querySelector('[autofocus]')?.removeAttribute('autofocus');
      initialFocus.setAttribute('autofocus', '');
    }
    dialog.showModal();
    return true;
  });
}

async function openTab(url, pinned) {
  omnibox.close();
  createTab(url, pinned);
  if (!url) resetHome();
  showCurrentAddress();
  saveSession();
  await syncView(url ? activeWorkspace.activeId : undefined);
  if (!url) address.focus();
}

function hasContent(tab) {
  return Boolean(tab.url || tab.webSearch);
}

function workspaceOptions() {
  const counts = new Map();
  for (const { workspaceId, url, webSearch } of tabs.values()) {
    if (url || webSearch) counts.set(workspaceId, (counts.get(workspaceId) || 0) + 1);
  }
  return [...workspaces.values()].map(({ id, name, profile }) => ({ id, name, profile, count: counts.get(id) || 0 }));
}

async function moveTabToWorkspace(tabId, workspaceId) {
  const target = workspaces.get(workspaceId);
  const tab = tabs.get(tabId);
  if (!target || target === activeWorkspace || tab?.workspaceId !== activeWorkspace.id || !hasContent(tab)) return false;
  if (tab.loaded && target.profile !== activeWorkspace.profile) {
    await invoke('tab_action', { id: tabId, action: 'close' });
    tab.loaded = false;
    delete tab.failure;
    resetTabPreview(tab);
  }
  detachActiveWorkspaceTab(tabId);
  const targetEntries = workspaceTabs(target);
  if (targetEntries.length === 1 && !hasContent(targetEntries[0][1])) {
    tabs.delete(targetEntries[0][0]);
    target.activeId = tabId;
  }
  tab.workspaceId = target.id;
  tabs.set(tabId, tab);
  saveSession();
  byId('tab-order-status').textContent = 'Aba movida para ' + target.name + '.';
  return true;
}

const tabDialog = byId('tab-dialog');
let optionsTabId;

function openTabOptions(id, opener = tabRows.get(id)?.select) {
  const tab = tabs.get(id);
  if (tab?.workspaceId !== activeWorkspace.id || document.querySelector('dialog[open]')) return;
  closeTabPreview();
  optionsTabId = id;
  byId('tab-dialog-title').textContent = tab.title || tab.url || 'Nova aba';
  const active = tabs.get(activeWorkspace.activeId);
  byId('tab-menu-split').disabled = id === activeWorkspace.activeId || !tab.url || !active?.url || Boolean(tab.failure || active.failure);
  byId('tab-menu-pin').disabled = !tab.url;
  byId('tab-menu-pin').textContent = tab.pinned ? 'Desafixar aba' : 'Fixar aba';
  byId('tab-menu-up').disabled = neighboringTab(id, -1) === undefined;
  byId('tab-menu-down').disabled = neighboringTab(id, 1) === undefined;
  const targets = [...workspaces.values()].filter((workspace) => workspace !== activeWorkspace);
  const field = byId('tab-menu-space');
  field.replaceChildren(...targets.map(({ id, name, profile }) =>
    new Option(name + (profile !== activeWorkspace.profile ? ' · outro perfil' : ''), id)));
  byId('tab-menu-move-form').hidden = !targets.length || !hasContent(tab);
  updateTabMoveNote();
  opener?.focus({ preventScroll: true });
  const first = tabDialog.querySelector('.tab-dialog-actions button:not(:disabled)');
  openDialog(tabDialog, () => optionsTabId === id && tabs.get(id)?.workspaceId === activeWorkspace.id, first);
}

function updateTabMoveNote() {
  const tab = tabs.get(optionsTabId);
  const destination = workspaces.get(Number(byId('tab-menu-space').value));
  const changesProfile = Boolean(tab?.loaded && destination && activeWorkspace.profile !== destination.profile);
  byId('tab-menu-move-note').textContent = changesProfile
    ? 'A aba será reaberta no outro perfil. A sessão e alterações não salvas podem não acompanhar.'
    : '';
}

function tabOption(action) {
  const id = optionsTabId;
  if (!tabDialog.open) return;
  tabDialog.close();
  schedule(async () => {
    const tab = tabs.get(id);
    if (tab?.workspaceId === activeWorkspace.id) await action(id, tab);
    if (document.activeElement === document.body && !document.querySelector('dialog[open]')) {
      (tabRows.get(activeWorkspace.activeId)?.select ?? address).focus({ preventScroll: true });
    }
  });
}

byId('tab-menu-split').addEventListener('click', () => tabOption(async (id) => {
  const left = activeWorkspace.activeId;
  if (left === id || !tabs.get(left)?.url || !tabs.get(id)?.url) return;
  activeWorkspace.split = { left, right: id, ratio: .5 };
  activeWorkspace.activeId = id;
  showCurrentAddress();
  saveSession();
  await syncView(id);
}));
byId('tab-menu-pin').addEventListener('click', () => tabOption(togglePin));
byId('tab-menu-up').addEventListener('click', () => tabOption((id) => nudgeTab(id, -1)));
byId('tab-menu-down').addEventListener('click', () => tabOption((id) => nudgeTab(id, 1)));
byId('tab-menu-close').addEventListener('click', () => tabOption(closeTab));
byId('tab-menu-duplicate').addEventListener('click', () => tabOption(async (_, tab) => {
  if (!tab.webSearch) return openTab(tab.url);
  const id = createTab();
  tabs.get(id).webSearch = searchState(tab.webSearch.query, 'Pesquise novamente para atualizar os resultados.');
  showCurrentAddress();
  saveSession();
  await syncView();
}));
byId('tab-menu-space').addEventListener('change', updateTabMoveNote);
byId('tab-menu-move-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const target = Number(byId('tab-menu-space').value);
  tabOption(async (id) => {
    if (await moveTabToWorkspace(id, target)) return syncView();
  });
});

const workspaceControls = initWorkspaces({
  open: openDialog,
  getState: () => ({
    spaces: workspaceOptions(),
    activeId: activeWorkspace.id,
    canMove: hasContent(tabs.get(activeWorkspace.activeId)),
    canRemove: workspaces.size > 1 && !activeWorkspace.notes.trim() && !activeWorkspace.reading.length && !activeWorkspace.clips.length && workspaceTabs().every(([, tab]) => !hasContent(tab)),
  }),
  select: (id) => schedule(() => {
    const workspace = workspaces.get(id);
    if (workspace) switchWorkspace(workspace);
  }),
  create: (name, isolated) => schedule(() => {
    const profile = isolated ? Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('') : null;
    switchWorkspace(newWorkspace(name, { profile }));
  }),
  createFromLinks: (name, seed) => schedule(() => {
    const previous = activeWorkspace;
    const firstNewId = nextId;
    const workspace = newWorkspace(name, seed);
    activeWorkspace = workspace;
    if (!saveSession()) {
      activeWorkspace = previous;
      workspaces.delete(workspace.id);
      for (let id = firstNewId; id < nextId; id++) tabs.delete(id);
      nextId = firstNewId;
      return false;
    }
    switchWorkspace(workspace, workspace.activeId, { persist: false });
    return true;
  }),
  rename: (name) => schedule(() => {
    activeWorkspace.name = name;
    saveSession();
    workspaceControls.renderCurrent(name);
    workspaceControls.renderDialog();
  }),
  move: (id) => schedule(async () => {
    if (await moveTabToWorkspace(activeWorkspace.activeId, id)) workspaceControls.close();
  }),
  remove: () => schedule(() => {
    const target = [...workspaces.values()].find((workspace) => workspace !== activeWorkspace);
    const entries = workspaceTabs();
    if (!target || activeWorkspace.notes.trim() || activeWorkspace.reading.length || activeWorkspace.clips.length || entries.some(([, tab]) => hasContent(tab))) return;
    for (const [id] of entries) tabs.delete(id);
    workspaces.delete(activeWorkspace.id);
    switchWorkspace(target);
  }),
});

function switchWorkspace(workspace, tabId = workspace.activeId, { persist = true } = {}) {
  omnibox.close();
  closeTabPreview();
  activeWorkspace = workspace;
  workspace.activeId = tabId;
  tabFilter.value = '';
  tabDrag.end();
  showCurrentAddress();
  if (persist) saveSession();
  workspaceControls.close();
}

function addProject(project) {
  projects.unshift(project);
  if (saveSession()) return true;
  projects.shift();
  return false;
}

const projectControls = initProjects({
  getProjects: () => projects,
  getWorkspaceName: () => activeWorkspace.name,
  open: openDialog,
  importProject: addProject,
  save: (name) => {
    const entries = workspaceTabs().filter(([, tab]) => hasContent(tab));
    const project = readSavedProject({
      name, savedAt: Date.now(), notes: activeWorkspace.notes, clips: activeWorkspace.clips,
      ...serializeTabs(entries, activeWorkspace.activeId, activeWorkspace.split),
    });
    if (!project) return 'Abra uma página, escreva uma nota ou crie uma captura antes de salvar a sessão.';
    return addProject(project) || 'Não foi possível gravar a sessão neste dispositivo.';
  },
  restore: (project) => schedule(async () => {
    const workspace = newWorkspace(project.name, project);
    switchWorkspace(workspace);
    await syncView(workspace.activeId);
  }),
  remove: (project) => {
    const index = projects.indexOf(project);
    if (index < 0) return false;
    projects.splice(index, 1);
    if (saveSession()) return true;
    projects.splice(index, 0, project);
    return false;
  },
});

byId('workspace-save-project').addEventListener('click', () => {
  workspaceControls.close();
  projectControls.openSave();
});

function reopenTab(entry = activeWorkspace.recentlyClosed.at(-1)) {
  const index = activeWorkspace.recentlyClosed.indexOf(entry);
  if (index < 0) return;
  activeWorkspace.recentlyClosed.splice(index, 1);
  return openTab(entry.url, entry.pinned);
}

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('close', () => schedule(syncView));
}
for (const button of document.querySelectorAll('[data-dismiss]')) {
  button.addEventListener('click', () => button.closest('dialog').close());
}
byId('downloads-toggle').addEventListener('click', () => openDialog(byId('downloads-dialog')));
byId('offline-retry').addEventListener('click', () => schedule(() => go(tabs.get(activeWorkspace.activeId).url)));
byId('page-options').addEventListener('click', () => openDialog(byId('page-dialog')));
byId('extensions-toggle').addEventListener('click', () => {
  openDialog(byId('extensions-dialog'));
  void extensions.load();
});
byId('appearance').addEventListener('click', () => {
  const dialog = byId('appearance-dialog');
  openDialog(dialog, () => true, dialog.querySelector('input[name="theme"]:checked'));
});
const aboutDialog = byId('about-dialog');
const storeUpdateButton = byId('about-check-updates');
const storeUpdateStatus = byId('about-update-status');
let openingStore = false;
byId('about-open').addEventListener('click', () => {
  byId('appearance-dialog').close();
  storeUpdateStatus.textContent = '';
  openDialog(aboutDialog, () => true, storeUpdateButton);
});
storeUpdateButton.addEventListener('click', async () => {
  if (openingStore) return;
  openingStore = true;
  storeUpdateStatus.textContent = '';
  try {
    await invoke('open_store_updates');
  } catch {
    if (aboutDialog.open) {
      storeUpdateStatus.textContent = 'Não foi possível abrir a Microsoft Store. Abra a Store pelo menu Iniciar e procure pelo Orla Browser.';
    }
  } finally {
    openingStore = false;
  }
});
byId('agent').addEventListener('click', () => openDialog(byId('agent-dialog')));
for (const button of [byId('new-tab'), byId('add-tab')]) {
  button.addEventListener('click', () => schedule(() => openTab()));
}
reopenButton.addEventListener('click', () => schedule(reopenTab));
tabFilter.addEventListener('input', () => { tabDrag.end(); refreshTabList(); });
favoriteButton.addEventListener('click', () => {
  const { url, favicon } = tabs.get(activeWorkspace.activeId);
  if (!url) return;
  if (favorites.has(url)) {
    favorites.delete(url);
    favoriteFolders.delete(url);
    // A later re-favorite is an independent user action, not part of undo.
    undoBookmarks = undoBookmarks.filter((entry) => entry.url !== url);
    bookmarkUndo.hidden = !undoBookmarks.length;
  } else {
    favorites.set(url, new URL(url).hostname);
    if (favicon) favoriteIcons.remember(url, favicon);
  }
  saveSession();
  renderFavorites();
  setIcon(favoriteButton, favorites.has(url) ? 'starred' : 'star', true);
  render();
});

for (const button of document.querySelectorAll('[data-tab-action]')) {
  button.addEventListener('click', () => schedule(() => invoke('tab_action', { id: activeWorkspace.activeId, action: button.dataset.tabAction })));
}
if (tauri?.window) {
  const frame = tauri.window.getCurrentWindow();
  const maximizeButton = document.querySelector('[data-window-action="maximize"]');
  let resizeTimer;
  let stateVersion = 0;

  async function updateMaximizeIcon(animate = true) {
    const version = ++stateVersion;
    const maximized = await frame.isMaximized();
    if (version !== stateVersion) return;
    const label = maximized ? 'Restaurar janela' : 'Maximizar janela';
    maximizeButton.setAttribute('aria-label', label);
    maximizeButton.title = label;
    setIcon(maximizeButton, maximized ? 'restore' : 'maximize', animate);
  }

  setIcon(maximizeButton, 'maximize');
  updateMaximizeIcon(false).catch(showError);
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => updateMaximizeIcon().catch(showError), 90);
  });
  for (const [action, run] of [
    ['minimize', () => frame.minimize()],
    ['maximize', async () => {
      await frame.toggleMaximize();
      await updateMaximizeIcon();
    }],
    ['close', () => frame.close()],
  ]) {
    document.querySelector(`[data-window-action="${action}"]`)
      .addEventListener('click', () => run().catch(showError));
  }
  for (const edge of document.querySelectorAll('[data-resize]')) {
    edge.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      frame.startResizeDragging(edge.dataset.resize).catch(showError);
    });
  }
}
const webSearch = initWebSearch({
  invoke,
  isActive: (state) => tabs.get(activeWorkspace.activeId).webSearch === state,
  openResult: (url) => schedule(() => openTab(url)),
});

async function searchWeb(query) {
  if (Array.from(query).length > 300) throw new Error('Digite uma pesquisa de até 300 caracteres.');
  const external = externalSearch(searchEngine, query);
  if (external) return go(external);
  if (tabs.get(activeWorkspace.activeId).url) createTab();
  const tab = tabs.get(activeWorkspace.activeId);
  tab.webSearch = searchState(query);
  showCurrentAddress();
  homeSearch.value = '';
  saveSession();
  await syncView();
  webSearch.run(tab.webSearch, searchProvider);
}

function submitNavigation(value) {
  const destination = resolveNavigation(value);
  return destination.url ? go(destination.url) : searchWeb(destination.query);
}

byId('web-search-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const query = byId('web-search-query').value.trim();
  if (query) schedule(() => searchWeb(query));
});
byId('search-fallback').addEventListener('click', () => {
  const query = tabs.get(activeWorkspace.activeId).webSearch?.query;
  if (query) schedule(() => openTab(duckDuckGo(query)));
});
function openProviderSettings() {
  providerTestRequest++;
  providerStatus.textContent = '';
  providerInput.setCustomValidity('');
  providerInput.value = searchProvider;
  openDialog(providerDialog);
}

byId('search-provider-toggle').addEventListener('click', openProviderSettings);
byId('settings-search').addEventListener('click', () => {
  byId('appearance-dialog').close();
  openProviderSettings();
});
byId('provider-test').addEventListener('click', async () => {
  const token = ++providerTestRequest;
  try {
    const provider = providerAddress(providerInput.value);
    if (!provider) throw new Error('Informe o endereço da instância para testar a conexão.');
    providerStatus.textContent = 'Testando a conexão…';
    await invoke('search_web', { provider, query: 'Orla' });
    if (token === providerTestRequest) providerStatus.textContent = 'A conexão funcionou e o provedor retornou JSON.';
  } catch (error) {
    if (token === providerTestRequest) providerStatus.textContent = String(error.message ?? error);
  }
});
byId('search-provider-form').addEventListener('submit', (event) => {
  event.preventDefault();
  try {
    searchProvider = providerAddress(providerInput.value);
  } catch (error) {
    providerInput.setCustomValidity(error.message);
    providerInput.reportValidity();
    return;
  }
  saveSession();
  providerDialog.close();
  const state = tabs.get(activeWorkspace.activeId).webSearch;
  if (state) webSearch.run(state, searchProvider);
});
providerInput.addEventListener('input', () => {
  providerInput.setCustomValidity('');
  providerTestRequest++;
  providerStatus.textContent = '';
});

const omnibox = initOmnibox({
  input: address,
  list: byId('address-suggestions'),
  search: (query) => suggestPages(query, {
    tabs, favorites, history, workspaces, activeId: activeWorkspace.activeId, activeWorkspaceId: activeWorkspace.id,
  }),
  onSelect: (result) => schedule(async () => {
    if (result.kind === 'tab') return selectTab(result.id);
    if (result.kind === 'workspace') {
      const workspace = workspaces.get(result.id);
      if (!workspace) return;
      switchWorkspace(workspace);
      await syncView(workspace.activeId);
      return;
    }
    return go(result.url);
  }),
  onLayout: scheduleLayout,
});

for (const [form, input] of [[byId('address-form'), address], [byId('home-search-form'), homeSearch]]) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (input === address && omnibox.submit()) return;
    omnibox.close();
    const value = input.value;
    schedule(async () => {
      try {
        await submitNavigation(value);
      } catch (error) {
        if (value === input.value) shellStatus.show(String(error?.message ?? error), input);
      }
    });
  });
  input.addEventListener('input', () => shellStatus.clearFor(input));
}
address.addEventListener('input', () => { addressDirty = true; });
address.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  showCurrentAddress();
  address.select();
});

const clipControls = initClips({
  open: openDialog,
  save: (workspace, item) => {
    if (workspaces.get(workspace.id) !== workspace) return 'O espaço não está disponível.';
    const previous = workspace.clips;
    if (!item.id && previous.length >= CLIP_LIMIT) return 'O espaço chegou ao limite de 60 capturas.';
    workspace.clips = item.id
      ? previous.map((old) => old.id === item.id ? item : old)
      : [{ ...item, id: crypto.randomUUID() }, ...previous];
    if (saveSession()) return;
    workspace.clips = previous;
    return 'Não foi possível salvar a captura neste dispositivo.';
  },
  remove: (workspace, id) => {
    const previous = workspace.clips;
    workspace.clips = previous.filter((item) => item.id !== id);
    if (saveSession()) return true;
    workspace.clips = previous;
    return false;
  },
  navigate: (workspace, url) => schedule(() => {
    if (workspaces.get(workspace.id) !== workspace) return;
    if (workspace !== activeWorkspace) switchWorkspace(workspace);
    const existing = workspaceTabs(workspace).find(([, tab]) => tab.url === url);
    return existing ? selectTab(existing[0]) : openTab(url);
  }),
});

async function capturePage() {
  const workspace = activeWorkspace;
  const id = workspace.activeId;
  const tab = tabs.get(id);
  if (!tab?.url || !tab.loaded || tab.failure) return;
  const { url } = tab;
  try {
    const selection = await invoke('page_selection', { id });
    if (workspace !== activeWorkspace || workspace.activeId !== id || websiteAddress(selection?.url) !== url) {
      throw new Error('A página mudou durante a captura. Tente novamente.');
    }
    byId('page-dialog').close();
    clipControls.edit(workspace, { url, title: tab.title || new URL(url).hostname, text: selection.text });
  } catch (error) {
    if (byId('page-dialog').open) byId('page-options-status').textContent = String(error.message ?? error);
    else showError(error);
  }
}

byId('page-reference').addEventListener('click', () => schedule(capturePage));

const openQuickTabs = initQuickTabs(openDialog, () => {
  const spaces = [activeWorkspace, ...[...workspaces.values()].filter((workspace) => workspace !== activeWorkspace)];
  return spaces.flatMap((workspace) => [
    { title: workspace.name, workspaceId: workspace.id },
    ...workspace.clips.map((clip) => ({
      clip, title: clip.title, url: clip.url, workspace: workspace.name, workspaceId: workspace.id,
      searchText: clip.text + ' ' + clip.note,
    })),
    ...workspaceTabs(workspace).map(([id, tab]) => ({
      id, workspaceId: workspace.id, workspace: workspace.name, url: tab.url,
      title: tab.title || (tab.url ? new URL(tab.url).hostname : tab.webSearch?.query || 'Nova aba'),
    })),
  ]);
}, ({ id, workspaceId, clip }) => schedule(async () => {
  const workspace = workspaces.get(workspaceId);
  if (!workspace) return;
  if (clip) clipControls.edit(workspace, clip);
  else await selectTab(id ?? workspace.activeId);
}));
byId('quick-tabs-toggle').addEventListener('click', openQuickTabs);

function openPrivate() {
  return invoke('open_private');
}
byId('private-window-toolbar').addEventListener('click', () => schedule(openPrivate));
byId('private-window').addEventListener('click', () => schedule(async () => {
  await openPrivate();
  workspaceControls.close();
}));

const openReader = initReader(invoke, openDialog);
byId('page-reader').addEventListener('click', () => void openReader(activeWorkspace.activeId));
byId('page-reading-save').addEventListener('click', () => {
  const { url, title } = tabs.get(activeWorkspace.activeId);
  if (!url) return;
  const reading = activeWorkspace.reading;
  const index = reading.findIndex((item) => item.url === url);
  if (index < 0) {
    reading.unshift({ url, title: title || new URL(url).hostname });
    if (reading.length > 100) reading.pop();
  } else reading.splice(index, 1);
  saveSession();
  renderReadingList();
  byId('page-reading-save').textContent = index < 0 ? 'Remover de Ler depois' : 'Salvar para ler depois';
  byId('page-options-status').textContent = index < 0 ? 'Página salva neste espaço.' : 'Página removida da lista.';
});

function renderReadingList() {
  const reading = activeWorkspace.reading;
  const list = byId('reading-list');
  list.replaceChildren();
  byId('reading-list-empty').hidden = Boolean(reading.length);
  for (const { url, title } of reading) {
    const row = resumeRow(url, () => openTab(url), title);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remover';
    remove.setAttribute('aria-label', 'Remover da lista: ' + title);
    remove.addEventListener('click', () => {
      const index = reading.findIndex((item) => item.url === url);
      if (index >= 0) reading.splice(index, 1);
      saveSession();
      renderReadingList();
      (list.querySelector('button') ?? byId('home-resume-tab')).focus();
    });
    row.append(remove);
    list.append(row);
  }
}

initBookmarks(favorites, favoriteFolders, folders, () => {
  const saved = saveSession();
  if (saved) { undoBookmarks = []; bookmarkUndo.hidden = true; }
  renderFavorites();
  return saved;
}, openDialog, (url) => schedule(() => go(url)));

function runShortcut(action) {
  if (document.querySelector('dialog[open]')) return false;
  switch (action) {
    case 'capture':
      if (!tabs.get(activeWorkspace.activeId)?.url) return false;
      schedule(capturePage);
      return true;
    case 'quick-tabs': openQuickTabs(); return true;
    case 'private': schedule(openPrivate); return true;
    case 'find':
      omnibox.close();
      return find.open();
    case 'devtools': devtools.toggle(); return true;
    case 'address':
      omnibox.close();
      address.focus();
      address.select();
      return true;
    case 'next-tab':
    case 'previous-tab':
      schedule(() => {
        const ids = orderedTabs().map(([id]) => id);
        const offset = action === 'next-tab' ? 1 : -1;
        return selectTab(ids[(ids.indexOf(activeWorkspace.activeId) + offset + ids.length) % ids.length]);
      });
      return true;
    case 'zoom-in':
    case 'zoom-out':
    case 'zoom-reset':
      schedule(() => pageActions.adjust(action));
      return true;
    case 'new-tab': schedule(() => openTab()); return true;
    case 'reopen-tab': schedule(() => reopenTab()); return true;
    case 'close-tab': schedule(() => closeTab(activeWorkspace.activeId)); return true;
    default: return false;
  }
}

document.addEventListener('keydown', (event) => {
  if (event.altKey || event.metaKey || event.isComposing) return;
  const isDevTools = (event.key === 'F12' && !event.ctrlKey && !event.shiftKey)
    || (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'i');
  if (isDevTools) {
    event.preventDefault();
    if (!event.repeat) runShortcut('devtools');
    return;
  }
  if (!event.ctrlKey || event.repeat) return;
  const key = event.key.toLowerCase();
  const action = ({ '+': 'zoom-in', '=': 'zoom-in', '-': 'zoom-out' })[key] || (event.shiftKey
    ? { t: 'reopen-tab', tab: 'previous-tab', k: 'quick-tabs', n: 'private', y: 'capture' }
    : { f: 'find', l: 'address', t: 'new-tab', w: 'close-tab', tab: 'next-tab', '0': 'zoom-reset' })[key];
  if (runShortcut(action)) event.preventDefault();
});

let resizeFrame;
let resizing = false;
let resizePending = false;

function scheduleLayout() {
  if (!tauri) return;
  resizePending = true;
  if (resizeFrame || resizing) return;
  resizeFrame = requestAnimationFrame(async () => {
    resizeFrame = undefined;
    resizePending = false;
    resizing = true;
    try {
      await invoke('resize_tabs', { panes: visiblePanes() });
    } catch (error) {
      showError(error);
    } finally {
      resizing = false;
      if (resizePending) scheduleLayout();
    }
  });
}

const appearanceControls = initAppearance(appearance, (settings) => {
  appearance = settings;
  saveSession();
});

for (const element of document.querySelectorAll('[data-static-icon]')) {
  if (!element.dataset.iconState) setIcon(element, element.dataset.staticIcon);
}
const sidebarToggle = byId('tabs-toggle');
setIcon(sidebarToggle, sidebarSettings.collapsed ? 'sidebarClosed' : 'sidebar');
const sidebarControls = initSidebar({
  ...sidebarSettings,
  onChange(settings) {
    const changedMode = settings.collapsed !== sidebarSettings.collapsed;
    sidebarSettings = settings;
    if (changedMode) {
      setIcon(sidebarToggle, settings.collapsed ? 'sidebarClosed' : 'sidebar', appearance.motion);
      tabFilter.value = '';
      refreshTabList();
    }
    saveSession();
  },
  onResize: scheduleLayout,
});
function currentSetup() {
  return { appearance, sidebar: sidebarSettings, searchEngine };
}
initQuickSetup({
  getCurrent: currentSetup,
  openDialog,
  apply(next) {
    const previous = currentSetup();
    appearance = next.appearance;
    sidebarSettings = next.sidebar;
    searchEngine = next.searchEngine;
    if (!saveSession()) {
      appearance = previous.appearance;
      sidebarSettings = previous.sidebar;
      searchEngine = previous.searchEngine;
      return false;
    }
    appearanceControls.set(appearance);
    sidebarControls.set(sidebarSettings);
    setIcon(sidebarToggle, sidebarSettings.collapsed ? 'sidebarClosed' : 'sidebar');
    if (sidebarSettings.collapsed !== previous.sidebar.collapsed) tabFilter.value = '';
    refreshTabList();
    return true;
  },
});
renderFavorites();
if (session.recovered) {
  byId('session-recovery').hidden = false;
  saveSession();
}
byId('session-recovery-dismiss').addEventListener('click', () => {
  byId('session-recovery').hidden = true;
});
projectControls.render();
render();
refreshTabList();
if (tauri) {
  schedule(async () => {
    await tauri.event.listen('orla-location', ({ payload }) => schedule(async () => {
      const id = Number(payload.id.slice(4));
      const tab = tabs.get(id);
      const url = websiteAddress(payload.url);
      if (!tab || !url) return;
      if (!payload.finished) resetTabPreview(tab);
      if (url !== tab.url) {
        tab.url = url;
        tab.title = tab.pendingTitle?.url === url ? tab.pendingTitle.title : '';
        saveSession();
        if (id === activeWorkspace.activeId) render();
        if (tab.workspaceId === activeWorkspace.id) refreshTabList();
      }
      if (payload.failure) {
        tab.failure = payload.failure;
        tab.loaded = true;
        if (tab.workspaceId === activeWorkspace.id) {
          await syncView();
          if (id === activeWorkspace.activeId) byId('offline-retry').focus();
        }
        return;
      }
      if (payload.finished) {
        devtools.navigated(id);
        find.navigated(id);
        if (id === activeWorkspace.activeId) await pageActions.apply().catch(showError);
        tab.ready = true;
        tab.visit = addVisit(history, url, tab.title);
        if (tab.visit) saveHistory();
      }
      if (!home.hidden && !byId('home-resume').hidden) renderResume();
    }));
    await tauri.event.listen('orla-title', ({ payload }) => schedule(() => {
      const url = websiteAddress(payload.url);
      if (url) updateTabTitle(Number(payload.id.slice(4)), url, pageTitle(payload.title));
    }));
    await tauri.event.listen('orla-page-metadata', ({ payload }) => schedule(() => {
      const id = Number(payload.id.slice(4));
      const tab = tabs.get(id);
      const url = websiteAddress(payload.page.url);
      if (!tab || !url || tab.url !== url || tab.failure) return;
      tab.description = typeof payload.page.description === 'string'
        ? payload.page.description.trim().slice(0, 320) : '';
      tab.socialTitle = pageTitle(payload.page.socialTitle);
      if (!tab.title) updateTabTitle(id, url, pageTitle(payload.page.title) || tab.socialTitle);
      if (!tabPreview.hidden && Number(previewTarget?.dataset.tabId) === id) renderTabPreview();
    }));
    await tauri.event.listen('orla-favicon', ({ payload }) => schedule(() => {
      const tab = typeof payload.id === 'string' && tabs.get(Number(payload.id.slice(4)));
      const url = websiteAddress(payload.url);
      if (!tab || !url || tab.url !== url || tab.failure) return;
      const data = encodeFavoriteIcon(payload.png);
      if (!data) return;
      tab.favicon = data;
      if (favoriteIcons.remember(url, data)) {
        for (const mark of favoriteMarks.get(favoriteIconOrigin(url)) || []) {
          setFavoriteMark(mark, favoriteIcons.get(url));
        }
      }
    }));
    await tauri.event.listen('orla-tab-preview', ({ payload }) => {
      const tab = tabs.get(payload.id);
      const url = websiteAddress(payload.url);
      const data = payload.image;
      if (!tab || tab.url !== url || !tab.ready || tab.failure || typeof data !== 'string'
        || data.length > 400000 || !/^[A-Za-z0-9+/]+=*$/.test(data)) return;
      tab.thumbnail = 'data:image/jpeg;base64,' + data;
      if (!tabPreview.hidden && Number(previewTarget?.dataset.tabId) === payload.id) renderTabPreview();
    });
    await tauri.event.listen('orla-pomodoro-complete', ({ payload }) => pomodoro.completed(payload));
    await tauri.event.listen('orla-download', ({ payload }) => downloads.update(payload));
    await tauri.event.listen('orla-download-error', ({ payload }) => downloads.reportError(payload));
    await tauri.event.listen('orla-find', ({ payload }) => find.receive(payload));
    try {
      const previous = await invoke('download_history');
      for (const item of previous || []) downloads.restore(item);
    } catch (error) {
      downloads.reportError(error);
    }
    await tauri.event.listen('orla-devtools', ({ payload }) => devtools.handle(payload));
    await tauri.event.listen('orla-tab-focus', ({ payload }) => schedule(() => setSplitFocus(payload)));
    await tauri.event.listen('orla-shortcut', ({ payload }) => schedule(() => {
      if (typeof payload === 'string') runShortcut(payload);
      else {
        setSplitFocus(payload.id);
        runShortcut(payload.action);
      }
    }));
    await syncView();
  });
  const stageObserver = new ResizeObserver(scheduleLayout);
  for (const pane of [stage, byId('split-left'), byId('split-right')]) stageObserver.observe(pane);
  window.addEventListener('resize', scheduleLayout);
}
