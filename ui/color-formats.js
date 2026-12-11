export const COLOR_FORMATS = Object.freeze({ hex: 'HEX', rgb: 'RGB', hsl: 'HSL', oklch: 'OKLCH' });
const rounded = (value, digits) => Number(value.toFixed(digits));
const angle = value => rounded((value + 360) % 360, 2) % 360;

export function rgbHex([red, green, blue]) {
  return '#' + [red, green, blue].map(channel => channel.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function hsl(red, green, blue) {
  const [r, g, b] = [red / 255, green / 255, blue / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const light = (max + min) / 2;
  let hue = 0;
  let saturation = 0;
  if (delta > 0) {
    saturation = delta / (1 - Math.abs(2 * light - 1));
    hue = 60 * (max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4);
  }
  return `hsl(${angle(hue)} ${rounded(saturation * 100, 2)}% ${rounded(light * 100, 2)}%)`;
}

function linear(channel) {
  const c = channel / 255;
  return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
}

function oklch(red, green, blue) {
  // Convert from gamma-encoded sRGB (D65) to linear sRGB, OKLab, then OKLCH.
  // https://www.w3.org/TR/css-color-4/#color-conversion-code
  const [r, g, b] = [linear(red), linear(green), linear(blue)];
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const light = .2104542553 * l + .793617785 * m - .0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s;
  const beta = .0259040371 * l + .7827717662 * m - .808675766 * s;
  const chroma = rounded(Math.hypot(a, beta), 4);
  // The displayed hue is immaterial once chroma rounds to zero.
  const hue = chroma ? angle(Math.atan2(beta, a) * 180 / Math.PI) : 0;
  return `oklch(${rounded(light * 100, 2)}% ${chroma} ${hue})`;
}

export function formatColor(channels, format) {
  const [red, green, blue] = channels;
  switch (format) {
    case 'rgb': return `rgb(${red} ${green} ${blue})`;
    case 'hsl': return hsl(red, green, blue);
    case 'oklch': return oklch(red, green, blue);
    default: return rgbHex(channels);
  }
}
