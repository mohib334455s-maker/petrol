'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronsUpDown, Search, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

export type SearchableOption = {
  value: string;
  label: string;
  keywords?: string;
};

type Props = {
  value: string;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  searchThreshold?: number;
  className?: string;
  disabled?: boolean;
};

/**
 * Plain select when options ≤ threshold; searchable dropdown when more.
 */
export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder,
  searchThreshold = 10,
  className,
  disabled,
}: Props) {
  const { tx } = useI18n();
  const emptyLabel = placeholder ?? tx('انتخاب…', 'Select…');
  const searchable = options.length > searchThreshold;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    if (!q.trim()) return options;
    const needle = q.trim().toLowerCase();
    return options.filter((o) =>
      `${o.label} ${o.keywords || ''} ${o.value}`.toLowerCase().includes(needle)
    );
  }, [options, q]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  useEffect(() => {
    if (open && searchable) {
      queueMicrotask(() => inputRef.current?.focus());
    }
  }, [open, searchable]);

  const fieldCls =
    'h-11 w-full rounded-[var(--radius-control)] border border-[var(--input-border)] bg-[var(--input-bg)] px-3.5 text-[13px] leading-normal text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--focus-ring)]';

  if (!searchable) {
    return (
      <select
        disabled={disabled}
        className={cn(fieldCls, className)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{emptyLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex items-center justify-between gap-2 text-start',
          fieldCls,
          !selected && 'text-[var(--input-placeholder)]'
        )}
      >
        <span className="truncate">{selected?.label || emptyLabel}</span>
        <span className="flex shrink-0 items-center gap-1 text-[var(--text-muted)]">
          {value ? (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="rounded p-0.5 hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : null}
          <ChevronsUpDown className="h-4 w-4" />
        </span>
      </button>

      {open ? (
        <div className="absolute z-40 mt-1.5 w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--elevated-shadow)]">
          <div className="relative border-b border-[var(--border-subtle)] p-2">
            <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tx('جستجو…', 'Search…')}
              className="h-9 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] pe-3 ps-9 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--input-placeholder)] focus:border-[var(--accent)]"
            />
          </div>
          <ul className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-3 text-center text-xs text-[var(--text-muted)]">
                {tx('موردی یافت نشد', 'No matches')}
              </li>
            ) : (
              filtered.map((o) => {
                const on = o.value === value;
                return (
                  <li key={o.value}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(o.value);
                        setOpen(false);
                        setQ('');
                      }}
                      className={cn(
                        'flex w-full items-center gap-2 px-3 py-2 text-start text-sm transition',
                        on
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--table-row-hover)]'
                      )}
                    >
                      <Check
                        className={cn('h-3.5 w-3.5 shrink-0', on ? 'opacity-100' : 'opacity-0')}
                      />
                      <span className="truncate">{o.label}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
