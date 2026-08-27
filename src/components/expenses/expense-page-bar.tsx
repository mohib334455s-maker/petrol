'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/store';
import { balanceClass, cn, formatCurrency } from '@/lib/utils';

export function ExpensePageBar({
  title,
  balance,
  backHref = '/dashboard/finance/expenses',
  backLabel,
  actions,
}: {
  title: string;
  balance: number;
  backHref?: string;
  backLabel?: string;
  actions?: React.ReactNode;
}) {
  const { tx } = useI18n();

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-[var(--card-shadow)]">
      <div className="flex flex-col gap-3 bg-[var(--accent)] px-4 py-3 text-[var(--accent-foreground)] sm:flex-row sm:items-center sm:justify-between">
        <Link href={backHref}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="border-transparent bg-[var(--accent-foreground)]/15 text-[var(--accent-foreground)] hover:bg-[var(--accent-foreground)]/25"
          >
            <ArrowLeft className="me-2 h-4 w-4 rtl:rotate-180" />
            {backLabel ?? tx('فهرست عمومی', 'All expenses')}
          </Button>
        </Link>
        <h1 className="text-center text-base font-bold sm:text-lg">{title}</h1>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {actions}
          <div className="rounded-lg bg-[var(--accent-foreground)]/10 px-3 py-1.5 text-sm">
            <span className="me-2 opacity-80">{tx('بیلانس', 'Balance')}</span>
            <span className="num font-extrabold">
              {formatCurrency(balance)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ExpenseBalanceLink({
  href,
  amount,
  empty = false,
}: {
  href: string;
  amount: number;
  empty?: boolean;
}) {
  if (empty || amount === 0) {
    return (
      <Link href={href} className="num text-[var(--brand)] hover:underline">
        -
      </Link>
    );
  }
  return (
    <Link href={href} className={cn('num font-semibold hover:underline', balanceClass(amount))}>
      {formatCurrency(amount)}
    </Link>
  );
}
