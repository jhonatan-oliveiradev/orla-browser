import test from 'node:test';
import assert from 'node:assert/strict';
import { readBookmarkFile, readProfileBookmarks, planBookmarkImport } from '../ui/bookmarks.js';

const folder = (name, ...children) => ({ type: 'folder', name, children });
const link = (name, url) => ({ type: 'url', name, url });
const profile = (roots) => JSON.stringify({ version: 1, roots });

test('reads live roots in order and preserves Vivaldi folders without recovering trash', () => {
  const r = readProfileBookmarks(profile({
    bookmark_bar: folder('  Barra  ', folder(' Trabalho ', link('   Enex Studio ', 'https://enex.studio'))),
    other: folder('', link('', 'https://example.org')),
    synced: folder('Celular', link('Celular', 'https://example.net')),
    trash: folder('Lixeira', link('Apagado', 'https://trash.example')),
  }));
  assert.deepEqual(r, {
    entries: [
      { url: 'https://enex.studio/', title: 'Enex Studio', folder: ['Barra', 'Trabalho'] },
      { url: 'https://example.org/', title: 'example.org', folder: ['Outros favoritos'] },
      { url: 'https://example.net/', title: 'Celular', folder: ['Celular'] },
    ],
    ignored: 0,
  });
});

test('ignores non-web and credential-bearing URLs; preview still deduplicates without mutating current favorites', () => {
  const current = new Map([['https://example.org/', 'Original']]);
  const parsed = readProfileBookmarks(profile({
    bookmark_bar: folder('Barra',
      link('Duplicado', 'https://example.org'), link('Script', 'javascript:alert(1)'),
      link('Arquivo', 'file:///example'), link('Privado', 'https://user:pass@example.com'),
      link('Novo', 'https://example.net'), link('Duplo', 'https://example.net/')),
  }));
  assert.deepEqual(planBookmarkImport(parsed, current), {
    additions: [{ url: 'https://example.net/', title: 'Novo', folder: ['Barra'] }],
    ignored: 3, duplicates: 2, folderCount: 1,
  });
  assert.deepEqual([...current], [['https://example.org/', 'Original']]);
});

test('rejects malformed, unrelated or unsupported structures, but accepts a valid empty backup', () => {
  for (const value of ['<html>', '{', 'null', '{}', profile({ trash: folder('Lixeira') }),
    profile({ bookmark_bar: link('bad', 'https://example.org') }),
    JSON.stringify({ version: 2, roots: { bookmark_bar: folder('Barra') } })]) {
    assert.throws(() => readProfileBookmarks(value), /Bookmarks/);
  }
  assert.deepEqual(readProfileBookmarks('\uFEFF'+profile({ bookmark_bar: folder('Barra') })), { entries: [], ignored: 0 });
});

test('enforces the bookmark limit and bounds nesting without recursing', () => {
  assert.throws(() => readProfileBookmarks(profile({
    bookmark_bar: folder('Barra', ...Array.from({ length: 5001 }, () => link('Link', 'https://example.org'))),
  })), /5.000/);
  let node = link('No fundo', 'https://example.org');
  for (let i = 0; i < 200; i++) node = folder('Pasta '+i, node);
  assert.equal(readProfileBookmarks(profile({ bookmark_bar: node })).entries[0].folder.length, 24);
});

test('only reads the selected Bookmarks file and rejects unrelated or oversized data before reading', async () => {
  const unreadable = { text: () => assert.fail('file should not have been read') };
  await assert.rejects(readBookmarkFile({ ...unreadable, name: 'Login Data', size: 16 }, { profile: true }), /Selecione só/);
  await assert.rejects(readBookmarkFile({ ...unreadable, name: 'Bookmarks', size: 9 * 1024 * 1024 }, { profile: true }), /8 MB/);
  const valid = profile({ bookmark_bar: folder('Barra', link('Orla', 'https://example.org')) });
  const parsed = await readBookmarkFile(new File([valid], 'Bookmarks'), { profile: true });
  assert.deepEqual(parsed.entries, [{ url: 'https://example.org/', title: 'Orla', folder: ['Barra'] }]);
});
