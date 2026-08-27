'use client';

import * as React from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export type ToastTone = 'default' | 'success' | 'danger';

export function Toast({
  title,
  description,
  tone = 'default',
  onClose,
  closeLabel = 'Close',
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  tone?: ToastTone;
  onClose?: () => void;
  closeLabel?: string;
  className?: string;
}) {
  const Icon = tone === 'success' ? CheckCircle2 : Info;
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-[var(--text-primary)] shadow-[var(--shadow-popover)]',
        tone === 'danger' && 'border-[var(--danger)]/30',
        className
      )}
    >
      <Icon
        className={cn(
          'mt-0.5 h-5 w-5 shrink-0 text-[var(--info)]',
          tone === 'success' && 'text-[var(--success)]',
          tone === 'danger' && 'text-[var(--danger)]'
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        {description ? <p className="mt-0.5 text-xs text-[var(--text-muted)]">{description}</p> : null}
      </div>
      {onClose ? (
        <Button type="button" size="icon" variant="ghost" onClick={onClose} aria-label={closeLabel}>
          <X className="h-4 w-4" />
        </Button>
      ) : null}
    </div>
  );
}

export function ToastViewport({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-end gap-2 [&>*]:pointer-events-auto sm:start-auto sm:w-96',
        className
      )}
      {...props}
    />
  );
}
