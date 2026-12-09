import { randomUUID } from 'node:crypto';

// QA-only routes served by the loopback smoke fixture, never by the app.
const prefix = '/orla-test-login';
const settings = 'Path=' + prefix + '; HttpOnly; SameSite=Strict';

export function createLoginFixture() {
  let challenge;
  let session;
  const cookies = (req) => new Map((req.headers.cookie || '').split('; ').map((pair) => pair.split('=')));
  function page(res, status, title, content = '') {
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>' + title + '</title><h1>' + title + '</h1>' + content);
  }
  function redirect(res, target, cookie) {
    res.writeHead(303, { Location: prefix + target, 'Set-Cookie': cookie, 'Cache-Control': 'no-store' });
    res.end();
  }
  return async function login(req, res) {
    const route = req.url.slice(prefix.length);
    const stored = cookies(req);
    let form;
    if (req.method === 'POST') {
      let data = '';
      for await (const chunk of req) {
        data += chunk;
        if (data.length > 2048) return page(res, 413, 'Formulário inválido');
      }
      form = new URLSearchParams(data);
    }

    if (route === '' && req.method === 'GET') {
      return page(res, 200, 'Entrada de teste', '<form method="post" action="' + prefix + '/password"><label>Senha de teste <input name="password" type="password" required></label><button>Continuar</button></form>');
    }
    if (route === '/password' && form) {
      if (form.get('password') !== 'orla-fixture-only') return page(res, 401, 'Senha de teste inválida');
      challenge = randomUUID();
      return redirect(res, '/code', 'orla_challenge=' + challenge + '; ' + settings);
    }
    if (route === '/code' && challenge && stored.get('orla_challenge') === challenge) {
      if (req.method === 'GET') {
        return page(res, 200, 'Segunda etapa de teste', '<form method="post"><label>Código de teste <input name="code" inputmode="numeric" required></label><button>Entrar</button></form>');
      }
      if (form?.get('code') === '162534') {
        challenge = undefined;
        session = randomUUID();
        return redirect(res, '/session', [
          'orla_session=' + session + '; ' + settings + '; Max-Age=300',
          'orla_challenge=; ' + settings + '; Max-Age=0',
        ]);
      }
    }
    if (session && stored.get('orla_session') === session) {
      if (route === '/session' && req.method === 'GET') {
        return page(res, 200, 'Sessão de teste ativa', '<form method="post" action="' + prefix + '/logout"><button>Sair</button></form>');
      }
      if (route === '/logout' && form) {
        session = undefined;
        return redirect(res, '', 'orla_session=; ' + settings + '; Max-Age=0');
      }
    }
    return page(res, 401, 'Sessão de teste indisponível');
  };
}
