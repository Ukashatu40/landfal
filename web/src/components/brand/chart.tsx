import Link from 'next/link';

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

const HOME_SHORE = { cx: 120, cy: 470, r: 96, seed: 19 };
const HOME = [160, 452] as const;

/**
 * Where real destinations are plotted, busiest first. The chart is stylised, not
 * geographic: each slot is a landfall reached by its own route from Home.
 */
const SLOTS = [
  { land: { cx: 690, cy: 190, r: 118, seed: 7 }, pin: [628, 200], route: 'M160 452 C 250 300, 330 360, 420 280 S 570 170, 628 200' },
  { land: { cx: 470, cy: 104, r: 46, seed: 43 }, pin: [452, 118], route: 'M160 452 C 210 330, 300 190, 452 118' },
  { land: { cx: 792, cy: 452, r: 58, seed: 23 }, pin: [766, 446], route: 'M160 452 C 330 410, 560 400, 766 446' },
  { land: { cx: 430, cy: 528, r: 52, seed: 31 }, pin: [418, 516], route: 'M160 452 C 250 500, 330 530, 418 516' },
] as const;

export interface ChartDestination {
  name: string;
  programCount: number;
  href: string;
}

const SOUNDINGS = [
  [236, 112, '42'], [318, 214, '37'], [520, 330, '61'], [610, 470, '73'],
  [286, 360, '49'], [468, 238, '44'], [196, 262, '31'], [560, 82, '52'],
  [352, 452, '27'], [820, 300, '70'], [652, 372, '55'], [96, 150, '36'],
] as const;

const pct = (x: number, total: number) => `${((x / total) * 100).toFixed(2)}%`;
const countLabel = (n: number) => `${n} program${n === 1 ? '' : 's'}`;

/**
 * The chart plus a link for each destination. Labels sit over the chart from
 * the sm breakpoint; on phones the same links are listed under it instead.
 */
export function DestinationChart({ destinations }: { destinations: ChartDestination[] }) {
  const shown = destinations.slice(0, SLOTS.length);
  return (
    <div>
      <div className="relative overflow-hidden rounded-panel border border-line">
        {/* No lat/long labels here: destinations are placed by rank, not geography. */}
        <RouteChart className="block aspect-[880/600] w-full" plotted={shown.length} coordinates={false} />
        {shown.length > 0 && (
          <ul aria-label="Destinations with open programs" className="hidden sm:block">
            {shown.map((d, i) => {
              const [x, y] = SLOTS[i].pin;
              const flip = x > 700;
              return (
                <li key={d.href} className="absolute" style={{ left: pct(x, W), top: pct(y, H) }}>
                  <Link
                    href={d.href}
                    className={`absolute top-0 block -translate-y-1/2 whitespace-nowrap rounded-field bg-mist/90 px-2.5 py-1 text-sm leading-tight shadow-[0_0_0_1px_var(--color-line)] hover:bg-white ${
                      flip ? 'right-4' : 'left-4'
                    }`}
                  >
                    <span className={`block font-semibold ${i === 0 ? 'text-magenta-dark' : ''}`}>{d.name}</span>
                    <span className="tnum block text-xs text-muted">{countLabel(d.programCount)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {shown.length > 0 && (
        <ul aria-label="Destinations with open programs" className="mt-3 flex flex-wrap gap-2 sm:hidden">
          {destinations.slice(0, 6).map((d, i) => (
            <li key={d.href}>
              <Link href={d.href} className="flex items-center gap-2 rounded-field border border-line bg-white px-3 py-2 text-sm">
                <span aria-hidden className={`size-2 rounded-full ${i === 0 ? 'bg-magenta' : 'bg-abyss'}`} />
                <span className="font-medium">{d.name}</span>
                <span className="tnum text-muted">{d.programCount}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function RouteChart({
  className,
  plotted = 1,
  coordinates = true,
}: {
  className?: string;
  plotted?: number;
  coordinates?: boolean;
}) {
  const slots = SLOTS.slice(0, Math.max(1, plotted));
  const cols = Math.ceil(W / GRID);
  const rows = Math.ceil(H / GRID);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={className}
      aria-hidden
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
      {[HOME_SHORE, ...SLOTS.map((s) => s.land)].map((l) => (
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
      {coordinates && (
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
      )}

      {/* Routes to the other destinations: quiet, static */}
      <g fill="none" stroke="var(--color-abyss)" strokeWidth="1.6" strokeDasharray="5 6" strokeOpacity=".5">
        {slots.slice(1).map((s) => (
          <path key={s.route} d={s.route} />
        ))}
      </g>
      {slots.slice(1).map((s) => (
        <circle key={`pin-${s.route}`} cx={s.pin[0]} cy={s.pin[1]} r="5" fill="var(--color-abyss)" />
      ))}

      {/* The route to the busiest destination: the one animated, magenta element */}
      <path
        d={SLOTS[0].route}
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
      <circle cx={HOME[0]} cy={HOME[1]} r="6" fill="var(--color-abyss)" />
      <text x="124" y="486" fontSize="13" fontStyle="italic" fill="var(--color-abyss)">
        Home
      </text>

      {/* Destination */}
      <g className="animate-pin" style={{ transformOrigin: '628px 200px' }}>
        <circle cx="628" cy="200" r="15" fill="none" stroke="var(--color-magenta)" strokeWidth="2" />
        <circle cx="628" cy="200" r="6" fill="var(--color-magenta)" />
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
