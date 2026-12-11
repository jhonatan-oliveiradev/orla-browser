import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { createLoginFixture } from '../scripts/login-fixture.mjs';

test('loopback login requires both test steps and invalidates the session on logout', async (t) => {
  const login = createLoginFixture();
  const server = createServer((req, res) => void login(req, res));
  await once(server.listen(0, '127.0.0.1'), 'listening');
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  function request(path = '', { cookie, body } = {}) {
    return fetch(base + '/orla-test-login' + path, {
      redirect: 'manual',
      headers: cookie ? { cookie } : {},
      ...(body ? { method: 'POST', body: new URLSearchParams(body) } : {}),
    });
  }
  const cookie = (response) => response.headers.get('set-cookie')?.split(';', 1)[0];
  assert.equal((await request('/session')).status, 401);
  assert.equal((await request('/code', { body: { code: '162534' } })).status, 401);
  assert.equal((await request('/password', { body: { password: 'wrong' } })).status, 401);
  const password = await request('/password', { body: { password: 'orla-fixture-only' } });
  assert.equal(password.status, 303);
  assert.match(password.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  assert.equal((await request('/session', { cookie: cookie(password) })).status, 401);
  assert.equal((await request('/code', { cookie: cookie(password), body: { code: 'wrong' } })).status, 401);
  const code = await request('/code', { cookie: cookie(password), body: { code: '162534' } });
  assert.equal(code.status, 303);
  assert.match(code.headers.getSetCookie()[0], /HttpOnly; SameSite=Strict; Max-Age=300/);
  const session = code.headers.getSetCookie()[0].split(';', 1)[0];
  const accepted = await request('/session', { cookie: session });
  assert.equal(accepted.status, 200);
  assert.match(await accepted.text(), /Sessão de teste ativa/);
  assert.doesNotMatch(await (await request()).text(), /id="logout-proof"/);
  assert.equal((await request('/logout', { body: {} })).status, 401);
  assert.doesNotMatch(await (await request()).text(), /id="logout-proof"/);
  assert.equal((await request('/logout', { cookie: session, body: {} })).status, 303);
  assert.equal((await request('/session', { cookie: session })).status, 401);
  const variants = [
    [await request('/private-proof'), 'private-proof'],
    [await request(), 'logout-proof'],
  ];
  for (const [response, id] of variants) {
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const html = await response.text();
    assert.match(html, new RegExp(`id="${id}"`));
    assert.doesNotMatch(html, /Prova HTTP 401/);
    const script = html.match(/<script>([\s\S]+?)<\/script>/)?.[1];
    assert.ok(script, 'proof page must probe through its WebView');
    for (const status of [200, 401, undefined]) {
      const result = { textContent: '' };
      await runInNewContext(script, {
        document: { getElementById: (value) => { assert.equal(value, id); return result; } },
        fetch: async (url, options) => {
          assert.equal(url, '/orla-test-login/session');
          assert.equal(options.credentials, 'same-origin');
          assert.equal(options.cache, 'no-store');
          if (status === undefined) throw Error('network');
          return { status };
        },
      });
      assert.equal(result.textContent, status ? `Prova HTTP ${status}` : 'Prova sem resposta HTTP');
    }
  }
});

test('popup smoke has distinct manual and unsolicited endpoints', async (t) => {
  const login = createLoginFixture();
  const server = createServer((req, res) => void login(req, res));
  await once(server.listen(0, '127.0.0.1'), 'listening');
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port + '/orla-test-login';
  const check = async (route) => (await fetch(base + route)).text();
  assert.equal(await check('/popup-status'), 'blocked');
  assert.match(await check('/popup'), /id="popup-test-open"/);
  assert.match(await check('/popup-child'), /window\.opener\.postMessage\('orla-popup-roundtrip', location\.origin\)/);
  assert.equal(await check('/popup-status'), 'blocked');
  await check('/popup-automatic');
  assert.equal(await check('/popup-status'), 'allowed');
});
