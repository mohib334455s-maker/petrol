'use client';

import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/store';

type Props = {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  minRows?: number;
  maxRows?: number;
  id?: string;
  disabled?: boolean;
};

export function AutoGrowTextarea({
  value,
  onChange,
  placeholder,
  className,
  minRows = 2,
  maxRows = 16,
  id,
  disabled,
}: Props) {
  const { tx } = useI18n();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    el.style.height = 'auto';
    const line = 24;
    const max = line * maxRows;
    const min = line * minRows;
    el.style.height = `${Math.min(max, Math.max(min, el.scrollHeight))}px`;
  }, [value, minRows, maxRows, expanded]);

  if (expanded) {
    return (
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[var(--text-primary)]/50 p-4">
        <div className="flex h-[90vh] w-full max-w-3xl flex-col rounded-[var(--radius-card)] bg-[var(--surface-elevated)] shadow-[var(--shadow-modal)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {tx('ویرایشگر متن', 'Text editor')}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setExpanded(false)}
              aria-label={tx('کوچک‌کردن ویرایشگر', 'Minimize editor')}
            >
              <Minimize2 className="h-4 w-4" />
            </Button>
          </div>
          <textarea
            id={id}
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="min-h-0 flex-1 resize-none border-0 bg-transparent p-4 text-sm text-[var(--text-primary)] outline-none"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <textarea
        ref={ref}
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={minRows}
        className={cn(
          'w-full resize-none rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 pe-10 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--focus-ring)]',
          className
        )}
      />
      <button
        type="button"
        className="absolute end-2 top-2 rounded-[var(--radius-control)] p-1 text-[var(--text-muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
        onClick={() => setExpanded(true)}
        title={tx('تمام‌صفحه', 'Full screen')}
        aria-label={tx('بازکردن ویرایشگر تمام‌صفحه', 'Open full-screen editor')}
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
