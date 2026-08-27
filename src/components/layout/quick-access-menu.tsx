'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  BookOpen,
  FilePlus2,
  PackagePlus,
  Receipt,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

/** Order: Journal first, then ops shortcuts. */
export const QUICK_ACCESS_ITEMS = [
  {
    href: '/dashboard/journal',
    icon: BookOpen,
    fa: 'روزنامچه',
    en: 'Journal',
  },
  {
    href: '/dashboard/contracts/new',
    icon: FilePlus2,
    fa: 'قرارداد جدید',
    en: 'New contract',
  },
  {
    href: '/dashboard/purchases?new=1',
    icon: PackagePlus,
    fa: 'درخواست خرید',
    en: 'Purchase request',
  },
  {
    href: '/dashboard/parties?new=1',
    icon: Users,
    fa: 'پارتی جدید',
    en: 'New party',
  },
  {
    href: '/dashboard/sales/invoices?new=1',
    icon: Receipt,
    fa: 'بل فروش',
    en: 'Sales invoice',
  },
  {
    href: '/dashboard/finance/cash',
    icon: Wallet,
    fa: 'تسویه و پرداخت',
    en: 'Settlements',
  },
  {
    href: '/dashboard/reports',
    icon: BarChart3,
    fa: 'گزارش تحلیلی',
    en: 'Analytics',
  },
] as const;

export function QuickAccessMenu({
  iconClassName,
}: {
  iconClassName?: string;
}) {
  const { locale, tx } = useI18n();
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

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className={cn(iconClassName)}
        title={tx('دسترسی سریع', 'Quick access')}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        <Zap className="h-4 w-4" strokeWidth={1.75} />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute end-0 top-[calc(100%+0.5rem)] z-50 w-[min(100vw-1.5rem,17rem)] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]"
        >
          <div className="border-b border-[var(--border-subtle)] px-3.5 py-2.5">
            <p className="text-xs font-extrabold text-[var(--text-primary)]">
              {tx('دسترسی سریع', 'Quick access')}
            </p>
          </div>
          <ul className="max-h-[70vh] overflow-y-auto p-1.5">
            {QUICK_ACCESS_ITEMS.map((a) => {
              const Icon = a.icon;
              return (
                <li key={a.href}>
                  <Link
                    href={a.href}
                    role="menuitem"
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
    </div>
  );
}
