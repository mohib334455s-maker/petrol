import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'muted';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex min-h-5 items-center rounded-[var(--radius-pill)] px-2 py-0.5 text-xs font-medium leading-none',
        {
          'bg-[var(--info-soft)] text-[var(--info)]': variant === 'default',
          'bg-[var(--success-soft)] text-[var(--success)]': variant === 'success',
          'bg-[var(--warning-soft)] text-[var(--warning)]': variant === 'warning',
          'bg-[var(--danger-soft)] text-[var(--danger)]': variant === 'danger',
          'bg-[var(--accent-soft)] text-[var(--accent)]': variant === 'info',
          'bg-[var(--surface-secondary)] text-[var(--text-secondary)]': variant === 'muted',
        },
        className
      )}
      {...props}
    />
  );
}
