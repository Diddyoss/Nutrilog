import type { MuscleId } from '../types';
import { MUSCLE_LABELS } from '../lib/muscles';

// Schematic front/back figure, 100 × 210 units each. Every muscle is one or two shapes keyed by
// MuscleId; the silhouette underneath is drawn with thick round-capped strokes.

type Shape = { d: string } | { cx: number; cy: number; rx: number; ry: number; rot?: number };

const mirror = (s: Shape): Shape =>
  'd' in s
    ? { d: s.d.replace(/(-?\d+(?:\.\d+)?),/g, (_, x) => `${100 - parseFloat(x)},`) }
    : { ...s, cx: 100 - s.cx, rot: s.rot ? -s.rot : undefined };

const pair = (s: Shape): Shape[] => [s, mirror(s)];

const FRONT: Partial<Record<MuscleId, Shape[]>> = {
  shoulders: pair({ cx: 31, cy: 44, rx: 7.5, ry: 8 }),
  chest: pair({ d: 'M49,39 L38,40 Q32,46 35,55 Q42,60 49,57 Z' }),
  biceps: pair({ cx: 27.5, cy: 63, rx: 4.8, ry: 10, rot: 8 }),
  forearms: pair({ cx: 23.5, cy: 88, rx: 4.2, ry: 12, rot: 6 }),
  abs: [{ d: 'M44,60 L56,60 L56.5,92 Q50,96 43.5,92 Z' }],
  obliques: pair({ d: 'M37,60 L42.5,61 L42.5,91 L38,86 Q35,72 37,60 Z' }),
  adductors: pair({ d: 'M47,103 L49.5,104 L49.5,128 L46,122 Z' }),
  quads: pair({ cx: 40.5, cy: 124, rx: 7.5, ry: 21, rot: 3 }),
  calves: pair({ cx: 40, cy: 168, rx: 4.5, ry: 13 }),
};

const BACK: Partial<Record<MuscleId, Shape[]>> = {
  traps: [{ d: 'M50,27 L42,35 L35,39 L44,43 L50,51 L56,43 L65,39 L58,35 Z' }],
  rear_delts: pair({ cx: 31, cy: 44, rx: 7.5, ry: 8 }),
  upper_back: [{ d: 'M44,44 L50,52 L56,44 L58,57 L50,64 L42,57 Z' }],
  lats: pair({ d: 'M38,47 L41.5,58 L49,65 L46,84 Q38,78 35.5,60 Z' }),
  lower_back: [{ d: 'M47,68 L53,68 L54,92 Q50,94 46,92 Z' }],
  triceps: pair({ cx: 27.5, cy: 63, rx: 4.8, ry: 10, rot: 8 }),
  forearms: pair({ cx: 23.5, cy: 88, rx: 4.2, ry: 12, rot: 6 }),
  glutes: pair({ cx: 42.5, cy: 104, rx: 7.5, ry: 8.5 }),
  hamstrings: pair({ cx: 41, cy: 132, rx: 6.5, ry: 17, rot: 3 }),
  calves: pair({ cx: 40.5, cy: 166, rx: 5.5, ry: 13 }),
};

/** Silhouette: [x1, y1, x2, y2, width] strokes, mirrored for limbs. */
const LIMBS: [number, number, number, number, number][] = [
  [31, 44, 27, 70, 12],
  [27, 70, 23, 100, 9],
  [23, 100, 22, 108, 7],
  [42, 98, 41, 146, 17],
  [41, 146, 40.5, 190, 11],
  [40.5, 190, 38, 198, 8],
];

function Silhouette() {
  return (
    <g className="bm-base">
      <ellipse cx={50} cy={15} rx={9.5} ry={11.5} />
      <rect x={45} y={24} width={10} height={10} rx={3} />
      <path d="M35,36 Q50,31 65,36 L67,58 L63,98 L37,98 L33,58 Z" />
      {LIMBS.map(([x1, y1, x2, y2, w], i) => (
        <g key={i}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={w} />
          <line x1={100 - x1} y1={y1} x2={100 - x2} y2={y2} strokeWidth={w} />
        </g>
      ))}
    </g>
  );
}

/** Lerp from the empty-muscle grey to the tone colour. */
function fillFor(level: number, tone: 'fatigue' | 'plan'): string {
  if (level <= 0) return '#262626';
  const to = tone === 'fatigue' ? [255, 92, 92] : [255, 255, 255];
  const from = [52, 52, 52];
  const t = Math.min(1, level);
  const c = from.map((f, i) => Math.round(f + (to[i] - f) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function ShapeEl({ s }: { s: Shape }) {
  if ('d' in s) return <path d={s.d} />;
  return (
    <ellipse
      cx={s.cx}
      cy={s.cy}
      rx={s.rx}
      ry={s.ry}
      transform={s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined}
    />
  );
}

interface BodyMapProps {
  /** 0–1 per muscle; missing = 0 */
  levels: Partial<Record<MuscleId, number>>;
  tone?: 'fatigue' | 'plan';
  selected?: MuscleId | null;
  onSelect?: (m: MuscleId) => void;
}

export function BodyMap({ levels, tone = 'fatigue', selected, onSelect }: BodyMapProps) {
  const figure = (muscles: Partial<Record<MuscleId, Shape[]>>, x: number, label: string) => (
    <g transform={`translate(${x} 0)`}>
      <Silhouette />
      {(Object.entries(muscles) as [MuscleId, Shape[]][]).map(([m, shapes]) => (
        <g
          key={m}
          className={`bm-muscle${selected === m ? ' selected' : ''}${onSelect ? ' tappable' : ''}`}
          fill={fillFor(levels[m] ?? 0, tone)}
          onClick={onSelect ? () => onSelect(m) : undefined}
          role={onSelect ? 'button' : undefined}
          aria-label={`${MUSCLE_LABELS[m]} ${Math.round((levels[m] ?? 0) * 100)}%`}
        >
          {shapes.map((s, i) => (
            <ShapeEl key={i} s={s} />
          ))}
        </g>
      ))}
      <text x={50} y={210} className="bm-label">
        {label}
      </text>
    </g>
  );

  return (
    <svg className="body-map" viewBox="0 0 220 214" role="img" aria-label="Muscle map">
      {figure(FRONT, 4, 'FRONT')}
      {figure(BACK, 116, 'BACK')}
    </svg>
  );
}

export function BodyMapLegend({ tone = 'fatigue' }: { tone?: 'fatigue' | 'plan' }) {
  return (
    <div className="bm-legend">
      <span>{tone === 'fatigue' ? 'Fresh' : 'None'}</span>
      <span className={`bm-legend-bar ${tone}`} />
      <span>{tone === 'fatigue' ? 'Fatigued' : 'Most sets'}</span>
    </div>
  );
}
