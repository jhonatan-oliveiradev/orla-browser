import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createLoginFixture } from './login-fixture.mjs';

const app = process.argv[2];
assert.ok(app, 'Informe o caminho do executável de teste.');
const login = createLoginFixture();
const fixture = createServer((request, response) => {
  if (/^\/orla-test-login(?:\/|$)/.test(request.url)) {
    void login(request, response).catch(() => {
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
    return;
  }
  if (request.url === '/offline-test') {
    request.socket.destroy();
    return;
  }
  if (request.url === '/fixture-icon.png') {
    response.writeHead(200, { 'Content-Type': 'image/png' });
    response.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAOUlEQVR42mPUlrP7z0ABYGKgEFBsAAsyZ91DM6I0BcmfGqxewOVMfN4beC/QLgyIjdKB9wLj0M9MAOfRCvb6ObeYAAAAAElFTkSuQmCC', 'base64'));
    return;
  }
  if (request.url === '/fixture.txt') {
    response.writeHead(200, { 'Content-Type': 'text/plain', 'Content-Disposition': 'attachment; filename=orla-smoke.txt' });
    response.end('Download de teste do Orla.');
    return;
  }
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  const title = request.url === '/second' ? 'Segundo painel Orla' : 'Teste local Orla';
  response.end('<!doctype html><title>' + title + '</title><link rel="icon" href="/fixture-icon.png"><style>html,body{background:#3b6c9a}main{min-height:1740px}</style><main><h1>Artigo Orla</h1><p data-smoke-marker>marcador</p><p data-smoke-marker>marcador</p><p>' + 'Uma frase para validar a leitura simplificada. '.repeat(5) + '</p><a id="download" href="/fixture.txt" download>Baixar</a></main>');
});
fixture.listen(0, '127.0.0.1');
await once(fixture, 'listening');
const url = 'http://127.0.0.1:' + fixture.address().port + '/';
const scratch = await mkdtemp(join(tmpdir(), 'orla-smoke-'));
const extension = join(scratch, 'extension');
await mkdir(extension);
await writeFile(join(extension, 'manifest.json'), JSON.stringify({
  manifest_version: 3, name: 'Orla smoke fixture', version: '1.0.0',
  background: { service_worker: 'worker.js' },
  content_scripts: [{ matches: ['http://127.0.0.1/*'], js: ['fixture.js'], run_at: 'document_end' }],
}));
await writeFile(join(extension, 'fixture.js'), `
  document.documentElement.dataset.orlaSmoke = 'loaded';
  chrome.runtime.sendMessage({ kind: 'orla-mv3-smoke' }, (reply) => {
    if (!chrome.runtime.lastError && reply === 'worker-ready') {
      document.documentElement.dataset.orlaSmokeWorker = reply;
    }
  });
`);
await writeFile(join(extension, 'worker.js'), `
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.kind !== 'orla-mv3-smoke' || !sender.url) return;
    const url = new URL(sender.url);
    if (url.protocol === 'http:' && url.hostname === '127.0.0.1') respond('worker-ready');
  });
`);

async function run(phase) {
  const result = join(scratch, phase + '.txt');
  const child = spawn(app, [], {
    env: {
      ...process.env,
      ORLA_SMOKE_URL: url,
      ORLA_SMOKE_PHASE: phase,
      ORLA_SMOKE_RESULT: result,
      ORLA_SMOKE_EXTENSION: extension,
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  const exit = once(child, 'exit');
  // This time budget covers opening the UI as well as the full fixture flow.
  const deadline = Date.now() + 120_000;
  try {
    while (Date.now() < deadline) {
      const reply = await readFile(result, 'utf8').catch((error) => {
        if (error.code === 'ENOENT') return '';
        throw error;
      });
      if (reply) {
        assert.equal(reply, 'ok');
        if (phase === 'exercise') {
          const closed = await Promise.race([exit, delay(12000, null, { ref: false })]);
          assert.deepEqual(closed, [0, null], 'O Orla não encerrou normalmente antes do teste de sessão.');
        }
        return;
      }
      if (child.exitCode !== null) throw new Error('Saída antecipada do Orla: ' + child.exitCode);
      await delay(250);
    }
    throw new Error('O WebView2 não concluiu a etapa ' + phase + '.');
  } finally {
    if (child.exitCode === null) child.kill();
    await exit;
  }
}

try {
  await run('exercise');
  await run('verify');
  console.log('Passou: instalador, Sinal de Volta, favoritos, tela dividida, busca, DevTools, capturas, leitura, perfis, extensão MV3 com service worker, janela privada, pop-ups e sessão local.');
} finally {
  fixture.close();
  await rm(scratch, { recursive: true, force: true });
}
