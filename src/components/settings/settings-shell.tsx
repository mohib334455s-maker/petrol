'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Search, X } from 'lucide-react';
import {
  SETTINGS_CATEGORIES,
  searchSettings,
  type SettingsCategoryId,
} from '@/lib/settings/catalog';
import { useAuthStore } from '@/lib/auth-store';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';

export function SettingsShell({ children }: { children: React.ReactNode }) {
  const { tx, locale } = useI18n();
  const pathname = usePathname();
  const role = useAuthStore((s) => s.role);
  const isAdmin = role === 'admin';
  const [q, setQ] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = useMemo(() => {
    return searchSettings(q).filter((i) => !i.adminOnly || isAdmin);
  }, [q, isAdmin]);

  const grouped = useMemo(() => {
    const map = new Map<SettingsCategoryId, typeof items>();
    for (const cat of SETTINGS_CATEGORIES) map.set(cat.id, []);
    for (const item of items) {
      map.get(item.category)?.push(item);
    }
    return SETTINGS_CATEGORIES.map((c) => ({
      ...c,
      items: map.get(c.id) ?? [],
    })).filter((c) => c.items.length > 0);
  }, [items]);

  const Nav = (
    <nav className="space-y-5">
      {grouped.map((cat) => (
        <div key={cat.id}>
          <p className={cn('mb-1.5 px-2 text-[11px] font-bold text-[var(--text-muted)]', locale === 'en' && 'uppercase tracking-wider')}>
            {locale === 'en' ? cat.titleEn : cat.titleFa}
          </p>
          <ul className="space-y-0.5">
            {cat.items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href + '/');
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'block rounded-md border-s-2 px-3 py-2 text-sm transition',
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    <span className="block truncate">
                      {locale === 'en' ? item.titleEn : item.titleFa}
                    </span>
                    {q ? (
                      <span className="block truncate text-[10px] text-[var(--text-muted)]">
                        {locale === 'en'
                          ? item.scope
                          : item.scope === 'SYSTEM'
                            ? 'سیستم'
                            : item.scope === 'COMPANY'
                              ? 'شرکت'
                              : item.scope === 'ROLE'
                                ? 'نقش'
                                : 'کاربر'}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {!grouped.length ? (
        <p className="px-2 text-sm text-[var(--text-muted)]">
          {tx('نتیجه‌ای نیست', 'No results')}
        </p>
      ) : null}
    </nav>
  );

  return (
    <div className="flex min-h-[calc(100dvh-5rem)] flex-col gap-4 lg:flex-row lg:gap-6">
      {/* Mobile category trigger */}
      <div className="flex items-center gap-2 lg:hidden">
        <button
          type="button"
          className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm"
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="h-4 w-4" />
          {tx('دسته‌بندی تنظیمات', 'Settings categories')}
        </button>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tx('جستجو: تاریخ، پشتیبان…', 'Search: date, Backup…')}
            className="ps-9"
          />
        </div>
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-e border-[var(--border)] pe-5 lg:flex xl:w-72">
        <div className="sticky top-20 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tx('جستجوی تنظیمات…', 'Search settings…')}
              className="ps-9"
            />
          </div>
          <div className="max-h-[calc(100dvh-10rem)] overflow-y-auto pe-1">
            <Link
              href="/dashboard/settings"
              className={cn(
                'mb-3 block rounded-md px-3 py-2 text-sm font-semibold',
                pathname === '/dashboard/settings'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]'
              )}
            >
              {tx('مرکز تنظیمات', 'Settings hub')}
            </Link>
            {Nav}
          </div>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label={tx('بستن', 'Close')}
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 start-0 flex w-[min(20rem,88vw)] flex-col bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow-modal)]">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-semibold">{tx('تنظیمات', 'Settings')}</p>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={tx('بستن', 'Close')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">{Nav}</div>
          </div>
        </div>
      ) : null}

      <div className="min-w-0 flex-1 pb-8">{children}</div>
    </div>
  );
}
