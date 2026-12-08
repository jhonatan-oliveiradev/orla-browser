import test from 'node:test';
import assert from 'node:assert/strict';
import { timerState, secondsLeft, startTimer, pauseTimer, resetTimer } from '../ui/pomodoro.js';

test('uses real deadlines and persists pause/reopen without losing time', () => {
  const initial = resetTimer('focus');
  assert.equal(secondsLeft(initial, 10_000), 25 * 60);
  const running = startTimer(initial, 10_000);
  assert.equal(secondsLeft(running, 11_500), 1499);
  const paused = pauseTimer(running, 11_500);
  assert.equal(secondsLeft(paused, 99_000), 1499);
  assert.equal(secondsLeft(timerState(JSON.parse(JSON.stringify(paused)), 99_000), 120_000), 1499);
});
test('a completed cycle waits and uses the other mode only on explicit start', () => {
  const running = startTimer(resetTimer('focus'), 1000);
  const done = timerState(running, 1600_000);
  assert.equal(done.mode, 'focus');
  assert.equal(secondsLeft(done, 1700_000), 0);
  const rest = startTimer(done, 1700_000);
  assert.equal(rest.mode, 'rest');
  assert.equal(secondsLeft(rest, 1700_000), 300);
  assert.deepEqual(timerState({ mode: 'wrong', remaining: -1, deadline: 'garbage' }, 0), resetTimer('focus'));
});
