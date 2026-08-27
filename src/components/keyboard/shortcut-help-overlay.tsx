'use client';

import { GLOBAL_SHORTCUTS, contextShortcuts } from '@/lib/keyboard/shortcuts';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';

export function ShortcutHelpOverlay({
  open,
  onClose,
  pathname,
  contextLabels,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
  contextLabels: Partial<Record<string, { fa: string; en: string }>>;
}) {
  const { tx, locale } = useI18n();

  if (!open) return null;

  const ctx = contextShortcuts(pathname);

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-[var(--text-primary)]/40 p-4 pt-[10vh] backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--elevated-shadow)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {tx('میانبرهای صفحه', 'Page shortcuts')}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {tx('Shift + ? برای نمایش', 'Shift + ? to show')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx('بستن راهنمای میانبرها', 'Close shortcut help')}
            className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--surface-secondary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="max-h-[60vh] divide-y divide-[var(--border-subtle)] overflow-y-auto">
          {GLOBAL_SHORTCUTS.filter((s) => s.fKey || s.keys.some((k) => k.includes('ctrl'))).map((s) => {
            const override = contextLabels[s.id] || ctx[s.id as keyof typeof ctx];
            const label = override
              ? locale === 'en'
                ? override.en
                : override.fa
              : locale === 'en'
                ? s.en
                : s.fa;
            const keys = s.fKey || s.keys.join(' / ').replace('meta', '⌘').replace('ctrl', 'Ctrl');
            return (
              <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="text-[var(--text-secondary)]">{label}</span>
                <kbd
                  className={cn(
                    'shrink-0 rounded border border-[var(--border)] bg-[var(--surface-secondary)] px-2 py-1 font-mono text-xs text-[var(--text-primary)]'
                  )}
                >
                  {keys}
                </kbd>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
