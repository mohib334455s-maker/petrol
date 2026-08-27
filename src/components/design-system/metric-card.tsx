'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function MetricCard({
  title,
  value,
  delta,
  positive,
  icon: Icon,
  color,
  href,
  className,
}: {
  title: string;
  value: string;
  delta?: string;
  positive?: boolean;
  icon: LucideIcon;
  color: string;
  href?: string;
  className?: string;
}) {
  const inner = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="type-card-label truncate">{title}</p>
          <p className="type-value mt-2 num sm:text-[var(--type-value-lg)]">{value}</p>
          {delta ? (
            <p
              className={cn(
                'mt-1.5 inline-flex items-center gap-0.5 text-[11px] font-semibold',
                positive === false ? 'text-[var(--danger)]' : 'text-[var(--success)]'
              )}
            >
              {positive === false ? (
                <ArrowDownLeft className="h-3 w-3" />
              ) : (
                <ArrowUpRight className="h-3 w-3" />
              )}
              {delta}
            </p>
          ) : (
            <span className="mt-1.5 block h-[18px]" aria-hidden />
          )}
        </div>
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-white"
          style={{ backgroundColor: color }}
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </span>
      </div>
    </>
  );

  const boxClass = cn(
    'flex min-h-[118px] flex-col rounded-[var(--card-radius)] border border-[var(--border)] bg-[var(--card-bg)] p-4 shadow-[var(--card-shadow)] transition',
    href && 'hover:border-[var(--accent)]/30 hover:bg-[var(--surface-secondary)]',
    className
  );

  if (href) {
    return (
      <Link href={href} className={boxClass}>
        {inner}
      </Link>
    );
  }
  return <div className={boxClass}>{inner}</div>;
}
