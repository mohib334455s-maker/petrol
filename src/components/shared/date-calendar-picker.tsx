'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { jalaaliMonthLength, toGregorian } from 'jalaali-js';
import { useI18n, useUiStore } from '@/lib/i18n/store';
import {
  formatGregorian,
  formatJalali,
  formatSecondaryDate,
  AFGHAN_SOLAR_MONTHS,
  formatJalaliMonthYear,
  parseIsoDate,
  todayIso,
  type CalendarType,
} from '@/lib/date-utils';
import { isoToJalaliParts, normalizeDateQuery } from '@/lib/date-normalize';
import { cn } from '@/lib/utils';

const JALALI_MONTHS_EN = [
  'Hamal',
  'Sawr',
  'Jawza',
  'Saratan',
  'Asad',
  'Sonbola',
  'Mizan',
  'Aqrab',
  'Qaws',
  'Jadi',
  'Dalw',
  'Hut',
] as const;

const GREG_MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const GREG_MONTHS_FA = [
  'ژانویه',
  'فوریه',
  'مارس',
  'آوریل',
  'مه',
  'ژوئن',
  'ژوئیه',
  'اوت',
  'سپتامبر',
  'اکتبر',
  'نوامبر',
  'دسامبر',
] as const;

/** Saturday-first weekday labels (Iran/Afghanistan). */
const WEEKDAYS_FA = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;
const WEEKDAYS_EN = ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'] as const;

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function isoFromGregorian(y: number, m: number, d: number) {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function isoFromJalaali(jy: number, jm: number, jd: number) {
  const g = toGregorian(jy, jm, jd);
  return isoFromGregorian(g.gy, g.gm, g.gd);
}

function saturdayFirstOffset(date: Date) {
  return (date.getDay() + 1) % 7;
}

type ViewState =
  | { mode: 'jalali'; jy: number; jm: number }
  | { mode: 'gregorian'; gy: number; gm: number };

function viewFromIso(iso: string, preferred: CalendarType): ViewState {
  const parts = isoToJalaliParts(iso);
  const d = parseIsoDate(iso);
  if (preferred === 'jalali' && parts) {
    return { mode: 'jalali', jy: parts.jy, jm: parts.jm };
  }
  return { mode: 'gregorian', gy: d.getFullYear(), gm: d.getMonth() + 1 };
}

function shiftView(view: ViewState, delta: number): ViewState {
  if (view.mode === 'jalali') {
    let jy = view.jy;
    let jm = view.jm + delta;
    while (jm > 12) {
      jm -= 12;
      jy += 1;
    }
    while (jm < 1) {
      jm += 12;
      jy -= 1;
    }
    return { mode: 'jalali', jy, jm };
  }
  let gy = view.gy;
  let gm = view.gm + delta;
  while (gm > 12) {
    gm -= 12;
    gy += 1;
  }
  while (gm < 1) {
    gm += 12;
    gy -= 1;
  }
  return { mode: 'gregorian', gy, gm };
}

function buildMonthCells(view: ViewState) {
  if (view.mode === 'jalali') {
    const days = jalaaliMonthLength(view.jy, view.jm);
    const g0 = toGregorian(view.jy, view.jm, 1);
    const offset = saturdayFirstOffset(new Date(g0.gy, g0.gm - 1, g0.gd));
    const cells: Array<{ day: number; iso: string } | null> = [];
    for (let i = 0; i < offset; i++) cells.push(null);
    for (let d = 1; d <= days; d++) {
      cells.push({ day: d, iso: isoFromJalaali(view.jy, view.jm, d) });
    }
    return cells;
  }
  const first = new Date(view.gy, view.gm - 1, 1);
  const days = new Date(view.gy, view.gm, 0).getDate();
  const offset = saturdayFirstOffset(first);
  const cells: Array<{ day: number; iso: string } | null> = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= days; d++) {
    cells.push({ day: d, iso: isoFromGregorian(view.gy, view.gm, d) });
  }
  return cells;
}

