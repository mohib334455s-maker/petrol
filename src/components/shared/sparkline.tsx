'use client';

import { cn } from '@/lib/utils';

type Props = {
  points: number[];
  color?: string;
  className?: string;
  fill?: boolean;
  /** Show glowing end-dot on the last point */
  showDot?: boolean;
  strokeWidth?: number;
};

/**
 * Premium area sparkline for dashboard commodity / ops cards.
 */
export function Sparkline({
  points,
  color = 'var(--accent)',
  className,
  fill = true,
  showDot = true,
  strokeWidth = 2.4,
}: Props) {
  const w = 160;
  const h = 56;
  if (!points.length) return null;

  const safe = points.length === 1 ? [points[0], points[0]] : points;
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = max - min || 1;
  const padY = 6;

  const coords = safe.map((v, i) => {
    const x = (i / (safe.length - 1)) * w;
    const y = h - ((v - min) / span) * (h - padY * 2) - padY;
    return { x, y };
  });

  // Smooth-ish path via midpoints (quadratic feel without heavy deps)
  let line = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const cur = coords[i];
    const mx = (prev.x + cur.x) / 2;
    const my = (prev.y + cur.y) / 2;
    line += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = coords[coords.length - 1];
  line += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;

  const area = `${line} L ${w} ${h} L 0 ${h} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn('overflow-visible', className)}
      width="100%"
      height="100%"
      aria-hidden
      preserveAspectRatio="none"
    >
      {fill ? <path d={area} fill={color} opacity="0.1" /> : null}
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.95}
      />
      {showDot ? (
        <>
          <circle cx={last.x} cy={last.y} r="4.5" fill={color} opacity="0.22" />
          <circle
            cx={last.x}
            cy={last.y}
            r="2.6"
            fill="var(--card-bg)"
            stroke={color}
            strokeWidth="2"
          />
        </>
      ) : null}
    </svg>
  );
}
