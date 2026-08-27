'use client';

import { cn, formatNumber } from '@/lib/utils';

export function MetricStrip({
  items,
}: {
  items: Array<{
    label: string;
    value: string | number;
    hint?: string;
    tone?: 'default' | 'gold' | 'danger' | 'ok';
  }>;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {items.map((it) => (
        <div
          key={it.label}
          className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] px-4 py-3 shadow-[var(--card-shadow)] transition hover:border-[var(--accent)]/35 hover:bg-[var(--card-muted)]"
        >
          <p className="text-[11px] font-semibold text-[var(--text-muted)]">{it.label}</p>
          <p
            className={cn(
              'mt-1 text-lg font-extrabold num tracking-tight',
              it.tone === 'gold' && 'text-[var(--warning)]',
              it.tone === 'danger' && 'text-[var(--danger)]',
              it.tone === 'ok' && 'text-[var(--success)]',
              !it.tone || it.tone === 'default' ? 'text-[var(--text-primary)]' : ''
            )}
          >
            {typeof it.value === 'number' ? formatNumber(it.value, 2) : it.value}
          </p>
          {it.hint ? (
            <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">{it.hint}</p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function OpsTabs({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: string; label: string }>;
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-1.5">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={cn(
            'rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm',
            active === t.id
              ? 'bg-[var(--accent)] text-[var(--accent-foreground)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:bg-[var(--card-bg)] hover:text-[var(--accent)]'
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function StatusPill({
  label,
  tone = 'slate',
}: {
  label: string;
  tone?: 'slate' | 'teal' | 'amber' | 'rose' | 'emerald' | 'violet';
}) {
  const map = {
    slate: 'bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
    teal: 'bg-[var(--accent-soft)] text-[var(--accent)]',
    amber: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    rose: 'bg-[var(--danger-soft)] text-[var(--danger)]',
    emerald: 'bg-[var(--success-soft)] text-[var(--success)]',
    violet: 'bg-[var(--info-soft)] text-[var(--info)]',
  } as const;
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold',
        map[tone]
      )}
    >
      {label}
    </span>
  );
}

export function contractStatusTone(
  status: string
): Parameters<typeof StatusPill>[0]['tone'] {
  const s = status.toLowerCase();
  if (s.includes('cancel') || s.includes('لغو')) return 'rose';
  if (s.includes('complete') || s.includes('تکمیل')) return 'emerald';
  if (s.includes('suspend') || s.includes('delay') || s.includes('held')) return 'amber';
  if (s.includes('draft')) return 'slate';
  if (s.includes('financ') || s.includes('partial') || s.includes('full')) return 'violet';
  return 'teal';
}