export function DateCalendarPicker({
  value,
  onChange,
  onClose,
  className,
}: {
  value: string;
  onChange: (iso: string) => void;
  onClose?: () => void;
  className?: string;
}) {
  const { tx, locale } = useI18n();
  const systemCalendar = useUiStore((s) => s.calendarType);
  const [viewCalendar, setViewCalendar] = useState<CalendarType>(systemCalendar);
  const [view, setView] = useState<ViewState>(() =>
    viewFromIso(value || todayIso(), systemCalendar)
  );
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setView(viewFromIso(value || todayIso(), viewCalendar));
  }, [value, viewCalendar]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) onClose?.();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [onClose]);

  const cells = useMemo(() => buildMonthCells(view), [view]);
  const weekdays = locale === 'en' ? WEEKDAYS_EN : WEEKDAYS_FA;
  const today = todayIso();

  const title =
    view.mode === 'jalali'
      ? `${locale === 'en' ? JALALI_MONTHS_EN[view.jm - 1] : AFGHAN_SOLAR_MONTHS[view.jm - 1]} ${view.jy}`
      : `${locale === 'en' ? GREG_MONTHS_EN[view.gm - 1] : GREG_MONTHS_FA[view.gm - 1]} ${view.gy}`;

  const secondaryHint = value
    ? `${tx('میلادی', 'Gregorian')}: ${formatGregorian(parseIsoDate(value))} · ${tx(
        'شمسی خورشیدی',
        'Solar Hijri'
      )}: ${formatJalali(parseIsoDate(value))}`
    : '';

  const switchView = (mode: CalendarType) => {
    setViewCalendar(mode);
    if (value) {
      setView(viewFromIso(value, mode));
      return;
    }
    const now = todayIso();
    setView(viewFromIso(now, mode));
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label={tx('انتخاب تاریخ', 'Pick a date')}
      className={cn(
        'z-50 w-[min(20rem,calc(100vw-2rem))] rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-3 shadow-[var(--shadow-popover)]',
        className
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="inline-flex rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-0.5">
          <button
            type="button"
            onClick={() => switchView('jalali')}
            className={cn(
              'rounded-md px-2 py-1 text-[11px] font-semibold',
              viewCalendar === 'jalali'
                ? 'bg-[var(--surface)] text-[var(--accent)] shadow-sm'
                : 'text-[var(--text-muted)]'
            )}
          >
            {tx('شمسی خورشیدی', 'Solar Hijri')}
          </button>
          <button
            type="button"
            onClick={() => switchView('gregorian')}
            className={cn(
              'rounded-md px-2 py-1 text-[11px] font-semibold',
              viewCalendar === 'gregorian'
                ? 'bg-[var(--surface)] text-[var(--accent)] shadow-sm'
                : 'text-[var(--text-muted)]'
            )}
          >
            {tx('میلادی', 'Gregorian')}
          </button>
        </div>
        <button
          type="button"
          className="text-[11px] font-semibold text-[var(--accent)]"
          onClick={() => {
            onChange(today);
            onClose?.();
          }}
        >
          {tx('امروز', 'Today')}
        </button>
      </div>

      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={tx('ماه قبل', 'Previous month')}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]"
          onClick={() => setView((v) => shiftView(v, -1))}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <div className="min-w-0 text-center">
          <p className="truncate text-sm font-bold text-[var(--text-primary)]">{title}</p>
          {value ? (
            <p className="truncate text-[10px] text-[var(--text-muted)] num" dir="ltr">
              {formatSecondaryDate(parseIsoDate(value), viewCalendar)}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={tx('ماه بعد', 'Next month')}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]"
          onClick={() => setView((v) => shiftView(v, +1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-[var(--text-muted)]">
        {weekdays.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell, index) =>
          cell ? (
            <button
              key={`${cell.iso}-${index}`}
              type="button"
              onClick={() => {
                onChange(cell.iso);
                onClose?.();
              }}
              className={cn(
                'h-9 rounded-md text-[12px] font-medium num transition',
                value === cell.iso
                  ? 'bg-[var(--accent)] text-white'
                  : cell.iso === today
                    ? 'border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]'
              )}
            >
              {cell.day}
            </button>
          ) : (
            <div key={`empty-${index}`} className="h-9" />
          )
        )}
      </div>

      {secondaryHint ? (
        <p className="mt-2 border-t border-[var(--border-subtle)] pt-2 text-[10px] leading-5 text-[var(--text-muted)] num" dir="ltr">
          {secondaryHint}
        </p>
      ) : null}
    </div>
  );
}

export function formatDualDateLine(iso: string, primary: CalendarType) {
  const d = parseIsoDate(iso);
  const primaryText = primary === 'jalali' ? formatJalali(d) : formatGregorian(d);
  const secondaryText = primary === 'jalali' ? formatGregorian(d) : formatJalali(d);
  return { primaryText, secondaryText };
}

export { normalizeDateQuery };
