'use client';

import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

export type FlowStep = {
  href: string;
  labelFa: string;
  labelEn: string;
  active?: boolean;
};

export function FlowLinks({ steps, className }: { steps: FlowStep[]; className?: string }) {
  const { locale, tx } = useI18n();
  return (
    <nav
      className={cn(
        'flex flex-wrap items-center gap-0.5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs',
        className
      )}
      aria-label={tx('مسیر عملیات', 'Process flow')}
    >
      {steps.map((s, i) => (
        <span key={s.href + s.labelFa} className="inline-flex items-center gap-0.5">
          {i > 0 ? (
            <ChevronLeft className="h-3 w-3 text-[var(--text-muted)] opacity-60" />
          ) : null}
          <Link
            href={s.href}
            className={cn(
              'rounded-lg px-2 py-1 font-medium transition',
              s.active
                ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                : 'text-[var(--text-muted)] hover:bg-[var(--card-bg)] hover:text-[var(--accent)]'
            )}
          >
            {locale === 'en' ? s.labelEn : s.labelFa}
          </Link>
        </span>
      ))}
    </nav>
  );
}

/** Normal / ad-hoc purchase only — contracts use Contract → Invoice → Payment */
export const PURCHASE_FLOW_STEPS: FlowStep[] = [
  { href: '/dashboard/purchases', labelFa: 'سفارش خرید', labelEn: 'Purchase order' },
  { href: '/dashboard/purchases/company', labelFa: 'دریافت خرید', labelEn: 'Goods receipt' },
  { href: '/dashboard/purchases/invoices', labelFa: 'بل خرید', labelEn: 'Purchase invoice' },
  { href: '/dashboard/warehouses', labelFa: 'موجودی', labelEn: 'Inventory' },
];

export const CONTRACT_IMPORT_FLOW_STEPS: FlowStep[] = [
  { href: '/dashboard/contracts', labelFa: 'قرارداد', labelEn: 'Contract' },
  { href: '/dashboard/parties', labelFa: 'پارتی', labelEn: 'Party' },
  { href: '/dashboard/wagons', labelFa: 'واگن', labelEn: 'Wagon' },
  { href: '/dashboard/wagons/unload', labelFa: 'تخلیه', labelEn: 'Unload' },
  { href: '/dashboard/warehouses', labelFa: 'موجودی', labelEn: 'Stock' },
];
