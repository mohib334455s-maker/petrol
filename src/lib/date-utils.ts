/** Dual calendar helpers — Afghan Solar Hijri (حمل…حوت) + Gregorian */

import { toJalaali } from 'jalaali-js';

/** Afghan / Dari solar month names (not Iranian فروردین…). */
export const AFGHAN_SOLAR_MONTHS = [
  'حمل',
  'ثور',
  'جوزا',
  'سرطان',
  'اسد',
  'سنبله',
  'میزان',
  'عقرب',
  'قوس',
  'جدی',
  'دلو',
  'حوت',
] as const;

function gregorianParts(date: Date) {
  return {
    gy: date.getFullYear(),
    gm: date.getMonth() + 1,
    gd: date.getDate(),
  };
}

export function jalaliPartsFromDate(date: Date = new Date()) {
  const { gy, gm, gd } = gregorianParts(date);
  return toJalaali(gy, gm, gd);
}

export function formatJalali(date: Date = new Date()) {
  const { jy, jm, jd } = jalaliPartsFromDate(date);
  return `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
}

export function formatGregorian(date: Date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function formatJalaliLong(date: Date = new Date()) {
  const { jy, jm, jd } = jalaliPartsFromDate(date);
  return `${jd} ${AFGHAN_SOLAR_MONTHS[jm - 1]} ${jy}`;
}

export function formatGregorianLong(date: Date = new Date()) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

export function formatJalaliWeekday(date: Date = new Date()) {
  try {
    return new Intl.DateTimeFormat('fa-AF', { weekday: 'long' }).format(date);
  } catch {
    return new Intl.DateTimeFormat('fa', { weekday: 'long' }).format(date);
  }
}

export function formatJalaliMonthYear(jm: number, jy: number, locale: 'fa' | 'en' = 'fa') {
  if (locale === 'en') {
    const en = [
      'Hamal', 'Sawr', 'Jawza', 'Saratan', 'Asad', 'Sonbola',
      'Mizan', 'Aqrab', 'Qaws', 'Jadi', 'Dalw', 'Hut',
    ];
    return `${en[jm - 1] ?? jm} ${jy}`;
  }
  return `${AFGHAN_SOLAR_MONTHS[jm - 1] ?? jm} ${jy}`;
}

export function parseIsoDate(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export function gregorianFromIso(iso: string) {
  return formatGregorian(parseIsoDate(iso));
}

export function dualDateLabel(date: Date = new Date()) {
  return {
    jalali: formatJalali(date),
    gregorian: formatGregorian(date),
    jalaliLong: formatJalaliLong(date),
    gregorianLong: formatGregorianLong(date),
  };
}

export type CalendarType = 'jalali' | 'gregorian';

/** Primary date for UI based on settings preference. */
export function formatPreferredDate(
  date: Date = new Date(),
  calendar: CalendarType = 'jalali',
  long = false
) {
  if (calendar === 'gregorian') {
    return long ? formatGregorianLong(date) : formatGregorian(date);
  }
  return long ? formatJalaliLong(date) : formatJalali(date);
}

/** Secondary (other calendar) date for dual display. */
export function formatSecondaryDate(
  date: Date = new Date(),
  calendar: CalendarType = 'jalali'
) {
  return calendar === 'gregorian' ? formatJalali(date) : formatGregorian(date);
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}
