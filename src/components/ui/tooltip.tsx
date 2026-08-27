import * as React from 'react';
import { cn } from '@/lib/utils';

export function Tooltip({
  content,
  children,
  side = 'top',
  className,
}: {
  content: React.ReactNode;
  children: React.ReactNode;
  side?: 'top' | 'bottom';
  className?: string;
}) {
  return (
    <span className="group/tooltip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute start-1/2 z-50 w-max max-w-64 -translate-x-1/2 rounded-[var(--radius-control)] bg-[var(--text-primary)] px-2.5 py-1.5 text-xs text-[var(--text-inverse)] opacity-0 shadow-[var(--shadow-popover)] transition-opacity group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100',
          side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2',
          className
        )}
      >
        {content}
      </span>
    </span>
  );
}
