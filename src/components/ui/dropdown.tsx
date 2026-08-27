'use client';

import * as React from 'react';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export function Dropdown({
  trigger,
  children,
  align = 'end',
  className,
}: {
  trigger: React.ReactNode;
  children: React.ReactNode;
  align?: 'start' | 'end';
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  return (
    <div ref={rootRef} className={cn('relative inline-flex', className)}>
      <span onClick={() => setOpen((value) => !value)}>{trigger}</span>
      {open ? (
        <div
          role="menu"
          className={cn(
            'absolute top-full z-50 mt-1 min-w-40 overflow-hidden rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-elevated)] p-1 shadow-[var(--shadow-popover)]',
            align === 'end' ? 'end-0' : 'start-0'
          )}
          onClick={() => setOpen(false)}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function DropdownItem({
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      role="menuitem"
      className={cn(
        'flex min-h-9 w-full items-center gap-2 rounded-[calc(var(--radius-control)-0.2rem)] px-3 py-2 text-start text-sm text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:pointer-events-none disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
}

export function DropdownSeparator({ className }: { className?: string }) {
  return <div className={cn('my-1 h-px bg-[var(--border-subtle)]', className)} />;
}

export function ActionsMenu({
  children,
  label = 'Actions',
}: {
  children: React.ReactNode;
  label?: string;
}) {
  return (
    <Dropdown
      trigger={
        <Button type="button" size="icon" variant="ghost" aria-label={label}>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      }
    >
      {children}
    </Dropdown>
  );
}
