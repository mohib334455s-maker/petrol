'use client';

import { cn } from '@/lib/utils';
import { StatusPill } from '@/components/ops/ops-ui';

export function DetailHero({
  title,
  subtitle,
  badges,
  meta,
  metrics,
  actions,
  className,
}: {
  title: string;
  subtitle?: string;
  badges?: Array<{ label: string; tone?: 'slate' | 'teal' | 'amber' | 'rose' | 'emerald' | 'violet' }>;
  meta?: Array<{ label: string; value: string }>;
  metrics?: Array<{ label: string; value: string; tone?: 'default' | 'success' | 'warning' | 'danger' }>;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'rounded-[var(--card-radius)] border border-[var(--border)] bg-[var(--card-bg)] p-4 shadow-[var(--card-shadow)] sm:p-5',
        className
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h2>
            {badges?.map((b) => (
              <StatusPill key={b.label} label={b.label} tone={b.tone ?? 'slate'} />
            ))}
          </div>
          {subtitle ? (
            <p className="text-sm font-medium text-[var(--text-secondary)]">{subtitle}</p>
          ) : null}
          {meta?.length ? (
            <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
              {meta.map((m) => (
                <div key={m.label} className="inline-flex gap-1">
                  <dt>{m.label}:</dt>
                  <dd className="font-semibold text-[var(--text-secondary)]">{m.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
        {actions ? (
          <div className="flex w-full shrink-0 flex-wrap items-center gap-2 lg:w-auto lg:justify-end">
            {actions}
          </div>
        ) : null}
      </div>
      {metrics?.length ? (
        <div className="mt-4 grid gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((m) => (
            <div key={m.label} className="rounded-[var(--radius-control)] bg-[var(--surface-secondary)] px-3 py-2.5">
              <p className="type-card-label">{m.label}</p>
              <p
                className={cn(
                  'type-value mt-1 text-base',
                  m.tone === 'success' && 'text-[var(--success)]',
                  m.tone === 'warning' && 'text-[var(--warning)]',
                  m.tone === 'danger' && 'text-[var(--danger)]'
                )}
              >
                {m.value}
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
