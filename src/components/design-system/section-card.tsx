'use client';

import { cn } from '@/lib/utils';

export function SectionCard({
  title,
  action,
  children,
  className,
  padding = 'default',
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  padding?: 'default' | 'none';
}) {
  return (
    <section
      className={cn(
        'rounded-[var(--card-radius)] border border-[var(--border)] bg-[var(--card-bg)] shadow-[var(--card-shadow)]',
        padding === 'default' && 'p-4 sm:p-5',
        className
      )}
    >
      {title ? (
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="type-section-title">{title}</h3>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}
