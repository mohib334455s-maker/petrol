/**
 * Normalize user date input (Jalali or Gregorian) to ISO YYYY-MM-DD.
 * Accepts: 1405/06/04, 1405-6-4, 2026-08-26, 2026/08/26, Persian digits.
 */
import { toGregorian, toJalaali } from 'jalaali-js';
import { formatGregorian, formatJalali, parseIsoDate } from '@/lib/date-utils';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toAsciiDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (ch) => {
    const p = PERSIAN_DIGITS.indexOf(ch);
    if (p >= 0) return String(p);
    const a = ARABIC_DIGITS.indexOf(ch);
    return a >= 0 ? String(a) : ch;
  });
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function isoFromParts(y: number, m: number, d: number): string | null {
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const iso = `${y}-${pad2(m)}-${pad2(d)}`;
  const dt = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return null;
  if (dt.getFullYear() !== y || dt.getMonth() + 1 !== m || dt.getDate() !== d) return null;
  return iso;
}

function parseYmd(raw: string): { y: number; m: number; d: number } | null {
  const s = toAsciiDigits(raw).trim().replace(/[.\-]/g, '/');
  const m = s.match(/^(\d{3,4})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})$/);
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

/** Parse free-text date → ISO YYYY-MM-DD, or null if not a date. */
export function normalizeDateQuery(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const ascii = toAsciiDigits(trimmed);
  // Already ISO
  if (/^\d{4}-\d{2}-\d{2}$/.test(ascii)) {
    return isoFromParts(Number(ascii.slice(0, 4)), Number(ascii.slice(5, 7)), Number(ascii.slice(8, 10)));
  }

  const parts = parseYmd(ascii);
  if (!parts) return null;

  // Jalali years typically 1300–1499
  if (parts.y >= 1300 && parts.y <= 1499) {
    try {
      const g = toGregorian(parts.y, parts.m, parts.d);
      return isoFromParts(g.gy, g.gm, g.gd);
    } catch {
      return null;
    }
  }

  // Gregorian
  if (parts.y >= 1900 && parts.y <= 2100) {
    return isoFromParts(parts.y, parts.m, parts.d);
  }

  return null;
}

/** All searchable string forms for an ISO date (for dual-calendar matching). */
export function dateSearchVariants(iso: string): string[] {
  const d = parseIsoDate(iso);
  const j = formatJalali(d);
  const g = formatGregorian(d);
  const asciiJ = toAsciiDigits(j);
  let jy = 0;
  let jm = 0;
  let jd = 0;
  try {
    const t = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    jy = t.jy;
    jm = t.jm;
    jd = t.jd;
  } catch {
    /* ignore */
  }
  return Array.from(
    new Set(
      [
        iso,
        g,
        g.replace(/-/g, '/'),
        j,
        asciiJ,
        asciiJ.replace(/\//g, '-'),
        jy && jm && jd ? `${jy}/${pad2(jm)}/${pad2(jd)}` : '',
        jy && jm && jd ? `${jy}/${jm}/${jd}` : '',
      ].filter(Boolean)
    )
  );
}

/** True if query looks like / equals a date matching any of the given ISO dates. */
export function matchesDateQuery(
  query: string,
  recordDates: Array<string | null | undefined>
): boolean {
  const q = query.trim();
  if (!q) return false;
  const normalized = normalizeDateQuery(q);
  const qLower = toAsciiDigits(q).toLowerCase();

  for (const raw of recordDates) {
    if (!raw) continue;
    const iso = /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : normalizeDateQuery(raw);
    if (!iso) continue;
    if (normalized && iso === normalized) return true;
    for (const v of dateSearchVariants(iso)) {
      if (toAsciiDigits(v).toLowerCase().includes(qLower) || qLower.includes(toAsciiDigits(v).toLowerCase())) {
        return true;
      }
    }
  }
  return false;
}

export function isoToJalaliParts(iso: string): { jy: number; jm: number; jd: number } | null {
  try {
    const d = parseIsoDate(iso);
    return toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  } catch {
    return null;
  }
}

export function formatIsoAsPreferred(
  iso: string,
  calendar: 'jalali' | 'gregorian'
): string {
  const d = parseIsoDate(iso);
  return calendar === 'gregorian' ? formatGregorian(d) : formatJalali(d);
}
