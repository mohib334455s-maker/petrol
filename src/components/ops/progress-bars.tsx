'use client';

import { cn } from '@/lib/utils';

export function ProgressBars({
  items,
  unit = 'T',
}: {
  items: Array<{ label: string; value: number; total: number; tone?: string }>;
  unit?: string;
}) {
  return (
    <div className="space-y-3">
      {items.map((it) => {
        const pct = it.total > 0 ? Math.min(100, (it.value / it.total) * 100) : 0;
        return (
          <div key={it.label}>
            <div className="mb-1 flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">{it.label}</span>
              <span className="num font-bold text-[var(--text-primary)]">
                {pct.toFixed(0)}% · {it.value.toLocaleString()} / {it.total.toLocaleString()} {unit}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-secondary)]">
              <div
                className={cn('h-full rounded-full transition-all', it.tone || 'bg-[var(--accent)]')}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
