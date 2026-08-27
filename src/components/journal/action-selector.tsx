'use client';

import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';
import {
  JOURNAL_ACTIONS,
  type JournalActionDef,
} from '@/lib/journal/actions';
import type { TransactionType } from '@/lib/transactions/types';

export function JournalActionSelector({
  value,
  onChange,
}: {
  value: TransactionType;
  onChange: (type: TransactionType) => void;
}) {
  const { locale } = useI18n();

  const isFa = locale !== 'en';

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
      {JOURNAL_ACTIONS.map((action) => (
        <ActionButton
          key={action.type}
          action={action}
          active={value === action.type}
          onClick={() => onChange(action.type)}
          title={isFa ? action.hintFa : action.hintEn}
          label={isFa ? action.fa : action.en}
          hint={isFa ? action.hintFa : action.hintEn}
        />
      ))}
    </div>
  );
}

const iconTone: Record<string, string> = {
  customer: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
  supplier: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  contract: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  inventory: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  finance: 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300',
};

function ActionButton({
  action,
  active,
  onClick,
  label,
  hint,
  title,
}: {
  action: JournalActionDef;
  active: boolean;
  onClick: () => void;
  label: string;
  hint: string;
  title: string;
}) {
  const Icon = action.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={cn(
        'flex min-h-[4.25rem] min-w-0 items-start gap-2.5 rounded-xl border bg-[var(--card-bg)] px-3 py-2.5 text-start transition-colors',
        active
          ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/15'
          : 'border-[var(--border)] hover:border-[var(--accent)]/35 hover:bg-[var(--surface-secondary)]'
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
          iconTone[action.group] || 'bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
          active && 'ring-1 ring-[var(--accent)]/20'
        )}
      >
        <Icon className="h-4 w-4" strokeWidth={1.9} />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block truncate text-[12px] font-bold leading-5',
            active ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
          )}
        >
          {label}
        </span>
        <span className="mt-0.5 line-clamp-2 text-[10px] font-normal leading-4 text-[var(--text-muted)]">
          {hint}
        </span>
      </span>
    </button>
  );
}
