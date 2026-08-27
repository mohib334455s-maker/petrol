'use client';

import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useUiStore, useI18n } from '@/lib/i18n/store';
import {
  DateCalendarPicker,
  formatDualDateLine,
  normalizeDateQuery,
} from '@/components/shared/date-calendar-picker';
import { formatIsoAsPreferred } from '@/lib/date-normalize';
import { todayIso } from '@/lib/date-utils';
import { cn } from '@/lib/utils';

/**
 * Date field with full Jalali/Gregorian calendar popover.
 * Accepts typed dates in either calendar; always emits ISO YYYY-MM-DD.
 */
export function PreferredDateInput({
  value,
  onChange,
  className,
  placeholder,
  id,
  name,
  required,
}: {
  value: string;
  onChange: (iso: string) => void;
  className?: string;
  placeholder?: string;
  id?: string;
  name?: string;
  required?: boolean;
}) {
  const { tx } = useI18n();
  const calendarType = useUiStore((s) => s.calendarType);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState(() => ({
    value,
    calendarType,
    text: value ? formatIsoAsPreferred(value, calendarType) : '',
  }));

  if (input.value !== value || input.calendarType !== calendarType) {
    setInput({
      value,
      calendarType,
      text: value ? formatIsoAsPreferred(value, calendarType) : '',
    });
  }

  const text = input.text;
  const setText = (textValue: string) => {
    setInput({ value, calendarType, text: textValue });
  };

  const commit = (raw: string) => {
    const iso = normalizeDateQuery(raw);
    if (iso) {
      onChange(iso);
      setText(formatIsoAsPreferred(iso, calendarType));
      return;
    }
    if (!raw.trim()) {
      onChange('');
      setText('');
      return;
    }
    setText(value ? formatIsoAsPreferred(value, calendarType) : '');
  };

  const dual = value ? formatDualDateLine(value, calendarType) : null;

  return (
    <div className="relative w-full">
      <div className="relative">
        <Input
          id={id}
          name={name}
          required={required}
          dir="ltr"
          className={cn('num pe-11 text-left', className)}
          value={text}
          placeholder={
            placeholder ||
            (calendarType === 'jalali'
              ? formatIsoAsPreferred(todayIso(), 'jalali')
              : 'YYYY-MM-DD')
          }
          onChange={(e) => setText(e.target.value)}
          onBlur={() => commit(text)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit(text);
            }
          }}
          title={
            calendarType === 'jalali'
              ? tx('مثال: 1405/06/04 یا 2026-08-26', 'e.g. 1405/06/04 or 2026-08-26')
              : tx('مثال: 2026-08-26 یا 1405/06/04', 'e.g. 2026-08-26 or 1405/06/04')
          }
        />
        <button
          type="button"
          aria-label={tx('نمایش تقویم', 'Show calendar')}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="absolute end-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[var(--text-muted)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--accent)]"
        >
          <CalendarDays className="h-4 w-4" />
        </button>
      </div>

      {open ? (
        <div className="absolute start-0 top-[calc(100%+0.35rem)] z-50">
          <DateCalendarPicker
            value={value || todayIso()}
            onChange={(iso) => {
              onChange(iso);
              setText(formatIsoAsPreferred(iso, calendarType));
              setOpen(false);
            }}
            onClose={() => setOpen(false)}
          />
        </div>
      ) : null}

      {dual ? (
        <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">
          <span className="num" dir="ltr">
            {calendarType === 'jalali'
              ? `${tx('میلادی', 'Gregorian')}: ${dual.secondaryText}`
              : `${tx('شمسی خورشیدی', 'Solar Hijri')}: ${dual.secondaryText}`}
          </span>
        </p>
      ) : null}
    </div>
  );
}
