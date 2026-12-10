import test from 'node:test';
import assert from 'node:assert/strict';
import { extractBookmarks, planBookmarkImport } from '../ui/bookmarks.js';
import { readSession } from '../ui/session.js';

const node = (tagName, props = {}, children = []) => ({ tagName, children, textContent: props.text ?? '', getAttribute: (name) => props[name] ?? null });
const link = (href, text) => node('A', { href, text });
const folder = (text) => node('H3', { text });
const list = (...children) => node('DL', {}, children);
const term = (...children) => node('DT', {}, children);

test('preserves nested folders, exits a folder at its DL boundary, and filters invalid links', () => {
  const root = node(undefined, {}, [list(
    term(folder('Barra & favorita'), list(term(folder('Projetos'), list(
      term(link('https://example.org/work', '  Projeto\n ativo  ')), term(link('javascript:alert(0)', 'Ignorar')),
    )))),
    term(link('https://example.org/root', 'Raiz')),
  )]);
  assert.deepEqual(extractBookmarks(root), {
    entries: [
      { url: 'https://example.org/work', title: 'Projeto ativo', folder: ['Barra & favorita', 'Projetos'] },
      { url: 'https://example.org/root', title: 'Raiz', folder: [] },
    ],
    ignored: 1,
  });
});

test('pairs folder headings with sibling lists and keeps the first occurrence of URLs without moving existing favorites', () => {
  const root = node(undefined, {}, [list(
    term(folder('A')),
    list(term(link('https://example.org/', 'Existente')), term(link('https://example.net/', 'Primeiro'))),
    term(link('https://example.net/', 'Duplicado')),
  )]);
  const existing = new Map([['https://example.org/', 'Meu título']]);
  assert.deepEqual(planBookmarkImport(extractBookmarks(root), existing), {
    additions: [{ url: 'https://example.net/', title: 'Primeiro', folder: ['A'] }],
    duplicates: 2,
    ignored: 0,
    folderCount: 1,
  });
  assert.equal(existing.get('https://example.org/'), 'Meu título');
  assert.equal(existing.size, 1);
});

test('restores folder paths from a saved snapshot without changing legacy favorites', () => {
  const s = readSession(JSON.stringify({ favorites: [
    { url: 'https://example.org/', title: 'Legado' },
    { url: 'https://example.net/', title: 'Novo', folder: ['Trabalho', '  VEDA  '] },
  ] }));
  assert.equal(s.favorites.get('https://example.org/'), 'Legado');
  assert.equal(s.favorites.get('https://example.net/'), 'Novo');
  assert.equal(s.favoriteFolders.has('https://example.org/'), false);
  assert.deepEqual(s.favoriteFolders.get('https://example.net/'), ['Trabalho', 'VEDA']);
});
