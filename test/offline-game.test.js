import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FLOOR, RUNNER_X, runnerBounds, obstacleBounds, intersects, makeObstacle, scrollOffset,
} from '../ui/offline-game.js';

test('low antenna is hit standing and avoided at the top of a jump', () => {
  const antenna = obstacleBounds(makeObstacle(0, RUNNER_X + 9, 0));
  assert.equal(intersects(runnerBounds(FLOOR, false), antenna), true);
  assert.equal(intersects(runnerBounds(FLOOR, true), antenna), true);
  assert.equal(intersects(runnerBounds(FLOOR - 52, false), antenna), false);
});

test('hovering drone hits a standing runner but clears a grounded crouch', () => {
  const drone = obstacleBounds(makeObstacle(1, RUNNER_X + 9, 0));
  assert.equal(intersects(runnerBounds(FLOOR, false), drone), true);
  assert.equal(intersects(runnerBounds(FLOOR, true), drone), false);
  assert.equal(intersects(runnerBounds(FLOOR - 6, true), drone), true);
});

test('input cannot shrink the hitbox in midair; grounded crouch keeps the feet fixed', () => {
  assert.deepEqual(runnerBounds(FLOOR - 20, true), runnerBounds(FLOOR - 20, false));
  assert.equal(runnerBounds(FLOOR, true).bottom, runnerBounds(FLOOR, false).bottom);
  assert.ok(runnerBounds(FLOOR, true).top > runnerBounds(FLOOR, false).top);
});

test('a crossing counts only when the two hitboxes overlap on both axes', () => {
  const r = runnerBounds(FLOOR, false);
  assert.equal(intersects(r, { ...r, left: r.right, right: r.right + 20 }), false);
  assert.equal(intersects(r, { ...r, bottom: r.top, top: r.top - 20 }), false);
});

test('the opening teaches jump before introducing duck and does not starve either type', () => {
  const kinds = Array.from({ length: 8 }, (_, i) => makeObstacle(i, 420, .5).kind);
  assert.deepEqual(kinds.slice(0, 4), ['ground', 'air', 'ground', 'ground']);
  for (let i = 0; i <= kinds.length - 3; i++) assert.equal(new Set(kinds.slice(i, i + 3)).size, 2);
});

test('parallax scrolls at distinct rates, wraps on whole pixels and respects reduced motion', () => {
  assert.equal(scrollOffset(80, .1, 576, false), 8);
  assert.equal(scrollOffset(80, .5, 576, false), 40);
  assert.equal(scrollOffset(1160, .5, 576, false), 4);
  assert.equal(scrollOffset(80, .5, 576, true), 0);
});
