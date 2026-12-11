import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createLoginFixture } from './login-fixture.mjs';

const app = process.argv[2];
if (process.platform !== 'win32' || !app) throw new Error('Pass the installed Orla executable on Windows.');

const login = createLoginFixture();
// No request bodies, cookies, ports or headers: these fixed phases identify
// whether UI Automation missed a submission, a server reply or rendered text.
const phases = new Set(['', '/password', '/code', '/session', '/private-proof', '/logout']);
const exchanges = [];
const server = createServer((request, response) => {
  if (!/^\/orla-test-login(?:\/|$)/.test(request.url)) {
    response.writeHead(404).end();
    return;
  }
  const phase = request.url.slice('/orla-test-login'.length);
  if (phases.has(phase) && ['POST', 'GET'].includes(request.method)) {
    response.once('finish', () => {
      if (exchanges.length < 40) exchanges.push(`${request.method} ${phase || '/'} -> ${response.statusCode}`);
    });
  }
  void login(request, response).catch(() => {
    if (!response.headersSent) response.writeHead(500);
    response.end();
  });
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const fixtureBase = 'http://127.0.0.1:' + server.address().port;
const driver = fileURLToPath(new URL('./smoke-installed-windows.ps1', import.meta.url));

try {
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-File', driver, '-AppPath', app,
    '-FixtureBase', fixtureBase], { stdio: 'inherit', windowsHide: true });
  const timer = setTimeout(() => child.kill(), 150_000);
  let result;
  try {
    result = await once(child, 'exit');
  } finally {
    clearTimeout(timer);
  }
  const [status, signal] = result;
  if (status !== 0) {
    console.error('Synthetic loopback phases:', exchanges.length ? exchanges.join(' | ') : '(no matching requests)');
    throw new Error('Installed Orla UI smoke failed: ' + (signal ?? status));
  }
} finally {
  server.closeAllConnections();
  server.close();
}
