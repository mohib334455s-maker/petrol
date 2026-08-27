import * as React from 'react';
import { cn } from '@/lib/utils';

export function DataTableShell({
  toolbar,
  children,
  footer,
  className,
  tableClassName,
}: {
  toolbar?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  tableClassName?: string;
}) {
  return (
    <section
      className={cn(
        'min-w-0 overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--card-bg)] shadow-[var(--shadow-card)]',
        className
      )}
    >
      {toolbar ? <div className="border-b border-[var(--border-subtle)] p-3 sm:p-4">{toolbar}</div> : null}
      <div className={cn('w-full overflow-x-auto', tableClassName)}>{children}</div>
      {footer ? (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2.5 sm:px-4">
          {footer}
        </div>
      ) : null}
    </section>
  );
}
