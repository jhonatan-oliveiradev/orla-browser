import test from 'node:test';
import assert from 'node:assert/strict';
import { favoriteIconOrigin, encodeFavoriteIcon, createFavoriteIcons } from '../ui/favorite-icons.js';

const png = Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR42mNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=', 'base64'));
test('favorite icons use strict web origins and reject non-PNG or excessive dimensions', () => {
  assert.equal(favoriteIconOrigin('https://example.com/path?foo=1'), 'https://example.com');
  assert.equal(favoriteIconOrigin('https://private@site.example/'), '');
  assert.equal(favoriteIconOrigin('file:///foo'), '');
  assert.equal(encodeFavoriteIcon(png), Buffer.from(png).toString('base64'));
  assert.equal(encodeFavoriteIcon([1, 2, 3]), '');
  const tooWide = png.slice();
  tooWide[18] = 2;
  assert.equal(encodeFavoriteIcon(tooWide), '');
  assert.equal(encodeFavoriteIcon(Array(16001).fill(0)), '');
});
test('cache retains only favorites and prunes without initiating a request', () => {
  let persisted = null;
  const storage = { getItem: () => persisted, setItem: (_, value) => { persisted = value; } };
  const favorites = new Map([['https://example.com/a', 'Example']]);
  const icons = createFavoriteIcons(favorites, storage);
  const icon = encodeFavoriteIcon(png);
  assert.equal(icons.remember('https://not-favorite.test/', icon), false);
  assert.equal(icons.remember('https://example.com/b', icon), true);
  assert.equal(icons.get('https://example.com/a'), 'data:image/png;base64,' + icon);
  assert.equal(icons.remember('https://example.com/b', 'https://track.test/icon'), false);
  assert.equal(createFavoriteIcons(favorites, storage).get('https://example.com/a'), 'data:image/png;base64,' + icon);
  favorites.clear();
  icons.prune();
  assert.deepEqual(JSON.parse(persisted), []);
  assert.match(icons.get('https://github.com/openai'), /^\.\/assets\/favicons\/github\.png$/);
});
