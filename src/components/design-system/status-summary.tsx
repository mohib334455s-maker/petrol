import * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SummaryTone = 'default' | 'success' | 'warning' | 'danger' | 'info';

export function SummaryMetric({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  tone?: SummaryTone;
  className?: string;
}) {
  const toneClass = {
    default: 'text-[var(--text-primary)]',
    success: 'text-[var(--success)]',
    warning: 'text-[var(--warning)]',
    danger: 'text-[var(--danger)]',
    info: 'text-[var(--info)]',
  }[tone];

  return (
    <div className={cn('min-w-0 p-3 sm:p-4', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
          <div className={cn('mt-1 text-lg font-semibold tabular-nums', toneClass)}>{value}</div>
          {hint ? <p className="mt-1 text-xs text-[var(--text-muted)]">{hint}</p> : null}
        </div>
        {Icon ? (
          <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[var(--surface-secondary)]', toneClass)}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function StatusSummary({
  children,
  columns = 4,
  className,
}: {
  children: React.ReactNode;
  columns?: 2 | 3 | 4;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'grid overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--card-bg)] shadow-[var(--shadow-card)] divide-y divide-[var(--border-subtle)] sm:divide-x sm:divide-y-0 sm:divide-x-reverse',
        columns === 2 && 'sm:grid-cols-2',
        columns === 3 && 'sm:grid-cols-3',
        columns === 4 && 'sm:grid-cols-2 xl:grid-cols-4',
        className
      )}
    >
      {children}
    </section>
  );
}
