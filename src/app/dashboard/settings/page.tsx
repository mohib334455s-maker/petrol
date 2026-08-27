'use client';

import { useMemo, useState, type ComponentType } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  ChevronLeft,
  Database,
  Headphones,
  MessageSquare,
  Search,
  Settings2,
  ShieldCheck,
} from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import {
  SETTINGS_CATEGORIES,
  searchSettings,
  type SettingsCategoryId,
} from '@/lib/settings/catalog';
import { useAuthStore } from '@/lib/auth-store';
import { useI18n } from '@/lib/i18n/store';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const CATEGORY_VISUAL: Record<
  SettingsCategoryId,
  { icon: ComponentType<{ className?: string }>; tone: string; accent: string }
> = {
  general: { icon: Settings2, tone: 'bg-blue-50 text-blue-700', accent: 'from-blue-500/10 to-transparent' },
  security: { icon: ShieldCheck, tone: 'bg-amber-50 text-amber-700', accent: 'from-amber-500/10 to-transparent' },
  master: { icon: Database, tone: 'bg-teal-50 text-teal-700', accent: 'from-teal-500/10 to-transparent' },
  support: { icon: Headphones, tone: 'bg-violet-50 text-violet-700', accent: 'from-violet-500/10 to-transparent' },
  comms: { icon: MessageSquare, tone: 'bg-sky-50 text-sky-700', accent: 'from-sky-500/10 to-transparent' },
  reports: { icon: BarChart3, tone: 'bg-emerald-50 text-emerald-700', accent: 'from-emerald-500/10 to-transparent' },
};

export default function SettingsHubPage() {
  const { tx, locale } = useI18n();
  const role = useAuthStore((state) => state.role);
  const isAdmin = role === 'admin';
  const [query, setQuery] = useState('');
  const isFa = locale !== 'en';

  const items = useMemo(
    () => searchSettings(query).filter((item) => !item.adminOnly || isAdmin),
    [query, isAdmin]
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] px-5 py-6 sm:px-7 sm:py-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(20,184,166,0.12),transparent_55%)]" />
        <div className="relative space-y-3">
          <PageHeader
            title={tx('مرکز تنظیمات', 'Settings center')}
            description={tx(
              'پیکربندی سیستم، کاربران، اطلاعات پایه و ارتباطات — همه در یک جا.',
              'Configure system, users, master data and communications in one place.'
            )}
            hideIcon
            className="border-0 pb-0"
          />
          <div className="relative max-w-xl">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tx('جستجو در تنظیمات…', 'Search settings…')}
              className="h-12 rounded-xl border-[var(--border)] bg-[var(--surface-primary)] ps-11 text-sm shadow-none"
            />
          </div>
        </div>
      </div>

      <div className="space-y-7">
        {SETTINGS_CATEGORIES.map((category) => {
          const categoryItems = items.filter((item) => item.category === category.id);
          if (!categoryItems.length) return null;
          const visual = CATEGORY_VISUAL[category.id];
          const CategoryIcon = visual.icon;
          const title = isFa ? category.titleFa : category.titleEn;

          return (
            <section key={category.id} className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', visual.tone)}>
                  <CategoryIcon className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-[var(--text-primary)]">{title}</h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {tx(`${categoryItems.length} مورد`, `${categoryItems.length} items`)}
                  </p>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {categoryItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={cn(
                      'group relative flex min-h-[5.25rem] items-center gap-3 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-primary)] px-4 py-3.5 transition',
                      'hover:border-[var(--accent)]/40 hover:bg-[var(--surface-secondary)]'
                    )}
                  >
                    <div
                      className={cn(
                        'pointer-events-none absolute inset-y-0 end-0 w-24 bg-gradient-to-l opacity-0 transition group-hover:opacity-100',
                        visual.accent
                      )}
                    />
                    <span className={cn('relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', visual.tone)}>
                      <CategoryIcon className="h-5 w-5" />
                    </span>
                    <span className="relative min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
                        {isFa ? item.titleFa : item.titleEn}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-[var(--text-muted)]">
                        {isFa ? item.descFa : item.descEn}
                      </span>
                    </span>
                    <ChevronLeft className="relative h-4 w-4 shrink-0 text-[var(--text-muted)] transition group-hover:text-[var(--accent)] ltr:rotate-180" />
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {!items.length ? (
        <p className="rounded-2xl border border-dashed border-[var(--border)] py-12 text-center text-sm text-[var(--text-muted)]">
          {tx('نتیجه‌ای یافت نشد', 'No results')}
        </p>
      ) : null}
    </div>
  );
}
