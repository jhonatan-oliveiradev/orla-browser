import test from 'node:test';
import assert from 'node:assert/strict';
import { offsetPixel, rgbHex, samplePoint } from '../ui/page-color.js';

test('maps visible CSS coordinates proportionally to the original bitmap', () => {
  const rect = { left: 10, top: 20, width: 300, height: 100 };
  assert.deepEqual(samplePoint(160, 70, rect, 1200, 400), { x: 600, y: 200 });
  assert.deepEqual(samplePoint(10, 20, rect, 1200, 400), { x: 0, y: 0 });
  assert.deepEqual(samplePoint(310, 120, rect, 1200, 400), { x: 1199, y: 399 });
  assert.equal(samplePoint(10, 20, { ...rect, height: 0 }, 1200, 400), null);
  assert.equal(samplePoint(NaN, 20, rect, 1200, 400), null);
});

test('arrow keys move one source pixel, Shift moves ten and edges are clamped', () => {
  assert.deepEqual(offsetPixel({ x: 15, y: 17 }, 'ArrowLeft', false, 40, 60), { x: 14, y: 17 });
  assert.deepEqual(offsetPixel({ x: 15, y: 17 }, 'ArrowDown', true, 40, 60), { x: 15, y: 27 });
  assert.deepEqual(offsetPixel({ x: 4, y: 17 }, 'ArrowLeft', true, 40, 60), { x: 0, y: 17 });
  assert.deepEqual(offsetPixel({ x: 39, y: 17 }, 'ArrowRight', true, 40, 60), { x: 39, y: 17 });
  assert.equal(offsetPixel({ x: 15, y: 17 }, 'Tab', false, 40, 60), null);
});

test('formats CSS HEX using captured RGB without including the alpha channel', () => {
  assert.equal(rgbHex(new Uint8ClampedArray([5, 10, 236, 255])), '#050AEC');
  assert.equal(rgbHex([255, 255, 255, 0]), '#FFFFFF');
  assert.equal(rgbHex([0, 0, 0, 255]), '#000000');
});
