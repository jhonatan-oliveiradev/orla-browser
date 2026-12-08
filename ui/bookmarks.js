import { normalizeBookmarkFolder, websiteAddress } from './session.js';

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_BOOKMARKS = 5000;
const MAX_PROFILE_NODES = 20000;
const PROFILE_ROOTS = [
  ['bookmark_bar', 'Barra de favoritos'],
  ['other', 'Outros favoritos'],
  ['synced', 'Favoritos sincronizados'],
];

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
