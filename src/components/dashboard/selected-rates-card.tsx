'use client';

import Link from 'next/link';
import { TrendingUp } from 'lucide-react';
import { CurrencyFlag, type FlagId } from '@/components/dashboard/currency-flag';
import { useI18n } from '@/lib/i18n/store';
import { cn, formatNumber } from '@/lib/utils';

type RateRow = {
  pair: string;
  rate: number;
  changePct: number;
  flag: FlagId;
};

const RATES: RateRow[] = [
  { pair: 'USD / AED', rate: 3.6725, changePct: 0.02, flag: 'aed' },
  { pair: 'USD / EUR', rate: 0.9142, changePct: -0.01, flag: 'eur' },
  { pair: 'USD / TRY', rate: 34.182, changePct: 0.15, flag: 'try' },
  { pair: 'USD / CNY', rate: 7.245, changePct: -0.03, flag: 'cny' },
];

export function SelectedRatesCard({ className }: { className?: string }) {
  const { tx } = useI18n();

  return (
    <div className={cn('dash-glass flex h-full flex-col rounded-[var(--radius-card)] p-5', className)}>
      <h3 className="text-base font-extrabold text-[var(--ink)]">
        {tx('نرخ‌های منتخب', 'Selected rates')}
      </h3>

      <ul className="mt-4 flex flex-1 flex-col justify-between gap-1">
        {RATES.map((row) => {
          const up = row.changePct >= 0;
          return (
            <li
              key={row.pair}
              className="flex items-center gap-3 rounded-xl px-1 py-2.5 transition hover:bg-[var(--brand-soft)]"
            >
              <CurrencyFlag id={row.flag} className="h-9 w-9" />
              <span className="min-w-0 flex-1 text-sm font-semibold text-[var(--muted)] num">
                {row.pair}
              </span>
              <span className="text-sm font-extrabold num text-[var(--ink)]">
                {formatNumber(row.rate, 4)}
              </span>
              <span
                className={cn(
                  'w-14 text-end text-xs font-bold num',
                  up ? 'text-emerald-500' : 'text-rose-500'
                )}
              >
                {up ? '+' : ''}
                {formatNumber(row.changePct, 2)}%
              </span>
            </li>
          );
        })}
      </ul>

      <Link
        href="/dashboard/exchange"
        className="mt-3 inline-flex items-center justify-center gap-1.5 pt-2 text-sm font-bold text-[var(--brand)] hover:underline"
      >
        <TrendingUp className="h-3.5 w-3.5" />
        {tx('مشاهده همه نرخ‌ها', 'View all rates')}
      </Link>
    </div>
  );
}
