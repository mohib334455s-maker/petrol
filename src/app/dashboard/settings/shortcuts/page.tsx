'use client';

import { useMemo } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useI18n, useUiStore } from '@/lib/i18n/store';
import { GLOBAL_SHORTCUTS } from '@/lib/keyboard/shortcuts';
import {
  DEFAULT_QUICK_ACCESS_ORDER,
  MAX_QUICK_ACCESS,
  QUICK_ACCESS_CATALOG,
  type QuickAccessId,
} from '@/lib/quick-access/catalog';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';

export default function ShortcutsPage() {
  const { tx, locale } = useI18n();
  const order = useUiStore((s) => s.quickAccessOrder);
  const setOrder = useUiStore((s) => s.setQuickAccessOrder);

  const enabled = useMemo(() => {
    const set = new Set(order);
    return QUICK_ACCESS_CATALOG.filter((i) => set.has(i.id));
  }, [order]);

  const disabled = useMemo(() => {
    const set = new Set(order);
    return QUICK_ACCESS_CATALOG.filter((i) => !set.has(i.id));
  }, [order]);

  const move = (id: QuickAccessId, dir: -1 | 1) => {
    const idx = order.indexOf(id);
    if (idx < 0) return;
    const next = [...order];
    const swap = idx + dir;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    setOrder(next);
  };

  const toggle = (id: QuickAccessId) => {
    if (order.includes(id)) {
      setOrder(order.filter((x) => x !== id));
      return;
    }
    if (order.length >= MAX_QUICK_ACCESS) return;
    setOrder([...order, id]);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('میانبرها', 'Shortcuts')}
        description={tx(
          'F1–F12، Ctrl+K و شخصی‌سازی دسترسی سریع داشبورد',
          'F1–F12, Ctrl+K, and dashboard quick-access customization'
        )}
      />

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
          {GLOBAL_SHORTCUTS.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <span className="text-[var(--text-secondary)]">
                {locale === 'en' ? s.en : s.fa}
              </span>
              <kbd className="shrink-0 rounded border border-[var(--border)] bg-[var(--surface-secondary)] px-2 py-1 font-mono text-xs">
                {s.fKey || s.keys.join(' / ').replace('meta', '⌘').replace('ctrl', 'Ctrl')}
              </kbd>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="type-section-title">
            {tx('دسترسی سریع داشبورد', 'Dashboard quick access')}
          </h2>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOrder(DEFAULT_QUICK_ACCESS_ORDER)}
          >
            {tx('بازنشانی', 'Reset')}
          </Button>
        </div>
        <p className="type-helper">
          {tx(
            `حداکثر ${MAX_QUICK_ACCESS} میانبر — دو ردیف ۸تایی`,
            `Up to ${MAX_QUICK_ACCESS} shortcuts — two rows of 8`
          )}
        </p>

        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
            {enabled.map((item, i) => (
              <div key={item.id} className="flex items-center gap-2 px-4 py-2.5">
                <GripVertical className="h-4 w-4 text-[var(--text-muted)]" />
                <span className="flex-1 text-sm text-[var(--text-primary)]">
                  {locale === 'en' ? item.en : item.fa}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-secondary)]"
                    onClick={() => move(item.id, -1)}
                    disabled={i === 0}
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-secondary)]"
                    onClick={() => move(item.id, 1)}
                    disabled={i === enabled.length - 1}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => toggle(item.id)}>
                    {tx('حذف', 'Remove')}
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {disabled.length ? (
          <div className="flex flex-wrap gap-2">
            {disabled.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={order.length >= MAX_QUICK_ACCESS}
                onClick={() => toggle(item.id)}
                className={cn(
                  'rounded-full border border-[var(--border)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]',
                  order.length >= MAX_QUICK_ACCESS && 'opacity-50'
                )}
              >
                + {locale === 'en' ? item.en : item.fa}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
