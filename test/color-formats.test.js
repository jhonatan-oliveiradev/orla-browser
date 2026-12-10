import test from 'node:test';
import assert from 'node:assert/strict';
import { formatColor } from '../ui/color-formats.js';

test('formats sampled pixels in paste-ready CSS syntax', () => {
  const red = new Uint8ClampedArray([255, 0, 0, 255]);
  assert.equal(formatColor(red, 'hex'), '#FF0000');
  assert.equal(formatColor(red, 'rgb'), 'rgb(255 0 0)');
  assert.equal(formatColor(red, 'hsl'), 'hsl(0 100% 50%)');
  assert.equal(formatColor(red, 'oklch'), 'oklch(62.8% 0.2577 29.23)');
  assert.equal(formatColor([0, 0, 255], 'oklch'), 'oklch(45.2% 0.3132 264.05)');
  assert.equal(formatColor([5, 10, 236], 'invalid'), '#050AEC');
});

test('normalizes wrapped hues and stable grayscale values', () => {
  assert.equal(formatColor([255, 0, 255], 'hsl'), 'hsl(300 100% 50%)');
  assert.equal(formatColor([128, 128, 128], 'hsl'), 'hsl(0 0% 50.2%)');
  assert.equal(formatColor([128, 128, 128], 'oklch'), 'oklch(59.99% 0 0)');
  assert.equal(formatColor([0, 0, 0], 'oklch'), 'oklch(0% 0 0)');
  assert.equal(formatColor([255, 255, 255], 'oklch'), 'oklch(100% 0 0)');
});
