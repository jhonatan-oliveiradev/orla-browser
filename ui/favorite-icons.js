import { websiteAddress } from './session.js';

const KEY = 'orla.favorite-icons.v1';
const MAX_BYTES = 16_000;
const MAX_CACHE_CHARS = 384_000;
const MAX_ICONS = 96;
const PNG_HEADER = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82];
const DEFAULTS = new Map([
  ['github.com', './assets/favicons/github.png'],
  ['developer.mozilla.org', './assets/favicons/mdn.png'],
  ['figma.com', './assets/favicons/figma.png'],
]);

export function favoriteIconOrigin(value) {
  const url = websiteAddress(value);
  return url ? new URL(url).origin : '';
}

function validPng(bytes) {
  if (bytes.length < 45 || bytes.length > MAX_BYTES || !PNG_HEADER.every((value, i) => bytes[i] === value)) return false;
  const dimension = (i) => ((bytes[i] * 256 + bytes[i + 1]) * 256 + bytes[i + 2]) * 256 + bytes[i + 3];
  return [dimension(16), dimension(20)].every(value => value > 0 && value <= 256);
}

export function encodeFavoriteIcon(bytes) {
  if (!Array.isArray(bytes) || bytes.length > MAX_BYTES || !bytes.every(b => Number.isInteger(b) && b >= 0 && b <= 255)) return '';
  return validPng(bytes) ? btoa(String.fromCharCode(...bytes)) : '';
}

function validEncoded(value) {
  if (typeof value !== 'string' || value.length > Math.ceil(MAX_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return false;
  try { return validPng(Uint8Array.from(atob(value), char => char.charCodeAt(0))); }
  catch { return false; }
}

export function createFavoriteIcons(favorites, storage) {
  const icons = new Map();
  const liveOrigins = () => new Set(Array.from(favorites.keys(), favoriteIconOrigin));
  const write = () => {
    while (icons.size > MAX_ICONS || [...icons.values()].reduce((size, icon) => size + icon.length + 160, 0) > MAX_CACHE_CHARS) {
      icons.delete(icons.keys().next().value);
    }
    try { storage?.setItem(KEY, JSON.stringify([...icons])); } catch { /* Icons still work in this session. */ }
  };
  try {
    const raw = storage?.getItem(KEY);
    if (raw && raw.length <= MAX_CACHE_CHARS) {
      const origins = liveOrigins();
      for (const row of JSON.parse(raw).slice(-MAX_ICONS)) {
        if (Array.isArray(row) && origins.has(row[0]) && validEncoded(row[1])) icons.set(row[0], row[1]);
      }
    }
  } catch { /* Ignore a corrupt cache. */ }
  return {
    get(url) {
      const origin = favoriteIconOrigin(url);
      if (!origin) return '';
      const data = icons.get(origin);
      if (data) return 'data:image/png;base64,' + data;
      return DEFAULTS.get(new URL(origin).hostname.replace(/^www\./, '')) || '';
    },
    remember(url, data) {
      const origin = favoriteIconOrigin(url);
      if (!origin || icons.get(origin) === data || !liveOrigins().has(origin) || !validEncoded(data)) return false;
      icons.delete(origin);
      icons.set(origin, data);
      write();
      return true;
    },
    prune() {
      const keep = liveOrigins();
      let changed = false;
      for (const origin of icons.keys()) if (!keep.has(origin)) changed = icons.delete(origin) || changed;
      if (changed) write();
    },
  };
}

export function setFavoriteMark(mark, icon) {
  const placeholder = mark.firstElementChild;
  if (mark.dataset.iconSource === icon) return;
  mark.dataset.iconSource = icon;
  delete mark.dataset.favicon;
  placeholder.hidden = false;
  mark.querySelector('img')?.remove();
  if (!icon) return;
  const image = document.createElement('img');
  image.alt = '';
  image.decoding = 'async';
  image.hidden = true;
  image.addEventListener('load', () => {
    if (image.parentNode !== mark) return;
    mark.dataset.favicon = 'visible';
    placeholder.hidden = true;
    image.hidden = false;
  }, { once: true });
  image.addEventListener('error', () => image.remove(), { once: true });
  mark.append(image);
  image.src = icon;
}
