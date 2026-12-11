import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../ui/index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../ui/orla.css', import.meta.url), 'utf8');

test('compact toolbar keeps address and new-tab in the visual and keyboard sequence', () => {
  assert.match(html, /id="address-form"[\s\S]+id="new-tab"[\s\S]+id="tools-toggle"[\s\S]+class="window-actions"[\s\S]+id="compact-tools"/);
  assert.doesNotMatch(css, /(?:^|[{;])\s*\.toolbar \.address\s*\{[^}]*\border\s*:/);
});

test('Orla errors have an immediately available live region separate from the visual notice', () => {
  assert.match(html, /<p id="status-announcement" class="visually-hidden" role="status" aria-atomic="true"><\/p>/);
  assert.match(html, /id="status-dismiss"[^>]*>Dispensar/);
  assert.doesNotMatch(html, /id="status-announcement"[^>]*\shidden\b/);
});

test('first-use tools are optional and retain existing bookmark confirmation', () => {
  assert.match(html, /<details class="start-guide" id="start-guide">/);
  assert.match(html, /id="start-import"[^>]+aria-controls="bookmark-import-dialog"/);
  assert.match(html, /id="bookmarks-confirm"/);
  assert.match(html, /id="bookmarks-undo"/);
});
