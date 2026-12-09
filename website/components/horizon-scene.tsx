const shoreline = 'M1450 105 C1288 92 1230 141 1128 150 C1013 161 1035 234 934 238 C862 241 780 217 720 254 C642 302 703 354 605 390 C509 426 381 402 294 450 C220 491 220 536 140 562 L140 665';
const mapContours = [22, 45, 69, 94, 121, 150, 181, 215, 251, 289, 330, 373];

export function HorizonScene() {
  return (
    <div className="horizon-scene" aria-hidden="true">
      <svg viewBox="0 0 1440 670" preserveAspectRatio="xMidYMid slice" fill="none" focusable="false">
        <defs>
          <linearGradient id="orla-route" x1="140" y1="615" x2="1400" y2="80" gradientUnits="userSpaceOnUse">
            <stop stopColor="#d8fb82" />
            <stop offset=".46" stopColor="#b6e782" />
            <stop offset="1" stopColor="#4f755a" stopOpacity=".35" />
          </linearGradient>
          <linearGradient id="orla-contours" x1="260" y1="640" x2="1120" y2="80" gradientUnits="userSpaceOnUse">
            <stop stopColor="#35483e" stopOpacity="0" />
            <stop offset=".64" stopColor="#557165" />
            <stop offset="1" stopColor="#263434" stopOpacity=".35" />
          </linearGradient>
        </defs>
        <g className="coast-contours" stroke="url(#orla-contours)" strokeWidth="1">
          {mapContours.map((offset) => (
            <path key={offset} transform={`translate(${offset * .35} ${offset})`} d="M1510 -70 C1325 -60 1337 44 1208 75 C1111 101 1098 42 1005 67 C875 101 923 204 809 236 C703 269 664 218 554 263 C463 299 480 364 367 413 C278 449 199 425 105 467 C41 496 3 529 -45 544" />
          ))}
        </g>
        <path d={shoreline} className="coast-route-shadow" vectorEffect="non-scaling-stroke" />
        <path d={shoreline} pathLength={1} className="coast-route" vectorEffect="non-scaling-stroke" stroke="url(#orla-route)" />
      </svg>
    </div>
  );
}
