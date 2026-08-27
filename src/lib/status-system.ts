/**
 * Central status system — one source of truth for workflow labels/colors.
 */

export type StatusTone = 'slate' | 'amber' | 'sky' | 'teal' | 'violet' | 'emerald' | 'rose' | 'orange';

export type StatusDef = {
  key: string;
  fa: string;
  en: string;
  tone: StatusTone;
  order: number;
  final: boolean;
};

function def(
  key: string,
  fa: string,
  en: string,
  tone: StatusTone,
  order: number,
  final = false
): StatusDef {
  return { key, fa, en, tone, order, final };
}

export const STATUS_CATALOG = {
  contract: [
    def('draft', 'پیش‌نویس', 'Draft', 'slate', 10),
    def('approved', 'تاییدشده', 'Approved', 'sky', 20),
    def('active', 'فعال', 'Active', 'teal', 30),
    def('partially_received', 'نیمه‌رسیده', 'Partially received', 'violet', 40),
    def('fully_received', 'کاملاً رسیده', 'Fully received', 'emerald', 50),
    def('financially_open', 'مالی باز', 'Financially open', 'amber', 60),
    def('completed', 'تکمیل‌شده', 'Completed', 'emerald', 90, true),
    def('suspended', 'معلق', 'Suspended', 'orange', 95),
    def('cancelled', 'لغوشده', 'Cancelled', 'rose', 99, true),
  ],
  party: [
    def('draft', 'پیش‌نویس', 'Draft', 'slate', 10),
    def('scheduled', 'زمان‌بندی', 'Scheduled', 'sky', 20),
    def('loading_at_origin', 'بارگیری مبدأ', 'Loading at origin', 'amber', 30),
    def('in_transit', 'در راه', 'In transit', 'teal', 40),
    def('at_border', 'در مرز', 'At border', 'violet', 50),
    def('arrived', 'رسیده', 'Arrived', 'sky', 60),
    def('unloading', 'در حال تخلیه', 'Unloading', 'orange', 70),
    def('unloaded', 'تخلیه‌شده', 'Unloaded', 'teal', 80),
    def('stocked', 'در ذخیره', 'Stocked', 'emerald', 85),
    def('partially_sold', 'نیمه‌فروش', 'Partially sold', 'violet', 90),
    def('completed', 'تکمیل', 'Completed', 'emerald', 95, true),
    def('delayed', 'تأخیر', 'Delayed', 'amber', 96),
    def('held', 'متوقف', 'Held', 'orange', 97),
    def('cancelled', 'لغو', 'Cancelled', 'rose', 99, true),
  ],
  wagon: [
    def('planned', 'برنامه', 'Planned', 'slate', 10),
    def('loaded', 'بارگیری', 'Loaded', 'amber', 20),
    def('departed', 'حرکت', 'Departed', 'sky', 30),
    def('in_transit', 'در راه', 'In transit', 'teal', 40),
    def('at_border', 'مرز', 'At border', 'violet', 50),
    def('customs', 'گمرک', 'Customs', 'orange', 55),
    def('released', 'آزاد', 'Released', 'sky', 60),
    def('arrived', 'رسیده', 'Arrived', 'teal', 70),
    def('waiting_unload', 'منتظر تخلیه', 'Waiting unload', 'amber', 75),
    def('unloading', 'تخلیه', 'Unloading', 'orange', 80),
    def('unloaded', 'تخلیه‌شده', 'Unloaded', 'emerald', 85),
    def('closed', 'بسته', 'Closed', 'emerald', 90, true),
    def('delayed', 'تأخیر', 'Delayed', 'amber', 96),
    def('damaged', 'آسیب', 'Damaged', 'rose', 97),
    def('held', 'متوقف', 'Held', 'orange', 98),
    def('missing_document', 'نقص سند', 'Missing document', 'rose', 98),
    def('cancelled', 'لغو', 'Cancelled', 'rose', 99, true),
  ],
  purchase: [
    def('pending', 'در انتظار', 'Pending', 'amber', 10),
    def('approved', 'تایید', 'Approved', 'sky', 20),
    def('completed', 'تکمیل', 'Completed', 'emerald', 90, true),
    def('cancelled', 'لغو', 'Cancelled', 'rose', 99, true),
  ],
  sale: [
    def('draft', 'پیش‌نویس', 'Draft', 'slate', 10),
    def('confirmed', 'تایید', 'Confirmed', 'sky', 20),
    def('partially_delivered', 'نیمه‌بارگیری', 'Partially delivered', 'violet', 40),
    def('delivered', 'تحویل‌شده', 'Delivered', 'emerald', 80, true),
    def('cancelled', 'لغو', 'Cancelled', 'rose', 99, true),
  ],
  delivery: [
    def('draft', 'پیش‌نویس', 'Draft', 'slate', 10),
    def('dispatched', 'ارسال', 'Dispatched', 'sky', 30),
    def('delivered', 'تحویل', 'Delivered', 'emerald', 90, true),
    def('cancelled', 'لغو', 'Cancelled', 'rose', 99, true),
  ],
  transfer: [
    def('draft', 'پیش‌نویس', 'Draft', 'slate', 10),
    def('dispatched', 'ارسال‌شده', 'Dispatched', 'sky', 30),
    def('in_transit', 'در راه', 'In transit', 'teal', 50),
    def('received', 'دریافت‌شده', 'Received', 'emerald', 90, true),
    def('cancelled', 'لغو', 'Cancelled', 'rose', 99, true),
  ],
  approval: [
    def('pending_approval', 'منتظر تایید', 'Pending approval', 'amber', 10),
    def('approved', 'تاییدشده', 'Approved', 'emerald', 50, true),
    def('rejected', 'ردشده', 'Rejected', 'rose', 60, true),
  ],
} as const;

export type StatusDomain = keyof typeof STATUS_CATALOG;

export function statusLabel(domain: StatusDomain, key: string, locale: 'fa' | 'en') {
  const row = STATUS_CATALOG[domain].find((s) => s.key === key);
  if (!row) return key;
  return locale === 'en' ? row.en : row.fa;
}

export function statusTone(domain: StatusDomain, key: string): StatusTone {
  return STATUS_CATALOG[domain].find((s) => s.key === key)?.tone ?? 'slate';
}

export function isFinalStatus(domain: StatusDomain, key: string) {
  return STATUS_CATALOG[domain].find((s) => s.key === key)?.final ?? false;
}

export const TONE_CLASSES: Record<StatusTone, string> = {
  slate: 'bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
  amber: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  sky: 'bg-[var(--info-soft)] text-[var(--info)]',
  teal: 'bg-[var(--primary-soft)] text-[var(--primary)]',
  violet: 'bg-[var(--tint-suppliers)] text-[var(--domain-suppliers)]',
  emerald: 'bg-[var(--success-soft)] text-[var(--success)]',
  rose: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  orange: 'bg-[var(--tint-warning)] text-[var(--domain-warning)]',
};
