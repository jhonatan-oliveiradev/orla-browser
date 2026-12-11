import { randomUUID } from 'node:crypto';

// QA-only routes served by the loopback smoke fixture, never by the app.
const prefix = '/orla-test-login';
const settings = 'Path=' + prefix + '; HttpOnly; SameSite=Strict';

export function createLoginFixture() {
  let challenge;
  let session;
  let loggedOut = false;
  let automaticOpened = false;
  const cookies = (req) => new Map((req.headers.cookie || '').split('; ').map((pair) => pair.split('=')));
  function page(res, status, title, content = '') {
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>' + title + '</title><h1>' + title + '</h1>' + content);
  }
  function redirect(res, target, cookie) {
    res.writeHead(303, { Location: prefix + target, 'Set-Cookie': cookie, 'Cache-Control': 'no-store' });
    res.end();
  }
  function sessionProof(id) {
    // A top-level 401 may open Orla's offline panel instead of displaying HTML.
    // Report the actual protected HTTP status while keeping the same WebView alive.
    return `<h2 id="${id}">Verificando sess&atilde;o de teste</h2><script>
fetch('${prefix}/session', { credentials: 'same-origin', cache: 'no-store' })
  .then(response => { document.getElementById('${id}').textContent = 'Prova HTTP ' + response.status; })
  .catch(() => { document.getElementById('${id}').textContent = 'Prova sem resposta HTTP'; });
</script>`;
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

    if (route === '/popup' && req.method === 'GET') {
      return page(res, 200, 'Pop-up de teste', `<button id="popup-test-open">Continuar em nova janela</button>
<script>
window.addEventListener('message', (event) => {
  if (event.origin === location.origin && event.data === 'orla-popup-roundtrip') {
    document.documentElement.dataset.popupRoundTripComplete = 'yes';
  }
});
document.getElementById('popup-test-open').onclick = () => {
  const popup = window.open('about:blank', 'orla-popup', 'popup,width=640,height=700');
  if (popup) popup.location.href = new URL('./popup-child', location.href).href;
};
setTimeout(() => {
  window.open('./popup-automatic', '_blank');
  setTimeout(async () => {
    document.documentElement.dataset.automaticPopupComplete =
      await (await fetch('./popup-status')).text();
  }, 700);
}, 0);
</script>`);
    }
    if (route === '/popup-automatic' && req.method === 'GET') {
      automaticOpened = true;
      return page(res, 200, 'Pop-up automático indevido');
    }
    if (route === '/popup-status' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
      return res.end(automaticOpened ? 'allowed' : 'blocked');
    }
    if (route === '/popup-child' && req.method === 'GET') {
      return page(res, 200, 'Confirmação em nova janela', `<script>
if (window.opener) {
  window.opener.postMessage('orla-popup-roundtrip', location.origin);
  window.close();
}
</script>`);
    }
    if (route === '' && req.method === 'GET') {
      return page(res, 200, 'Entrada de teste', '<form method="post" action="' + prefix + '/password"><label>Senha de teste <input name="password" type="password" required></label><button>Continuar</button></form>' + (loggedOut ? sessionProof('logout-proof') : ''));
    }
    if (route === '/private-proof' && req.method === 'GET') {
      return page(res, 200, 'Isolamento de teste', sessionProof('private-proof'));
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
        loggedOut = false;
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
        loggedOut = true;
        return redirect(res, '', 'orla_session=; ' + settings + '; Max-Age=0');
      }
    }
    return page(res, 401, 'Sessão de teste indisponível');
  };
}
