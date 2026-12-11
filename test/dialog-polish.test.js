import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../ui/index.html', import.meta.url), 'utf8');
const dialog = (id) => html.match(new RegExp('<dialog id="' + id + '"[\\s\\S]*?</dialog>'))[0];

test('tab actions offer exactly one split action, named groups and an inline move notice', () => {
  const tabs = dialog('tab-dialog');
  assert.equal([...tabs.matchAll(/id="tab-menu-split"/g)].length, 1);
  assert.match(tabs, /role="group" aria-labelledby="tab-menu-organize"/);
  assert.match(tabs, /id="tab-menu-move-note" role="status"/);
  assert.match(tabs, /id="tab-menu-close" class="danger"/);
});

test('appearance and setup expose scope, preserve native inputs and provide direct exits', () => {
  const appearance = dialog('appearance-dialog');
  const setup = dialog('quick-setup-dialog');
  assert.match(appearance, /aria-describedby="appearance-description"/);
  assert.match(appearance, /<fieldset[^>]*>[\s\S]*?<legend>Interface<\/legend>/);
  assert.match(appearance, /data-dismiss>Concluir<\/button>/);
  assert.match(setup, /<legend>Busca e aparência<\/legend>[\s\S]*?name="searchEngine" required autofocus/);
  assert.match(setup, /<legend>Barra lateral<\/legend>[\s\S]*?aria-describedby="quick-setup-width-hint"/);
  assert.match(setup, /id="quick-setup-status" role="alert"/);
});
