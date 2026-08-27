'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Zap, X } from 'lucide-react';
import { QUICK_ACCESS_ITEMS } from '@/components/layout/quick-access-menu';
import { useI18n, useUiStore } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

/** Bottom-center quick access — shown when Settings placement = bottom. */
export function BottomQuickAccess() {
  const { locale, tx } = useI18n();
  const placement = useUiStore((s) => s.quickAccessPlacement);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (placement !== 'bottom') return null;

  return (
    <div
      ref={rootRef}
      className="pointer-events-none fixed bottom-6 start-1/2 z-40 -translate-x-1/2"
    >
      <div className="pointer-events-auto relative flex flex-col items-center">
        {open ? (
          <div className="mb-3 w-64 origin-bottom animate-fade-in overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
              <p className="text-xs font-extrabold text-[var(--text-primary)]">
                {tx('دسترسی سریع', 'Quick access')}
              </p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={tx('بستن', 'Close')}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--surface-secondary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <ul className="max-h-[60vh] overflow-y-auto p-1.5">
              {QUICK_ACCESS_ITEMS.map((a) => {
                const Icon = a.icon;
                return (
                  <li key={a.href}>
                    <Link
                      href={a.href}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition hover:bg-[var(--table-row-hover)]"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                        <Icon className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {locale === 'en' ? a.en : a.fa}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            'inline-flex h-12 w-12 items-center justify-center rounded-lg border border-[var(--border)] transition',
            open
              ? 'bg-[var(--text-primary)] text-[var(--text-inverse)]'
              : 'bg-[var(--accent)] text-[var(--accent-foreground)]'
          )}
          title={tx('دسترسی سریع', 'Quick access')}
        >
          {open ? <X className="h-5 w-5" /> : <Zap className="h-5 w-5" strokeWidth={1.8} />}
        </button>
      </div>
    </div>
  );
}
