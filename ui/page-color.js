const DIRECTIONS = new Map([
  ['ArrowLeft', [-1, 0]], ['ArrowRight', [1, 0]],
  ['ArrowUp', [0, -1]], ['ArrowDown', [0, 1]],
]);

function clampPixel(value, length) {
  return Math.max(0, Math.min(length - 1, Math.floor(value)));
}

export function samplePoint(clientX, clientY, rect, width, height) {
  if (![clientX, clientY, rect.left, rect.top, rect.width, rect.height].every(Number.isFinite) ||
      rect.width <= 0 || rect.height <= 0 || width <= 0 || height <= 0) return null;
  return {
    x: clampPixel((clientX - rect.left) * width / rect.width, width),
    y: clampPixel((clientY - rect.top) * height / rect.height, height),
  };
}

export function offsetPixel(point, key, shift, width, height) {
  const direction = DIRECTIONS.get(key);
  if (!direction) return null;
  const step = shift ? 10 : 1;
  return {
    x: clampPixel(point.x + direction[0] * step, width),
    y: clampPixel(point.y + direction[1] * step, height),
  };
}

export function rgbHex([red, green, blue]) {
  return '#' + [red, green, blue].map(channel => channel.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function initPageColor({ image, canvas, swatch, value, copy, status }) {
  let context = null;
  let point = null;
  let color = '';
  let generation = 0;
  let queuedPoint = null;
  let pointerFrame = 0;
  let locked = false;

  function discardPointerFrame() {
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    queuedPoint = null;
    pointerFrame = 0;
  }

  function clear() {
    generation++;
    discardPointerFrame();
    point = null;
    color = '';
    locked = false;
    context = null;
    canvas.width = canvas.height = 1;
    value.textContent = '—';
    swatch.style.removeProperty('background-color');
    status.textContent = '';
    copy.disabled = true;
  }

  function sample(next, announce = false) {
    if (!context || !next) return;
    if (point?.x !== next.x || point?.y !== next.y) {
      color = rgbHex(context.getImageData(next.x, next.y, 1, 1).data);
      point = next;
      value.textContent = color;
      swatch.style.backgroundColor = color;
      copy.disabled = false;
    }
    if (announce) status.textContent = `Cor ${color}, pixel ${next.x + 1}, ${next.y + 1}.`;
  }

  async function copyColor() {
    if (!color) return;
    const current = generation;
    const hex = color;
    try {
      await navigator.clipboard.writeText(hex);
      if (generation === current) status.textContent = `Copiado: ${hex}.`;
    } catch {
      if (generation !== current) return;
      const selection = value.ownerDocument.getSelection?.();
      if (selection && color === hex) {
        const range = value.ownerDocument.createRange();
        range.selectNodeContents(value);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      status.textContent = 'Não foi possível copiar automaticamente. Selecione o código da cor e use Ctrl+C.';
    }
  }

  async function show() {
    clear();
    const current = generation;
    try {
      await image.decode();
      if (generation !== current) return;
      const { naturalWidth: width, naturalHeight: height } = image;
      if (!width || !height) throw new Error('A captura não contém pixels para analisar.');
      canvas.width = width;
      canvas.height = height;
      context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Não foi possível preparar a amostra da captura.');
      context.drawImage(image, 0, 0);
      sample({ x: Math.floor(width / 2), y: Math.floor(height / 2) }, true);
    } catch (error) {
      if (generation !== current) return;
      clear();
      throw error;
    }
  }

  function fromPointer(event) {
    return samplePoint(event.clientX, event.clientY, canvas.getBoundingClientRect(), canvas.width, canvas.height);
  }
  canvas.tabIndex = 0;
  canvas.addEventListener('pointermove', (event) => {
    if (!context || locked || event.pointerType === 'touch') return;
    queuedPoint = fromPointer(event);
    if (!pointerFrame) pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      sample(queuedPoint);
    });
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (!context || event.button !== 0) return;
    locked = true;
    discardPointerFrame();
    canvas.focus({ preventScroll: true });
    sample(fromPointer(event), true);
  });
  canvas.addEventListener('keydown', (event) => {
    if (!point || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      void copyColor();
      return;
    }
    const next = offsetPixel(point, event.key, event.shiftKey, canvas.width, canvas.height);
    if (!next) return;
    event.preventDefault();
    locked = true;
    discardPointerFrame();
    sample(next, true);
  });
  copy.addEventListener('click', () => void copyColor());
  clear();
  return { show, clear };
}
