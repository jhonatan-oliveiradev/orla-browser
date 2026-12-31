import test from 'node:test';
import assert from 'node:assert/strict';
import * as prefs from '../ui/quick-setup.js';
import * as address from '../ui/address.js';
import { readSession } from '../ui/session.js';

test('explicit quick setup changes only theme, density, sidebar and default search', () => {
  const original = {
    searchEngine: 'orla',
    searchProvider: 'https://search.example.org/',
    appearance: { theme: 'lima', accent: '#334455', motion: false, surface: 'solid' },
    sidebar: { width: 240, collapsed: false },
  };
  assert.deepEqual(prefs.readQuickSetup(original, {
    searchEngine: 'google', theme: 'grafite', density: 'compact', width: '288', sidebarMode: 'collapsed',
  }), {
    searchEngine: 'google',
    appearance: { theme: 'grafite', accent: '#334455', motion: false, surface: 'solid', density: 'compact' },
    sidebar: { width: 288, collapsed: true },
  });
  assert.equal(original.searchProvider, 'https://search.example.org/');
  assert.equal(original.appearance.theme, 'lima');
});

test('unknown choices preserve current values and width receives the shared clamp', () => {
  const original = { searchEngine: 'bing', appearance: { theme: 'areia', density: 'compact', motion: true }, sidebar: { width: 240, collapsed: false } };
  assert.deepEqual(prefs.readQuickSetup(original, {
    searchEngine: 'https://example.invalid', theme: 'unknown', width: '1000', sidebarMode: 'unknown',
  }), { ...original, sidebar: { width: 360, collapsed: false } });
  assert.equal(prefs.readQuickSetup(original, { width: '' }).sidebar.width, 240);
});

test('search destinations use fixed HTTPS origins and encode the entire submitted query', () => {
  const query = 'orla native & fonte #1';
  for (const [engine, origin] of [
    ['google', 'https://www.google.com'], ['bing', 'https://www.bing.com'], ['duckduckgo', 'https://duckduckgo.com'],
  ]) {
    const url = new URL(address.externalSearch(engine, query));
    assert.equal(url.origin, origin);
    assert.equal(url.searchParams.get('q'), query);
  }
  assert.equal(address.externalSearch('orla', query), '');
  assert.equal(address.externalSearch('https://example.com', query), '');
});

test('saved preferences restore from snapshot and older sessions retain Orla defaults', () => {
  const profile = readSession(JSON.stringify({ searchEngine: 'duckduckgo', appearance: { theme: 'oceano' }, sidebar: { width: 280, collapsed: true } }));
  assert.equal(profile.searchEngine, 'duckduckgo');
  assert.equal(profile.appearance.theme, 'oceano');
  assert.deepEqual(profile.sidebar, { width: 280, collapsed: true });
  assert.equal(readSession('{}').searchEngine, 'orla');
  assert.equal(readSession('{"searchEngine":"unknown"}').searchEngine, 'orla');
});
