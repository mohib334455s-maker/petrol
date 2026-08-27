import type { Locale } from './i18n/messages';
import { isDemoModeEnabled } from '@/lib/demo-auth';

const TRUTHY = new Set(['true', '1', 'yes', 'on']);
const FALSY = new Set(['false', '0', 'no', 'off']);

/**
 * When true, journal/master-data can continue via ops-store if API/DB fails.
 * Defaults to ON whenever demo mode is enabled.
 */
export function canFallbackToLocalStore(): boolean {
  const flag = (
    (typeof process !== 'undefined' &&
      (process.env.NEXT_PUBLIC_ALLOW_LOCAL_DEMO_FALLBACK ||
        process.env.ALLOW_LOCAL_DEMO_FALLBACK)) ||
    ''
  )
    .toString()
    .trim()
    .toLowerCase();
  if (TRUTHY.has(flag)) return true;
  if (FALSY.has(flag)) return false;
  return isDemoModeEnabled();
}

export type RuntimeFlagMessage = 'serverUnavailable' | 'serverRequired';

export const RUNTIME_FLAG_MESSAGES: Readonly<
  Record<RuntimeFlagMessage, Readonly<Record<Locale, string>>>
> = {
  serverUnavailable: {
    fa: 'ارتباط با سرور برقرار نیست؛ تراکنش ثبت نشد.',
    en: 'The server is unavailable; the transaction was not saved.',
  },
  serverRequired: {
    fa: 'این عملیات فقط از طریق سرور قابل ثبت است.',
    en: 'This operation can only be saved through the server.',
  },
};

export function resolveRuntimeFlagMessage(
  message: RuntimeFlagMessage,
  locale: Locale = 'fa',
): string {
  return RUNTIME_FLAG_MESSAGES[message][locale];
}

export function getServerUnavailableMessage(locale: Locale = 'fa'): string {
  return resolveRuntimeFlagMessage('serverUnavailable', locale);
}

export function getServerRequiredMessage(locale: Locale = 'fa'): string {
  return resolveRuntimeFlagMessage('serverRequired', locale);
}

/** @deprecated Prefer `getServerUnavailableMessage(locale)`. */
export const SERVER_UNAVAILABLE_MSG = RUNTIME_FLAG_MESSAGES.serverUnavailable.fa;

/** @deprecated Prefer `getServerRequiredMessage(locale)`. */
export const SERVER_REQUIRED_MSG = RUNTIME_FLAG_MESSAGES.serverRequired.fa;

/** Inventory/commercial journal types that require stock API (blocked without fallback). */
export const LOCAL_ONLY_JOURNAL_TYPES = new Set([
  'CUSTOMER_SALE',
  'CUSTOMER_DELIVERY',
  'CUSTOMER_RETURN',
  'CUSTOMER_RESALE',
  'CASH_SALE',
  'SUPPLIER_PURCHASE',
  'STOCK_IN',
  'STOCK_OUT',
  'WAREHOUSE_TRANSFER',
  'STOCK_ADJUSTMENT',
  'EXCHANGE_RECEIPT',
  'EXCHANGE_PAYMENT',
  'CURRENCY_EXCHANGE',
  'PURCHASE_ORDER',
  'COMPANY_PURCHASE',
  'GOODS_RECEIPT',
  'WAGON_UNLOAD',
]);

export function isApiUnavailableError(error?: string): boolean {
  if (!error) return true;
  return (
    error.includes('503') ||
    error.includes('PostgreSQL') ||
    error.toLowerCase().includes('network') ||
    error.toLowerCase().includes('fetch') ||
    error.includes('یافت نشد') ||
    error.includes('پیکربندی')
  );
}
