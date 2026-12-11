import test from 'node:test';
import assert from 'node:assert/strict';
import { bindFullDevTools } from '../ui/devtools.js';

function setup() {
  const button = { disabled: true, addEventListener(type, handler) { assert.equal(type, 'click'); this.click = handler; } };
  let target;
  const calls = [];
  const statuses = [];
  const update = bindFullDevTools(button, () => target, async (id, action) => {
    return new Promise((resolve, reject) => calls.push({ id, action, resolve, reject }));
  }, (status) => statuses.push(status));
  return { button, calls, statuses, tab: (id, url = 'https://example.com/') => { target = id === null ? null : { id, url }; update(); } };
}

test('opens full DevTools only by explicit click for the selected ordinary page', async () => {
  const { button, calls, tab } = setup();
  assert.equal(button.disabled, true);
  await button.click();
  assert.equal(calls.length, 0);
  tab(7);
  assert.equal(button.disabled, false);
  assert.equal(calls.length, 0);
  const first = button.click();
  assert.equal(button.disabled, true);
  await button.click();
  assert.deepEqual(calls.map(({ id, action }) => [id, action]), [[7, 'open-full']]);
  calls[0].resolve();
  await first;
  assert.equal(button.disabled, false);
});

test('does not display a stale failure after navigating and disables the tool on a blank tab', async () => {
  const { button, calls, statuses, tab } = setup();
  tab(7);
  const first = button.click();
  tab(7, 'https://example.org/');
  calls[0].reject('A página foi fechada');
  await first;
  assert.ok(!statuses.includes('A página foi fechada'));
  tab(null);
  assert.equal(button.disabled, true);
});
