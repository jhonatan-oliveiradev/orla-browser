import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const markup = readFileSync(new URL('../ui/index.html', import.meta.url), 'utf8');

test('all browser-shell selects use the shared styling without replacing their native controls', () => {
  const selects = [...markup.matchAll(/<select\b[^>]*>/g)].map(([tag]) => tag);
  assert.ok(selects.length >= 14);
  assert.ok(selects.every((tag) => /class="[^"]*\borla-select\b/.test(tag)));
  assert.match(markup, /<label>Tema<select[^>]+name="theme" required>/);
  assert.match(markup, /<select[^>]+id="devtools-position"[^>]+aria-label="Posição da DevTools">/);
  assert.match(markup, /<link rel="stylesheet" href="orla-select\.css">/);
});
