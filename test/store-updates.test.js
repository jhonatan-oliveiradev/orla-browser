import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
test('the About dialog links to the Store only after a user action', () => {
  const html = read('ui/index.html');
  const shell = read('ui/browser.js');
  assert.match(html, /aria-controls="about-dialog">Sobre o Orla/);
  assert.match(html, /id="about-check-updates"[^>]+>Verificar atualizações/);
  assert.match(html, /id="about-update-status" role="status"/);
  assert.equal(shell.match(/invoke\('open_store_updates'\)/g)?.length, 1);
  assert.match(shell, /storeUpdateButton\.addEventListener\('click', async \(\) => \{[\s\S]+await invoke\('open_store_updates'\)/);
});

test('the native Store command accepts no URL and checks the shell caller', () => {
  const native = read('src-tauri/src/main.rs');
  assert.match(native, /fn open_store_updates\(caller: Webview\) -> CommandResult \{\s+ui_only\(&caller\)\?/);
  assert.match(native, /w!\("ms-windows-store:\/\/pdp\/\?ProductId=9MWV0F2R0869"\)/);
  assert.match(native, /if result\.0 as isize > 32/);
  assert.match(native, /generate_handler!\[\s+open_store_updates,/);
});
