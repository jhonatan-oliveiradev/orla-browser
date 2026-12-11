import { normalizeBookmarkFolder, websiteAddress, workspaceName } from './session.js';

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_BOOKMARKS = 5000;
const MAX_PROFILE_NODES = 20000;
const PROFILE_ROOTS = [
  ['bookmark_bar', 'Barra de favoritos'],
  ['other', 'Outros favoritos'],
  ['synced', 'Favoritos sincronizados'],
];

const key = (path) => JSON.stringify(path);
const startsWith = (path, prefix) => prefix.every((part, index) => path[index] === part);

function treeOf(favorites, locations, folders) {
  const root = { path: [], folders: new Map(), links: [] };
  function folder(path) {
    let node = root;
    for (const name of path) {
      if (!node.folders.has(name)) node.folders.set(name, { path: [...node.path, name], folders: new Map(), links: [] });
      node = node.folders.get(name);
    }
    return node;
  }
  for (const path of folders) folder(path);
  for (const [url, title] of favorites) folder(locations.get(url) || []).links.push({ url, title });
  return root;
}

function bookmarkTitle(value, url) {
  const title = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 100) : '';
  return title || new URL(url).hostname;
}

// Netscape Bookmark File exports pair an H3 with the next DL. Browsers can
// normalize optional DT end tags differently, so use document order + DL exit.
export function extractBookmarks(root) {
  const entries = [];
  const folderPath = [];
  let ignored = 0;
  let pendingFolder = '';
  const stack = [{ iterator: root.children[Symbol.iterator](), exitsList: false, pushedFolder: false }];
  while (stack.length) {
    const frame = stack.at(-1);
    const { value: element, done } = frame.iterator.next();
    if (done) {
      if (frame.pushedFolder) folderPath.pop();
      if (frame.exitsList) pendingFolder = '';
      stack.pop();
      continue;
    }
    const tag = element.tagName;
    if (tag === 'H3') {
      pendingFolder = normalizeBookmarkFolder([element.textContent])[0] || 'Pasta sem nome';
      continue;
    }
    if (tag === 'A') {
      pendingFolder = '';
      if (entries.length + ignored >= MAX_BOOKMARKS) throw new Error('O arquivo contém mais de 5.000 favoritos. Divida-o em arquivos menores.');
      const url = websiteAddress(element.getAttribute('href')?.trim());
      if (!url) {
        ignored++;
        continue;
      }
      entries.push({ url, title: bookmarkTitle(element.textContent, url), folder: folderPath.slice(0, 24) });
      continue;
    }
    const exitsList = tag === 'DL';
    const pushedFolder = exitsList && Boolean(pendingFolder);
    if (exitsList) {
      if (pushedFolder) folderPath.push(pendingFolder);
      pendingFolder = '';
    }
    stack.push({ iterator: element.children[Symbol.iterator](), exitsList, pushedFolder });
  }
  return { entries, ignored };
}

export function readProfileBookmarks(text) {
  const invalid = () => new Error('O arquivo não tem o formato Bookmarks do Vivaldi. Confira o perfil ou selecione uma cópia válida.');
  let profile;
  try {
    profile = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw invalid();
  }
  const roots = profile?.roots;
  if (profile?.version !== 1 || !roots || typeof roots !== 'object' || Array.isArray(roots)) throw invalid();

  const entries = [];
  let ignored = 0;
  let visited = 0;
  let recognized = false;
  // Only traverse known, visible roots. Vivaldi's trash and metadata are not imported.
  for (const [key, defaultName] of PROFILE_ROOTS) {
    if (!Object.hasOwn(roots, key)) continue;
    const root = roots[key];
    if (root?.type !== 'folder' || !Array.isArray(root.children)) throw invalid();
    recognized = true;
    const label = normalizeBookmarkFolder([root.name])[0] || defaultName;
    const frames = [{ iter: root.children[Symbol.iterator](), path: [label] }];
    while (frames.length) {
      const frame = frames.at(-1);
      const { value: child, done } = frame.iter.next();
      if (done) {
        frames.pop();
        continue;
      }
      if (++visited > MAX_PROFILE_NODES) throw new Error('A estrutura do arquivo Bookmarks ultrapassa o limite de importação.');
      if (child?.type === 'folder' && Array.isArray(child.children)) {
        const path = frame.path.length < 24
          ? [...frame.path, normalizeBookmarkFolder([child.name])[0] || 'Pasta sem nome'] : frame.path;
        frames.push({ iter: child.children[Symbol.iterator](), path });
      } else {
        if (entries.length + ignored >= MAX_BOOKMARKS) throw new Error('O arquivo contém mais de 5.000 favoritos. Use um HTML exportado em partes.');
        const url = child?.type === 'url' ? websiteAddress(typeof child.url === 'string' ? child.url.trim() : '') : '';
        if (url) entries.push({ url, title: bookmarkTitle(child.name, url), folder: frame.path });
        else ignored++;
      }
    }
  }
  if (!recognized) throw invalid();
  return { entries, ignored };
}

export function planBookmarkImport({ entries, ignored }, favorites) {
  const seen = new Set(favorites.keys());
  const folders = new Set();
  const additions = [];
  let duplicates = 0;
  for (const entry of entries) {
    if (seen.has(entry.url)) {
      duplicates++;
      continue;
    }
    seen.add(entry.url);
    additions.push(entry);
    for (let i = 1; i <= entry.folder.length; i++) {
      folders.add(JSON.stringify(entry.folder.slice(0, i)));
    }
  }
  return { additions, ignored, duplicates, folderCount: folders.size };
}

