/**
 * The hero: an original nautical-style chart. Land is generated from a seeded
 * noise function (so it is identical on server and client), the graticule and
 * soundings follow chart convention, and a single route draws itself once.
 */

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Smooth closed blob via Catmull-Rom → cubic Bézier. `scale` makes concentric contours. */
function blob(cx: number, cy: number, r: number, seed: number, scale = 1, points = 11) {
  const rand = rng(seed);
  const pts = Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2;
    const rr = r * scale * (0.72 + rand() * 0.55);
    return [cx + Math.cos(a) * rr * 1.18, cy + Math.sin(a) * rr * 0.92] as const;
  });
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

const W = 880;
const H = 600;
const GRID = 88;

const LANDS = [
  { cx: 690, cy: 190, r: 118, seed: 7 }, // destination
  { cx: 120, cy: 470, r: 96, seed: 19 }, // home shore
  { cx: 430, cy: 520, r: 52, seed: 31 }, // islet
];

const SOUNDINGS = [
  [236, 112, '42'], [318, 214, '37'], [402, 150, '58'], [520, 330, '61'], [610, 470, '73'],
  [286, 360, '49'], [468, 238, '44'], [760, 420, '66'], [196, 262, '31'], [560, 82, '52'],
  [352, 452, '27'], [820, 300, '70'], [652, 372, '55'], [96, 150, '36'],
] as const;

// Route from the home shore to the destination: an arc that bows north.
const ROUTE = 'M160 452 C 250 300, 330 360, 420 280 S 570 170, 628 200';

export function RouteChart({ className }: { className?: string }) {
  const cols = Math.ceil(W / GRID);
  const rows = Math.ceil(H / GRID);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={className}
      role="img"
      aria-label="A nautical chart with a route drawn from a home shore to a destination on the far coast"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width={W} height={H} fill="var(--color-water)" />

      {/* Graticule */}
      <g stroke="#b6cfd6" strokeWidth=".9">
        {Array.from({ length: cols + 1 }, (_, i) => (
          <line key={`v${i}`} x1={i * GRID} y1="0" x2={i * GRID} y2={H} />
        ))}
        {Array.from({ length: rows + 1 }, (_, i) => (
          <line key={`h${i}`} x1="0" y1={i * GRID} x2={W} y2={i * GRID} />
        ))}
      </g>

      {/* Depth contours around each coast, then land with its own inner contours */}
      {LANDS.map((l) => (
        <g key={l.seed} fill="none">
          <path d={blob(l.cx, l.cy, l.r, l.seed, 1.7)} stroke="#c4d9df" strokeWidth="1" strokeDasharray="2 5" />
          <path d={blob(l.cx, l.cy, l.r, l.seed, 1.35)} stroke="#a9c7cf" strokeWidth="1" />
          <path d={blob(l.cx, l.cy, l.r, l.seed, 1)} fill="var(--color-buff)" stroke="#b9a877" strokeWidth="1.4" />
          <path d={blob(l.cx, l.cy, l.r, l.seed, 0.7)} stroke="#cdbd8e" strokeWidth=".9" />
          <path d={blob(l.cx, l.cy, l.r, l.seed, 0.4)} stroke="#cdbd8e" strokeWidth=".9" />
        </g>
      ))}

      {/* Soundings (depths in fathoms) */}
      <g fill="#6f95a1" fontSize="11" fontStyle="italic" textAnchor="middle">
        {SOUNDINGS.map(([x, y, n]) => (
          <text key={`${x}-${y}`} x={x} y={y}>
            {n}
          </text>
        ))}
      </g>

      {/* Graticule labels */}
      <g fill="#4f6b77" fontSize="11" className="tnum">
        {Array.from({ length: cols }, (_, i) => (
          <text key={`lx${i}`} x={i * GRID + 6} y={H - 8}>
            {`${i * 5}°E`}
          </text>
        ))}
        {Array.from({ length: rows }, (_, i) => (
          <text key={`ly${i}`} x="6" y={i * GRID + 15}>
            {`${50 - i * 5}°N`}
          </text>
        ))}
      </g>

      {/* The route — the one animated element */}
      <path
        d={ROUTE}
        pathLength={1}
        fill="none"
        stroke="var(--color-magenta)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1"
        strokeDashoffset="1"
        className="route-line animate-route"
      />

      {/* Home */}
      <circle cx="160" cy="452" r="6" fill="var(--color-abyss)" />
      <text x="124" y="486" fontSize="13" fontStyle="italic" fill="var(--color-abyss)">
        Home
      </text>

      {/* Destination */}
      <g className="animate-pin" style={{ transformOrigin: '628px 200px' }}>
        <circle cx="628" cy="200" r="15" fill="none" stroke="var(--color-magenta)" strokeWidth="2" />
        <circle cx="628" cy="200" r="6" fill="var(--color-magenta)" />
        <text x="652" y="172" fontSize="13" fontStyle="italic" fontWeight="600" fill="var(--color-magenta-dark)">
          Destination
        </text>
      </g>

      {/* Compass rose */}
      <g transform="translate(790 520)" stroke="var(--color-abyss)" fill="none">
        <circle r="34" strokeWidth="1" opacity=".5" />
        <path d="M0 -34 L6 0 L0 34 L-6 0Z" fill="var(--color-abyss)" fillOpacity=".08" strokeWidth="1" />
        <path d="M-34 0 L0 -6 L34 0 L0 6Z" strokeWidth="1" opacity=".6" />
        <text y="-40" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--color-abyss)" stroke="none">
          N
        </text>
      </g>
    </svg>
  );
}
