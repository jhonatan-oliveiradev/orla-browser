import { normalizeBookmarkFolder, websiteAddress } from './session.js';

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_BOOKMARKS = 5000;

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
      const title = element.textContent.trim().replace(/\s+/g, ' ').slice(0, 100);
      entries.push({ url, title: title || new URL(url).hostname, folder: folderPath.slice(0, 24) });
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

export async function readBookmarkFile(file) {
  if (file.size > MAX_FILE_BYTES) throw new Error('O arquivo de favoritos precisa ter até 8 MB.');
  // Never mount imported markup or load its resources.
  const template = document.createElement('template');
  template.innerHTML = await file.text();
  return extractBookmarks(template.content);
}
