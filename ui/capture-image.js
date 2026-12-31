const MAX_ENCODED = 22 * 1024 * 1024;
const MAX_AXIS = 8192;
const MAX_PIXELS = 16_000_000;
const PNG_HEADER = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82];

export function capturePng(data) {
  const invalid = () => new Error('Não foi possível ler o PNG da página.');
  if (typeof data !== 'string' || data.length < 60 || data.length > MAX_ENCODED ||
      data.length % 4 || /[^A-Za-z0-9+/=]/.test(data) || (data.indexOf('=') >= 0 && data.indexOf('=') < data.length - 2)) {
    throw invalid();
  }
  let header;
  try { header = atob(data.slice(0, 32)); } catch { throw invalid(); }
  if (!PNG_HEADER.every((byte, index) => header.charCodeAt(index) === byte)) throw invalid();
  const dimension = i => ((header.charCodeAt(i) * 256 + header.charCodeAt(i + 1)) * 256 + header.charCodeAt(i + 2)) * 256 + header.charCodeAt(i + 3);
  const [width, height] = [dimension(16), dimension(20)];
  if (!width || !height || width > MAX_AXIS || height > MAX_AXIS || width * height > MAX_PIXELS) {
    throw new Error('A captura excede as dimensões aceitas pelo Orla. Tente a área visível.');
  }
  return { data, width, height };
}

export function captureFilename(address, mode, now = new Date()) {
  let host = 'captura';
  try { host = new URL(address).hostname.replace(/[^a-z0-9.-]/gi, '-').slice(0, 65) || host; }
  catch { /* A generic name is always available. */ }
  const stamp = now.toISOString().slice(0, 19).replace(/[T:]/g, '-');
  return 'orla-' + host + '-' + stamp + (mode === 'full' ? '-pagina' : '') + '.png';
}

export function captureBlob(data) {
  const decoded = atob(data);
  const bytes = Uint8Array.from(decoded, char => char.charCodeAt(0));
  return new Blob([bytes], { type: 'image/png' });
}
