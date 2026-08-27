import * as React from 'react';
import { cn } from '@/lib/utils';

export function SettingsDetailShell({
  title,
  description,
  actions,
  navigation,
  children,
  footer,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  navigation?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--card-bg)] shadow-[var(--shadow-card)]',
        className
      )}
    >
      <header className="flex flex-col gap-3 border-b border-[var(--border-subtle)] px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:px-5">
        <div className="min-w-0 flex-1 basis-full sm:basis-0">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
          {description ? (
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            {actions}
          </div>
        ) : null}
      </header>
      <div className={cn('grid', navigation && 'lg:grid-cols-[14rem_minmax(0,1fr)]')}>
        {navigation ? (
          <aside className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 lg:border-b-0 lg:border-e">
            {navigation}
          </aside>
        ) : null}
        <div className="min-w-0 p-4 sm:p-5">{children}</div>
      </div>
      {footer ? (
        <footer className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-4 py-3 sm:px-5">
          {footer}
        </footer>
      ) : null}
    </section>
  );
}
