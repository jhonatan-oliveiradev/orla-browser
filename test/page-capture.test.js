import test from 'node:test';
import assert from 'node:assert/strict';
import { captureFilename, capturePng } from '../ui/capture-image.js';

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR42mNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=';
test('accepts bounded PNGs and rejects remote URLs, data URLs, bad signatures and oversized dimensions', () => {
  assert.deepEqual(capturePng(png), { data: png, width: 1, height: 1 });
  for (const input of ['', 'https://example.net/img.png', 'data:image/png;base64,' + png, 'AAAAAAAAAAAAAAAAAAAA', png + '=']) {
    assert.throws(() => capturePng(input), /PNG/);
  }
  const tooLarge = Buffer.from(png, 'base64');
  tooLarge.writeUInt32BE(8193, 16);
  assert.throws(() => capturePng(tooLarge.toString('base64')), /dimensões/);
});

test('names the capture from the hostname only, omitting path, query and credentials', () => {
  const now = new Date('2026-12-09T10:11:12.000Z');
  assert.equal(captureFilename('https://user:private@example.net/sensitive?t=token', 'full', now),
    'orla-example.net-2026-12-09-10-11-12-pagina.png');
  assert.equal(captureFilename('invalid', 'viewport', now), 'orla-captura-2026-12-09-10-11-12.png');
});
