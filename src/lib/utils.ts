import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export type UiLocale = 'fa' | 'en';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

function intlLocale(locale: UiLocale = 'en') {
  return locale === 'fa' ? 'fa-AF' : 'en-US';
}

export function formatCurrency(
  amount: number,
  currency: string = 'USD',
  locale: UiLocale = 'en'
): string {
  const formatted = new Intl.NumberFormat(intlLocale(locale), {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
  if (currency === 'AFN') return `${formatted} ؋`;
  if (currency === 'AED') return `${formatted} د.إ`;
  return `$${formatted}`;
}

export function formatNumber(
  num: number,
  decimals: number = 2,
  locale: UiLocale = 'en'
): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

export function formatMoney(amount: number, locale: UiLocale = 'en'): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function balanceClass(amount: number): string {
  if (amount > 0) return 'text-[var(--success)]';
  if (amount < 0) return 'text-[var(--danger)]';
  return 'text-[var(--text-secondary)]';
}

export function formatDate(date: Date | string, locale: UiLocale = 'fa'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString(locale === 'fa' ? 'fa-AF-u-ca-persian' : 'en-GB');
}

export function formatDateTime(date: Date | string, locale: UiLocale = 'fa'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString(locale === 'fa' ? 'fa-AF-u-ca-persian' : 'en-GB');
}
