'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';
import type { JournalActionDef } from '@/lib/journal/actions';

export const jfField =
  'h-11 w-full rounded-[var(--radius-control)] border border-[var(--input-border)] bg-[var(--input-bg)] px-3.5 text-[13px] leading-normal text-[var(--text-primary)] outline-none transition placeholder:text-[var(--input-placeholder)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--focus-ring)]';

export function FormShell({
  action,
  headerExtra,
  children,
}: {
  action: JournalActionDef;
  headerExtra?: ReactNode;
  children: ReactNode;
}) {
  const { locale } = useI18n();
  const Icon = action.icon;
  return (
    <div className="journal-form w-full">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h2 className="journal-form-title truncate text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
              {locale === 'en' ? action.en : action.fa}
            </h2>
            <p className="journal-form-hint mt-0.5 text-[12px] leading-6 text-[var(--text-muted)]">
              {locale === 'en' ? action.hintEn : action.hintFa}
            </p>
          </div>
        </div>
        {headerExtra}
      </div>
      {children}
    </div>
  );
}

/** Horizontal form train — primary fields in one row. */
export function FormTrain({
  children,
  className,
  horizontal = true,
}: {
  children: ReactNode;
  className?: string;
  horizontal?: boolean;
}) {
  return (
    <div
      className={cn(
        horizontal
          ? 'journal-form-train flex w-full flex-wrap items-end gap-x-3 gap-y-3'
          : 'journal-form-train mx-auto w-full max-w-[42rem] space-y-4',
        className
      )}
    >
      {children}
    </div>
  );
}

/** Alias kept for older imports. */
export function FormStack({
  children,
  className,
  wide: _wide,
}: {
  children: ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return <FormTrain className={className}>{children}</FormTrain>;
}

/** Subsection inside the train — same width, subtle divider. */
export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'journal-form-section w-full basis-full space-y-3 border-t border-[var(--border-subtle)] pt-3',
        className
      )}
    >
      {title ? (
        <header className="space-y-0.5">
          <h3 className="text-[13px] font-bold text-[var(--text-primary)]">{title}</h3>
          {description ? (
            <p className="text-[11px] leading-5 text-[var(--text-muted)]">{description}</p>
          ) : null}
        </header>
      ) : null}
      <div className="space-y-3.5">{children}</div>
    </section>
  );
}

/** Inline block inside the train (allocation, context, etc.). */
export function FormInset({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5 sm:p-4',
        className
      )}
    >
      {children}
    </div>
  );
}

export function FormDivider() {
  return <div className="hidden" aria-hidden />;
}

export const formFieldInline =
  'journal-form-field-inline min-w-[9.5rem] shrink-0 space-y-1.5 sm:min-w-[10.5rem]';

export const formFieldGrow =
  'journal-form-field-inline min-w-[11rem] flex-1 basis-[12rem] space-y-1.5';

export function Field({
  label,
  error,
  helper,
  children,
  required,
  className,
  inline,
}: {
  label: string;
  error?: string;
  helper?: ReactNode;
  children: ReactNode;
  required?: boolean;
  className?: string;
  /** Horizontal train field — sits in one row with siblings. */
  inline?: boolean;
  grow?: boolean;
}) {
  return (
    <label
      className={cn(
        'journal-form-field space-y-1.5',
        inline ? formFieldInline : 'block w-full',
        className
      )}
    >
      <span className="journal-form-label block text-[13px] font-semibold leading-6 text-[var(--text-secondary)]">
        {label}
        {required ? <span className="ms-1 text-[var(--danger)]">*</span> : null}
      </span>
      {children}
      {helper ? (
        <div className="journal-form-helper text-[11px] leading-5 text-[var(--text-muted)]">{helper}</div>
      ) : null}
      {error ? (
        <p className="text-[11px] font-medium leading-5 text-[var(--danger)]">{error}</p>
      ) : null}
    </label>
  );
}

/** Full-width block below the horizontal train (allocation, tables, context). */
export function FormBelow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('w-full basis-full space-y-3 pt-1', className)}>{children}</div>
  );
}

export function ContextBanner({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
}) {
  return (
    <div
      className={cn(
        'rounded-lg border px-3.5 py-2.5 text-xs leading-5',
        tone === 'neutral' &&
          'border-[var(--border)] bg-[var(--card-muted)] text-[var(--text-secondary)]',
        tone === 'success' &&
          'border-[var(--success)]/25 bg-[var(--success-soft)] text-[var(--success)]',
        tone === 'warning' &&
          'border-[var(--warning)]/25 bg-[var(--warning-soft)] text-[var(--warning)]',
        tone === 'danger' &&
          'border-[var(--danger)]/25 bg-[var(--danger-soft)] text-[var(--danger)]',
        tone === 'info' && 'border-[var(--info)]/25 bg-[var(--info-soft)] text-[var(--info)]'
      )}
    >
      {children}
    </div>
  );
}

export function MoreDetails({
  children,
  defaultOpen = false,
  compact = false,
}: {
  children: ReactNode;
  defaultOpen?: boolean;
  compact?: boolean;
}) {
  const { tx } = useI18n();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div
      className={cn(
        compact
          ? 'journal-form-field-inline relative shrink-0 space-y-1.5'
          : 'w-full basis-full rounded-lg border border-[var(--border)] bg-[var(--card-bg)]'
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          compact
            ? 'flex h-11 w-full min-w-[7.5rem] items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--input-bg)] px-3 text-[12px] font-semibold text-[var(--text-secondary)]'
            : 'flex w-full items-center justify-between gap-2 px-3 py-2.5 text-xs font-bold text-[var(--text-secondary)]'
        )}
      >
        {tx('جزئیات بیشتر', 'More details')}
        <ChevronDown className={cn('h-4 w-4 transition', open && 'rotate-180')} />
      </button>
      {open ? (
        <div
          className={cn(
            compact
              ? 'absolute z-20 mt-1 w-[min(22rem,calc(100vw-2rem))] space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-3 shadow-[var(--shadow-popover)]'
              : 'space-y-3.5 border-t border-[var(--border)] px-3 py-3'
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function LiveSummary({ rows }: { rows: Array<{ label: string; value: string; tone?: string }> }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-2.5">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-1.5 text-xs">
          <span className="text-[var(--text-muted)]">{r.label}:</span>
          <span className={cn('font-bold num text-[var(--text-primary)]', r.tone)}>{r.value}</span>
        </div>
      ))}
    </div>
  );
}

export function FormActions({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex shrink-0 items-end gap-2 pb-0.5', className)}>{children}</div>
  );
}
