import test from 'node:test';
import assert from 'node:assert/strict';
import { planWorkspaceLinks, workspaceLinkSeed } from '../ui/workspace-link-import.js';
import { readSession } from '../ui/session.js';

test('previews normalized unique HTTP(S) links and counts others without changing input order', () => {
  const plan = planWorkspaceLinks('  HTTPS://Example.COM/tarefa  \r\nhttps://example.com/tarefa\n\nhttp://example.org:80/\nexample.net\nhttps://ana:senha@example.com\nfile:///tmp/a\nhttps://ipc.localhost/\nhttps://example.com/com espaço');
  assert.deepEqual(plan, {
    urls: ['https://example.com/tarefa', 'http://example.org/'],
    duplicates: 1,
    invalid: 5,
  });
});

test('rejects oversized input without partially importing a workspace', () => {
  assert.throws(() => planWorkspaceLinks('x'.repeat(20_001)), /20\.000/);
  assert.throws(() => planWorkspaceLinks(Array(101).fill('https://example.com').join('\n')), /100 links/);
  assert.equal(planWorkspaceLinks(Array(100).fill('https://example.com').join('\n')).duplicates, 99);
});

test('blank input and invalid-only input cannot create a workspace from links', () => {
  for (const raw of ['', '\n \n\t', 'site.example\nnot-a-link']) {
    assert.equal(workspaceLinkSeed(planWorkspaceLinks(raw)), null);
  }
});

test('the new workspace selects an empty tab before the imports, including after session restore', () => {
  const seed = workspaceLinkSeed(planWorkspaceLinks('https://example.com/\nhttps://example.org/'));
  assert.deepEqual(seed, { tabs: ['', 'https://example.com/', 'https://example.org/'], activeIndex: 0 });
  const snapshot = JSON.stringify({
    activeWorkspaceId: 3,
    workspaces: [{ id: 0, name: 'Original', tabs: ['https://existing.example/'], activeIndex: 0 },
      { id: 3, name: 'Projeto', ...seed }],
  });
  const restored = readSession(snapshot);
  assert.equal(restored.activeWorkspaceId, 3);
  assert.equal(restored.workspaces[1].tabs[restored.workspaces[1].activeIndex], '');
  assert.deepEqual(restored.workspaces[0].tabs, ['https://existing.example/']);
  assert.deepEqual(restored.workspaces[1].tabs, seed.tabs);
});
