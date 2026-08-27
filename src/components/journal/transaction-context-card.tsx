'use client';

import type { ReactNode } from 'react';
import { cn, formatCurrency, formatNumber } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

export type ContextStat = {
  label: string;
  value: string;
  emphasize?: boolean;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'accent';
};

type Props = {
  title: string;
  subtitle?: string;
  stats: ContextStat[];
  footer?: ReactNode;
  className?: string;
  compact?: boolean;
};

export function TransactionContextCard({
  title,
  subtitle,
  stats,
  footer,
  className,
  compact = false,
}: Props) {
  return (
    <section className={cn(compact ? 'space-y-2.5' : 'rounded-lg border border-[var(--border)] bg-[var(--card-bg)] p-4', className)}>
      <header className={cn(compact ? 'space-y-0.5' : 'mb-3 border-b border-[var(--border)] pb-3')}>
        <h3 className={cn('font-bold text-[var(--text-primary)]', compact ? 'text-[13px]' : 'text-sm')}>
          {title}
        </h3>
        {subtitle ? (
          <p className="mt-0.5 text-[11px] leading-5 text-[var(--text-muted)]">{subtitle}</p>
        ) : null}
      </header>
      <dl className={cn('grid gap-x-4 gap-y-1', compact ? 'grid-cols-1 sm:grid-cols-2' : 'gap-x-5 sm:grid-cols-2')}>
        {stats.map((s) => (
          <div
            key={s.label}
            className={cn(
              'flex min-w-0 items-baseline justify-between gap-3 border-b border-[var(--border)]/70 px-1 py-2 last:border-b-0',
              s.emphasize &&
                'border-s-2 border-s-[var(--accent)] bg-[var(--accent-soft)]/40 ps-3 sm:col-span-2'
            )}
          >
            <dt className="min-w-0 text-[11px] text-[var(--text-muted)]">{s.label}</dt>
            <dd
              className={cn(
                'shrink-0 text-end text-sm font-semibold tabular-nums',
                s.emphasize ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]',
                s.tone === 'success' && 'text-[var(--success)]',
                s.tone === 'warning' && 'text-[var(--warning)]',
                s.tone === 'danger' && 'text-[var(--danger)]',
                s.tone === 'accent' && 'text-[var(--accent)]'
              )}
            >
              {s.value}
            </dd>
          </div>
        ))}
      </dl>
      {footer ? <div className="mt-3 border-t border-[var(--border)] pt-3">{footer}</div> : null}
    </section>
  );
}

export function moneyStat(
  label: string,
  amount: number,
  currency = 'USD',
  opts?: Partial<ContextStat>
): ContextStat {
  return {
    label,
    value: formatCurrency(amount, currency),
    ...opts,
  };
}

export function qtyStat(label: string, qty: number, unit?: string, opts?: Partial<ContextStat>): ContextStat {
  return {
    label,
    value: unit ? `${formatNumber(qty, 1)} ${unit}` : formatNumber(qty, 1),
    ...opts,
  };
}

export function useContextLabels() {
  const { tx } = useI18n();
  return { tx };
}
