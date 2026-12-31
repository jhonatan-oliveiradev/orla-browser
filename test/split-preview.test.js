import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function previewRequest({ split, active, id = 1 }) {
  const code = read('ui/browser.js').match(/function queueTabPreview\(button\) \{[\s\S]*?\n\}/)[0];
  const requests = [];
  let rendered = 0;
  const button = { dataset: { tabId: String(id) } };
  runInNewContext(code + '\nqueueTabPreview(button);', {
    button, tabs: new Map([[id, { url: 'https://example.test', loaded: true, ready: true }]]),
    previewTarget: null, previewTimer: null, sidebarSettings: { collapsed: false },
    closeTabPreview() {}, renderTabPreview() { rendered++; }, tauri: {},
    setTimeout(callback) { callback(); },
    stage: { getBoundingClientRect: () => ({ width: 900, height: 740 }) },
    presentedSplit: () => split ? { left: 1, right: 2 } : null,
    activeWorkspace: { activeId: active }, window: { devicePixelRatio: 1.5 },
    invoke(command, args) { requests.push({ command, id: args.id, width: args.width, height: args.height }); return Promise.resolve(); },
  });
  assert.equal(rendered, 1, 'metadata preview remains available');
  return requests;
}

test('a split pane or background tab never triggers a thumbnail capture', () => {
  assert.deepEqual(previewRequest({ split: true, active: 1 }), []);
  assert.deepEqual(previewRequest({ split: true, active: 2, id: 2 }), []);
  assert.deepEqual(previewRequest({ split: false, active: 2 }), []);
  assert.deepEqual(previewRequest({ split: false, active: 1 }), [{ command: 'tab_preview', id: 1, width: 1350, height: 1110 }]);
});

test('desktop thumbnails no longer crop or scale the native viewport', () => {
  const native = read('src-tauri/src/site_events.rs');
  const fn = native.match(/pub async fn tab_preview\([\s\S]*?\n\}/)[0];
  assert.doesNotMatch(fn, /"clip"|"scale"|Emulation\./);
  assert.match(fn, /"captureBeyondViewport": false/);
});
