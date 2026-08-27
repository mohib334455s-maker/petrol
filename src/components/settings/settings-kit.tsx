'use client';

import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

export function SettingsSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('space-y-2.5', className)}>
      <div>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function SettingsCard({
  title,
  description,
  children,
  scope,
  className,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
  scope?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-4 shadow-none',
        className
      )}
    >
      <div className={cn('flex items-start justify-between gap-3', children ? 'mb-3' : '')}>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--text-primary)]">{title}</p>
          {description ? (
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">{description}</p>
          ) : null}
        </div>
        {scope ? (
          <span className="shrink-0 rounded-md bg-[var(--surface-secondary)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            {scope}
          </span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

export function SettingsField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-[var(--text-secondary)]">{label}</span>
      {children}
      {hint ? <span className="block text-[11px] text-[var(--text-muted)]">{hint}</span> : null}
    </label>
  );
}

export function SettingsSaveBar({
  dirty,
  saving,
  onSave,
  onReset,
  message,
}: {
  dirty: boolean;
  saving?: boolean;
  onSave: () => void;
  onReset?: () => void;
  message?: string | null;
}) {
  const { tx } = useI18n();
  if (!dirty && !message) return null;
  return (
    <div className="sticky bottom-3 z-30 mt-6 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)]/95 px-3 py-3 shadow-[var(--shadow-card)] backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--text-secondary)]">
          {message ?? (dirty ? tx('تغییرات ذخیره نشده‌اند', 'You have unsaved changes') : '')}
        </p>
        <div className="flex gap-2">
          {onReset ? (
            <button
              type="button"
              onClick={onReset}
              className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:bg-[var(--surface-secondary)]"
            >
              {tx('بازنشانی', 'Reset')}
            </button>
          ) : null}
          <button
            type="button"
            disabled={!dirty || saving}
            onClick={onSave}
            className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? '…' : tx('ذخیره', 'Save')}
          </button>
        </div>
      </div>
    </div>
  );
}
