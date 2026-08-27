'use client';

import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

/** Deep-link to journal filtered by related document. */
export function ViewAccountingEntryButton({
  href,
  label,
  className,
}: {
  href: string;
  label?: string;
  className?: string;
}) {
  const { tx } = useI18n();
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--card-bg)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]',
        className
      )}
    >
      <ExternalLink className="h-3.5 w-3.5" />
      {label || tx('مشاهده ثبت حسابداری', 'View Accounting Entry')}
    </Link>
  );
}

export function journalHrefFor(links: {
  purchaseInvoiceId?: number;
  saleOrderId?: number;
  expenseId?: number;
  exchangeTxnId?: number;
  contractPaymentId?: number;
  warehouseCashId?: number;
}) {
  const params = new URLSearchParams();
  if (links.purchaseInvoiceId) params.set('purchaseInvoiceId', String(links.purchaseInvoiceId));
  if (links.saleOrderId) params.set('saleOrderId', String(links.saleOrderId));
  if (links.expenseId) params.set('expenseId', String(links.expenseId));
  if (links.exchangeTxnId) params.set('exchangeTxnId', String(links.exchangeTxnId));
  if (links.contractPaymentId) params.set('contractPaymentId', String(links.contractPaymentId));
  if (links.warehouseCashId) params.set('warehouseCashId', String(links.warehouseCashId));
  const q = params.toString();
  return q ? `/dashboard/journal?${q}` : '/dashboard/journal';
}
