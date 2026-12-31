import { ImageResponse } from 'next/og';

export const alt = 'Orla Browser — A browser with room for each project';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/* The hero's dotted wave, drawn as rows of dots whose size follows a sine curve. */
function wave() {
  const dots = [];
  for (let col = 0; col < 60; col++) {
    const u = col / 59;
    const centre = 300 + 70 * Math.sin(u * 8.5) + 22 * Math.sin(u * 19);
    for (let row = 0; row < 32; row++) {
      const y = row * 20 + 10;
      const level = Math.exp(-(((y - centre) / 120) ** 2)) * (0.4 + 0.6 * Math.exp(-((u - 0.64) ** 2) / 0.22));
      if (level < 0.12) continue;
      const r = 1 + level * 5;
      dots.push(<div key={col + '-' + row} style={{ position: 'absolute', left: col * 20 + 10 - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, background: `rgba(${94 + Math.round(level * 54)},${151 + Math.round(level * 41)},${165 + Math.round(level * 42)},${0.35 + level * 0.6})` }} />);
    }
  }
  return dots;
}

export default function OpengraphImage() {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: '#050607', color: '#edece7' }}>
      {wave()}
      <div style={{ position: 'absolute', left: 72, top: 64, display: 'flex', alignItems: 'center', gap: 14, fontSize: 30 }}>
        <b>Orla</b><span style={{ fontSize: 16, padding: '4px 8px', border: '1px solid #333c3f', color: '#a8adae' }}>PREVIEW</span>
      </div>
      <div style={{ position: 'absolute', left: 72, bottom: 72, display: 'flex', flexDirection: 'column', fontSize: 76, fontWeight: 600, letterSpacing: '-0.05em', lineHeight: 1 }}>
        <span>A browser with room</span><span>for each project.</span>
      </div>
    </div>,
    size,
  );
}
