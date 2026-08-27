import type { TransactionStatus } from '@/lib/transactions/types';
import type { Locale } from '@/lib/i18n/messages';

const TXN_STATUS: Record<
  TransactionStatus,
  { fa: string; en: string; tone: string }
> = {
  draft: { fa: 'پیش‌نویس', en: 'Draft', tone: 'text-[var(--text-muted)]' },
  pending_approval: {
    fa: 'در انتظار تایید',
    en: 'Pending approval',
    tone: 'text-[var(--warning)]',
  },
  posted: { fa: 'ثبت‌شده', en: 'Posted', tone: 'text-[var(--success)]' },
  reversed: { fa: 'برگشت‌خورده', en: 'Reversed', tone: 'text-[var(--danger)]' },
  voided: { fa: 'باطل', en: 'Voided', tone: 'text-[var(--text-muted)]' },
};

export function txnStatusLabel(status: string | undefined, locale: Locale = 'fa'): string {
  const key = (status || 'posted') as TransactionStatus;
  const row = TXN_STATUS[key];
  if (!row) return status || '—';
  return locale === 'en' ? row.en : row.fa;
}

export function txnStatusTone(status: string | undefined): string {
  const key = (status || 'posted') as TransactionStatus;
  return TXN_STATUS[key]?.tone || 'text-[var(--text-secondary)]';
}
