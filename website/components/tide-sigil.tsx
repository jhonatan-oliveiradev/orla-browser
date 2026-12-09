const slices = [
  'M159 27 A110 110 0 1 0 159 221 L171 201 A86 86 0 1 1 171 47 Z',
  'M165 70 A64 64 0 1 0 165 178 L178 158 A40 40 0 1 1 178 90 Z',
  'M188 113 H232 L246 135 H187 Z',
];

export function TideSigil({ id, scene }: { id: string; scene?: 'opening' | 'closing' }) {
  return (
    <svg className="tide-sigil" data-sigil={scene} viewBox="-16 -12 290 280" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="33" y1="6" x2="215" y2="235" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f3eedb" /><stop offset=".21" stopColor="#a7cfd0" />
          <stop offset=".43" stopColor="#365b64" /><stop offset=".55" stopColor="#80a9a9" />
          <stop offset=".83" stopColor="#24424d" /><stop offset="1" stopColor="#a9cfc8" />
        </linearGradient>
        <linearGradient id={id + '-edge'} x1="75" y1="12" x2="170" y2="244" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f7f1dc" /><stop offset=".37" stopColor="#99bcc2" stopOpacity=".2" />
          <stop offset=".84" stopColor="#a8d5d3" /><stop offset="1" stopColor="#4c7379" stopOpacity=".35" />
        </linearGradient>
      </defs>
      {slices.map((d, i) => <path key={d} d={d} opacity={i === 1 ? '.86' : '1'} fill={'url(#' + id + ')'} stroke={'url(#' + id + '-edge)'} strokeWidth="1.4" />)}
    </svg>
  );
}
