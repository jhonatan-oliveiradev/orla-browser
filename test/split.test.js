import test from 'node:test';
import assert from 'node:assert/strict';
import { readSession, readSavedProject } from '../ui/session.js';

const tabs = ['https://first.example/', 'https://second.example/', ''];
const session = (first, second = null) => readSession(JSON.stringify({
  activeWorkspaceId: 2,
  workspaces: [{ id: 1, name: 'Primeiro', tabs, split: first }, { id: 2, name: 'Segundo', tabs, split: second }],
}));
test('restores the split independently for each workspace and clamps width', () => {
  const restored = session({ left: 1, right: 0, ratio: .99 }, { left: 0, right: 1, ratio: .44 });
  assert.equal(restored.activeWorkspaceId, 2);
  assert.deepEqual(restored.workspaces[0].split, { left: 1, right: 0, ratio: .72 });
  assert.deepEqual(restored.workspaces[1].split, { left: 0, right: 1, ratio: .44 });
});
test('ignores collapsed, invalid or identical pairs and gracefully reads older sessions', () => {
  assert.equal(session({ left: 0, right: 2 }).workspaces[0].split, undefined);
  assert.equal(session({ left: 0, right: 0 }).workspaces[0].split, undefined);
  assert.equal(session(null).workspaces[0].split, undefined);
  assert.equal(session({ left: 0, right: '1' }).workspaces[0].split, undefined);
});
test('validates split pairs in portable saved projects', () => {
  const project = readSavedProject({ name: 'Teste', savedAt: 1, tabs, split: { left: 0, right: 1 } });
  assert.deepEqual(project.split, { left: 0, right: 1, ratio: .5 });
});
