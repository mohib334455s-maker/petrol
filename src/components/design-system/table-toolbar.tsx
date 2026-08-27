'use client';

import { cn } from '@/lib/utils';

/** Standard list/table toolbar — title, count, search, filters, actions. */
export function TableToolbar({
  title,
  count,
  search,
  filters,
  columns,
  exportSlot,
  primaryAction,
  className,
}: {
  title?: string;
  count?: number;
  search?: React.ReactNode;
  filters?: React.ReactNode;
  columns?: React.ReactNode;
  exportSlot?: React.ReactNode;
  primaryAction?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:flex-wrap sm:items-center',
        className
      )}
    >
      <div className="min-w-0 flex-1">
        {title ? (
          <h2 className="type-section-title">
            {title}
            {count != null ? (
              <span className="ms-2 text-xs font-normal text-[var(--text-muted)]">({count})</span>
            ) : null}
          </h2>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
        {search}
        {filters}
        {columns}
        {exportSlot}
        {primaryAction}
      </div>
    </div>
  );
}
