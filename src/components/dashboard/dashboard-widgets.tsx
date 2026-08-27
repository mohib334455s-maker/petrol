'use client';

import Link from 'next/link';
import {
  ClipboardList,
  PackagePlus,
  Receipt,
  Ship,
} from 'lucide-react';
import { QUICK_ACCESS_ITEMS } from '@/components/layout/quick-access-menu';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

/** @deprecated Prefer QuickAccessMenu in header — kept for rare embeds. */
export function DashboardQuickAccess({ className }: { className?: string }) {
  const { locale, tx } = useI18n();

  return (
    <div className={cn('dash-glass rounded-[var(--radius-card)] p-5', className)}>
      <div className="flex items-end justify-between gap-2">
        <h3 className="text-base font-extrabold text-[var(--ink)]">
          {tx('دسترسی سریع', 'Quick access')}
        </h3>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-7">
        {QUICK_ACCESS_ITEMS.map((a) => {
          const Icon = a.icon;
          return (
            <Link
              key={a.href}
              href={a.href}
              className="group flex flex-col items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card-muted)] px-2 py-3.5 text-center transition hover:-translate-y-0.5 hover:border-[var(--accent)]/60 hover:bg-[var(--card-bg)] hover:shadow-md"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/20 transition group-hover:bg-[var(--surface-secondary)]">
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <span className="text-[11px] font-bold leading-4 text-[var(--ink)]">
                {locale === 'en' ? a.en : a.fa}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function TodayOpsCard({
  receipts,
  payments,
  sales,
  deliveries,
  className,
}: {
  receipts: number;
  payments: number;
  sales: number;
  deliveries: number;
  className?: string;
}) {
  const { tx } = useI18n();
  const cells = [
    { label: tx('دریافت مشتری', 'Customer receipts'), value: receipts, icon: PackagePlus },
    { label: tx('پرداخت تأمین', 'Supplier payments'), value: payments, icon: Receipt },
    { label: tx('فروش امروز', "Today's sales"), value: sales, icon: ClipboardList },
    { label: tx('تحویل امروز', "Today's deliveries"), value: deliveries, icon: Ship },
  ];

  return (
    <div className={cn('dash-glass rounded-[var(--radius-card)] p-5', className)}>
      <h3 className="text-base font-extrabold text-[var(--ink)]">
        {tx('خلاصه عملیات امروز', "Today's operations")}
      </h3>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {cells.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-2xl border border-[var(--border)] bg-[var(--card-muted)] p-3.5 transition hover:border-[var(--accent)]/40"
            >
              <div className="flex items-center gap-2 text-[var(--accent)]">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)]">
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">{c.label}</span>
              </div>
              <p className="mt-2.5 text-2xl font-extrabold num text-[var(--ink)]">{c.value}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
