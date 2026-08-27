'use client';

import Link from 'next/link';
import type { QuickAccessItem } from '@/lib/quick-access/catalog';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

export function QuickAccessGrid({
  items,
  columns = 8,
  className,
}: {
  items: QuickAccessItem[];
  columns?: 4 | 8;
  className?: string;
}) {
  const { locale } = useI18n();
  const row1 = items.slice(0, columns);
  const row2 = items.slice(columns, columns * 2);

  const renderRow = (row: QuickAccessItem[], key: string) => (
    <div
      key={key}
      className={cn(
        'grid gap-2',
        columns === 8
          ? 'grid-cols-4 sm:grid-cols-4 md:grid-cols-8'
          : 'grid-cols-4'
      )}
    >
      {row.map((q) => {
        const Icon = q.icon;
        return (
          <Link
            key={q.id}
            href={q.href}
            className="group flex flex-col items-center gap-2 rounded-[var(--radius-control)] px-1 py-2 text-center transition hover:bg-[var(--surface-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <span
              className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] text-white transition group-hover:scale-[1.03]"
              style={{ background: q.color }}
            >
              <Icon className="h-5 w-5" strokeWidth={1.7} />
            </span>
            <span className="text-[10px] font-semibold leading-tight text-[var(--text-secondary)]">
              {locale === 'en' ? q.en : q.fa}
            </span>
          </Link>
        );
      })}
      {row.length < columns
        ? Array.from({ length: columns - row.length }).map((_, i) => (
            <div key={`pad-${key}-${i}`} className="hidden md:block" aria-hidden />
          ))
        : null}
    </div>
  );

  return (
    <div className={cn('space-y-2', className)}>
      {renderRow(row1, 'r1')}
      {row2.length ? renderRow(row2, 'r2') : null}
    </div>
  );
}