export async function readBookmarkFile(file, { profile = false } = {}) {
  if (file.size > MAX_FILE_BYTES) throw new Error('O arquivo de favoritos precisa ter até 8 MB.');
  if (profile) {
    if (!/^bookmarks(?:\.bak|\.json)?$/i.test(file.name)) {
      throw new Error('Selecione só o arquivo Bookmarks do perfil do Vivaldi, não a pasta nem outros arquivos.');
    }
    return readProfileBookmarks(await file.text());
  }
  // Never mount imported markup or load its resources.
  const template = document.createElement('template');
  template.innerHTML = await file.text();
  return extractBookmarks(template.content);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export function exportBookmarks(favorites, locations, folders) {
  function contents(node) {
    const links = node.links.map(({ url, title }) => '<DT><A HREF="' + escapeHtml(url) + '">' + escapeHtml(title) + '</A>');
    const groups = [...node.folders].map(([name, child]) => '<DT><H3>' + escapeHtml(name) + '</H3>\n<DL><p>\n' + contents(child) + '\n</DL><p>');
    return [...links, ...groups].join('\n');
  }
  return '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n'
    + '<TITLE>Favoritos do Orla</TITLE>\n<H1>Favoritos do Orla</H1>\n<DL><p>\n'
    + contents(treeOf(favorites, locations, folders)) + '\n</DL><p>\n';
}

export function initBookmarks(favorites, locations, folders, onChange, open, navigate) {
  const byId = (id) => document.getElementById(id);
  const dialog = byId('bookmarks-dialog');
  const list = byId('bookmarks-tree');
  const form = byId('bookmark-editor');
  const name = byId('bookmark-name');
  const parent = byId('bookmark-parent');
  const status = byId('bookmark-editor-status');
  let editing;

  function edit(item = {}) {
    editing = item;
    const options = [new Option('Raiz dos favoritos', '[]')];
    function append(node) {
      for (const child of node.folders.values()) {
        if (item.folder && startsWith(child.path, item.folder)) continue;
        options.push(new Option(child.path.join(' / '), key(child.path)));
        append(child);
      }
    }
    append(treeOf(favorites, locations, folders));
    parent.replaceChildren(...options);
    parent.value = key(item.folder?.slice(0, -1) || item.path || []);
    name.value = item.title || item.folder?.at(-1) || '';
    form.hidden = false;
    status.textContent = '';
    name.focus();
  }

  function render() {
    list.replaceChildren();
    function row(label, depth, openItem, editItem) {
      const li = document.createElement('li');
      li.style.setProperty('--folder-depth', depth);
      const display = document.createElement(openItem ? 'button' : 'strong');
      display.textContent = label;
      if (openItem) display.addEventListener('click', openItem);
      const button = document.createElement('button');
      button.textContent = 'Editar';
      button.setAttribute('aria-label', 'Editar ' + label);
      button.addEventListener('click', editItem);
      li.append(display, button);
      list.append(li);
    }
    function append(node) {
      for (const child of node.folders.values()) {
        row(child.path.at(-1), node.path.length, null, () => edit({ folder: child.path }));
        append(child);
      }
      for (const { url, title } of node.links) {
        row(title, node.path.length, () => { dialog.close(); navigate(url); }, () => edit({ url, title, path: node.path }));
      }
    }
    append(treeOf(favorites, locations, folders));
  }

  byId('bookmarks-manage').addEventListener('click', () => {
    render();
    status.textContent = '';
    form.hidden = true;
    open(dialog);
  });
  byId('bookmarks-new-folder').addEventListener('click', () => edit());
  byId('bookmark-edit-cancel').addEventListener('click', () => {
    form.hidden = true;
    byId('bookmarks-new-folder').focus();
  });
  byId('bookmarks-export').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([exportBookmarks(favorites, locations, folders)], { type: 'text/html;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'favoritos-orla.html';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const title = editing.url ? name.value.trim().slice(0, 100) : workspaceName(name.value);
    if (!title) return;
    const destination = JSON.parse(parent.value || '[]');
    const next = [...destination, title];
    if (editing.folder && startsWith(destination, editing.folder)) return;
    if (!editing.url && next.length > 24) {
      status.textContent = 'Escolha uma pasta com menos níveis.';
      return;
    }
    const previous = editing.folder;
    const remap = (path) => startsWith(path, previous) ? [...next, ...path.slice(previous.length)] : path;
    if (previous && [...folders, ...locations.values()].some((path) => remap(path).length > 24)) {
      status.textContent = 'Escolha um destino com menos níveis para manter as subpastas.';
      return;
    }
    if (editing.url) {
      favorites.set(editing.url, title);
      if (destination.length) locations.set(editing.url, destination);
      else locations.delete(editing.url);
    } else if (previous) {
      for (const [url, path] of locations) locations.set(url, remap(path));
      const moved = folders.map(remap);
      folders.splice(0, folders.length, ...new Map(moved.map((path) => [key(path), path])).values());
    } else if (!folders.some((path) => key(path) === key(next))) {
      if (folders.length >= 300) { status.textContent = 'Limite de 300 pastas criadas.'; return; }
      folders.push(next);
    }
    form.hidden = true;
    status.textContent = onChange() ? 'Alterações salvas.' : 'Não foi possível salvar as alterações.';
    render();
    byId('bookmarks-new-folder').focus();
  });
}
