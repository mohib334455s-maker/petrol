/**
 * Operational lifecycle statuses for Contracts, Parties, Wagons.
 */

export const CONTRACT_STATUSES = [
  'draft',
  'approved',
  'active',
  'partially_received',
  'fully_received',
  'financially_open',
  'completed',
  'suspended',
  'cancelled',
] as const;

export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export const PARTY_STATUSES = [
  'draft',
  'scheduled',
  'loading_at_origin',
  'in_transit',
  'at_border',
  'arrived',
  'unloading',
  'unloaded',
  'stocked',
  'partially_sold',
  'completed',
  'delayed',
  'held',
  'cancelled',
] as const;

export type PartyStatus = (typeof PARTY_STATUSES)[number];

export const WAGON_STATUSES = [
  'planned',
  'loaded',
  'departed',
  'in_transit',
  'at_border',
  'customs',
  'released',
  'arrived',
  'waiting_unload',
  'unloading',
  'unloaded',
  'closed',
  'delayed',
  'damaged',
  'held',
  'missing_document',
  'cancelled',
] as const;

export type WagonStatus = (typeof WAGON_STATUSES)[number];

const CONTRACT_LABELS: Record<ContractStatus, { fa: string; en: string }> = {
  draft: { fa: 'پیش‌نویس', en: 'Draft' },
  approved: { fa: 'تأییدشده', en: 'Approved' },
  active: { fa: 'فعال', en: 'Active' },
  partially_received: { fa: 'نیمه‌رسیده', en: 'Partially received' },
  fully_received: { fa: 'کاملاً رسیده', en: 'Fully received' },
  financially_open: { fa: 'مالی باز', en: 'Financially open' },
  completed: { fa: 'تکمیل‌شده', en: 'Completed' },
  suspended: { fa: 'معلق', en: 'Suspended' },
  cancelled: { fa: 'لغوشده', en: 'Cancelled' },
};

const PARTY_LABELS: Record<PartyStatus, { fa: string; en: string }> = {
  draft: { fa: 'پیش‌نویس', en: 'Draft' },
  scheduled: { fa: 'زمان‌بندی', en: 'Scheduled' },
  loading_at_origin: { fa: 'بارگیری مبدأ', en: 'Loading at origin' },
  in_transit: { fa: 'در راه', en: 'In transit' },
  at_border: { fa: 'در مرز', en: 'At border' },
  arrived: { fa: 'رسیده', en: 'Arrived' },
  unloading: { fa: 'در حال تخلیه', en: 'Unloading' },
  unloaded: { fa: 'تخلیه‌شده', en: 'Unloaded' },
  stocked: { fa: 'موجود در ذخیره', en: 'Stocked' },
  partially_sold: { fa: 'نیمه‌فروش', en: 'Partially sold' },
  completed: { fa: 'تکمیل‌شده', en: 'Completed' },
  delayed: { fa: 'تأخیر', en: 'Delayed' },
  held: { fa: 'متوقف', en: 'Held' },
  cancelled: { fa: 'لغوشده', en: 'Cancelled' },
};

const WAGON_LABELS: Record<WagonStatus, { fa: string; en: string }> = {
  planned: { fa: 'برنامه‌ریزی', en: 'Planned' },
  loaded: { fa: 'بارگیری‌شده', en: 'Loaded' },
  departed: { fa: 'حرکت', en: 'Departed' },
  in_transit: { fa: 'در راه', en: 'In transit' },
  at_border: { fa: 'مرز', en: 'At border' },
  customs: { fa: 'گمرک', en: 'Customs' },
  released: { fa: 'آزادشده', en: 'Released' },
  arrived: { fa: 'رسیده', en: 'Arrived' },
  waiting_unload: { fa: 'منتظر تخلیه', en: 'Waiting unload' },
  unloading: { fa: 'در حال تخلیه', en: 'Unloading' },
  unloaded: { fa: 'تخلیه‌شده', en: 'Unloaded' },
  closed: { fa: 'بسته', en: 'Closed' },
  delayed: { fa: 'تأخیر', en: 'Delayed' },
  damaged: { fa: 'آسیب‌دیده', en: 'Damaged' },
  held: { fa: 'متوقف', en: 'Held' },
  missing_document: { fa: 'نقص سند', en: 'Missing document' },
  cancelled: { fa: 'لغوشده', en: 'Cancelled' },
};

export function normalizeContractStatus(raw?: string): ContractStatus {
  const s = (raw || 'active').toLowerCase().trim().replace(/\s+/g, '_');
  if (s === 'open' || s === 'فعال') return 'active';
  if (s === 'inactive' || s === 'closed' || s === 'بسته') return 'completed';
  if (s === 'cancel' || s === 'لغو') return 'cancelled';
  if ((CONTRACT_STATUSES as readonly string[]).includes(s)) return s as ContractStatus;
  return 'active';
}

export function normalizePartyStatus(raw?: string): PartyStatus {
  const s = (raw || 'draft').toLowerCase().trim().replace(/\s+/g, '_');
  if (s === 'active' || s === 'open' || s === 'ثبت‌شده') return 'scheduled';
  if (s === 'inactive') return 'completed';
  if ((PARTY_STATUSES as readonly string[]).includes(s)) return s as PartyStatus;
  return 'draft';
}

