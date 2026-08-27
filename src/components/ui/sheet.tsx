'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  side?: 'start' | 'end' | 'top' | 'bottom';
  closeLabel?: string;
  className?: string;
}

export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  side = 'end',
  closeLabel = 'Close',
  className,
}: SheetProps) {
  React.useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open, onClose]);

  if (!open) return null;

  const placement = {
    start: 'inset-y-0 start-0 w-[min(90vw,26rem)] border-e',
    end: 'inset-y-0 end-0 w-[min(90vw,26rem)] border-s',
    top: 'inset-x-0 top-0 max-h-[85vh] border-b',
    bottom: 'inset-x-0 bottom-0 max-h-[85vh] border-t',
  }[side];

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label={closeLabel}
        className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        className={cn(
          'absolute flex max-h-full flex-col border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-[var(--shadow-modal)]',
          (side === 'top' || side === 'bottom') && 'rounded-[var(--radius-card)]',
          placement,
          className
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-4">
          <div className="min-w-0">
            {title ? <h2 className="text-base font-semibold">{title}</h2> : null}
            {description ? <p className="mt-1 text-sm text-[var(--text-muted)]">{description}</p> : null}
          </div>
          <Button type="button" size="icon" variant="ghost" onClick={onClose} aria-label={closeLabel}>
            <X className="h-4 w-4" />
          </Button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        {footer ? (
          <footer className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4">
            {footer}
          </footer>
        ) : null}
      </section>
    </div>
  );
}

export const Drawer = Sheet;
export type DrawerProps = SheetProps;