export function normalizeWagonStatus(raw?: string): WagonStatus {
  const s = (raw || 'planned').toLowerCase().trim().replace(/\s+/g, '_');
  if (s === 'in_transit' || s === 'transit') return 'in_transit';
  if (s === 'waiting_for_unload' || s === 'waiting_unload') return 'waiting_unload';
  if ((WAGON_STATUSES as readonly string[]).includes(s)) return s as WagonStatus;
  return 'planned';
}

export function contractStatusLabel(status: string | undefined, locale: 'fa' | 'en') {
  const s = normalizeContractStatus(status);
  return locale === 'en' ? CONTRACT_LABELS[s].en : CONTRACT_LABELS[s].fa;
}

export function partyStatusLabel(status: string | undefined, locale: 'fa' | 'en') {
  const s = normalizePartyStatus(status);
  return locale === 'en' ? PARTY_LABELS[s].en : PARTY_LABELS[s].fa;
}

export function wagonStatusLabel(status: string | undefined, locale: 'fa' | 'en') {
  const s = normalizeWagonStatus(status);
  return locale === 'en' ? WAGON_LABELS[s].en : WAGON_LABELS[s].fa;
}

/** New parties allowed only when contract is operationally open. */
export function canAddPartyToContract(status?: string) {
  const s = normalizeContractStatus(status);
  return !['completed', 'cancelled', 'suspended'].includes(s);
}

export function isContractOperationallyOpen(status?: string) {
  return canAddPartyToContract(status);
}

const TERMINAL_PARTY: PartyStatus[] = ['completed', 'cancelled'];
export function canEditPartyOps(status?: string) {
  return !TERMINAL_PARTY.includes(normalizePartyStatus(status));
}

/** Auto-derive party status from its wagons + stock + sales. */
export function derivePartyStatus(input: {
  current?: string;
  wagonStatuses: WagonStatus[];
  stockQty: number;
  soldQty: number;
  plannedQty: number;
  financialClosed?: boolean;
}): PartyStatus {
  const cur = normalizePartyStatus(input.current);
  if (cur === 'cancelled' || cur === 'held' || cur === 'delayed') return cur;

  const ws = input.wagonStatuses.filter((s) => s !== 'cancelled');
  if (ws.length === 0) {
    if (input.plannedQty > 0) return cur === 'draft' ? 'draft' : 'scheduled';
    return 'draft';
  }

  const all = (pred: (s: WagonStatus) => boolean) => ws.every(pred);
  const some = (pred: (s: WagonStatus) => boolean) => ws.some(pred);

  const unloadedLike = (s: WagonStatus) =>
    s === 'unloaded' || s === 'closed';
  const arrivedLike = (s: WagonStatus) =>
    unloadedLike(s) ||
    s === 'arrived' ||
    s === 'waiting_unload' ||
    s === 'unloading' ||
    s === 'released';

  if (
    input.stockQty <= 0.0001 &&
    input.soldQty > 0 &&
    all(unloadedLike) &&
    input.financialClosed
  ) {
    return 'completed';
  }
  if (input.soldQty > 0 && input.stockQty > 0) return 'partially_sold';
  if (input.stockQty > 0 && all(unloadedLike)) return 'stocked';
  if (all(unloadedLike)) return 'unloaded';
  if (some((s) => s === 'unloading')) return 'unloading';
  if (all(arrivedLike)) return 'arrived';
  if (some((s) => s === 'at_border' || s === 'customs')) return 'at_border';
  if (some((s) => s === 'loaded')) return 'loading_at_origin';
  if (some((s) => s === 'in_transit' || s === 'departed' || s === 'released'))
    return 'in_transit';
  return 'scheduled';
}

/** Bump contract status from received qty vs total. */
export function deriveContractStatus(input: {
  current?: string;
  totalQty: number;
  arrivedQty: number;
  remainingQty: number;
  paidAmount: number;
  contractValue: number;
  opsComplete?: boolean;
}): ContractStatus {
  const cur = normalizeContractStatus(input.current);
  if (cur === 'cancelled' || cur === 'suspended' || cur === 'draft' || cur === 'approved')
    return cur;
  if (cur === 'completed') return 'completed';

  const arrived = input.arrivedQty;
  const total = input.totalQty || 0;
  if (total > 0 && arrived <= 0) return cur === 'financially_open' ? cur : 'active';
  if (total > 0 && arrived > 0 && arrived + 0.0001 < total) return 'partially_received';
  if (total > 0 && arrived + 0.0001 >= total) {
    const balance = input.contractValue - input.paidAmount;
    if (input.opsComplete && Math.abs(balance) < 0.01) return 'completed';
    if (arrived + 0.0001 >= total) return balance > 0.01 ? 'financially_open' : 'fully_received';
  }
  return 'active';
}

export function shortagePct(origin: number, unloaded: number) {
  if (origin <= 0) return 0;
  return ((origin - unloaded) / origin) * 100;
}

export const DEFAULT_SHORTAGE_THRESHOLD_PCT = 0.3;
