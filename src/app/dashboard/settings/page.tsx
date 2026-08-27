'use client';

import { useMemo, useState, type ComponentType } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  ChevronRight,
  Database,
  Headphones,
  MessageSquare,
  Search,
  Settings2,
  ShieldCheck,
} from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { SettingsSection } from '@/components/settings/settings-kit';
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
  { icon: ComponentType<{ className?: string }>; tone: string }
> = {
  general: { icon: Settings2, tone: 'bg-blue-50 text-blue-700' },
  security: { icon: ShieldCheck, tone: 'bg-amber-50 text-amber-700' },
  master: { icon: Database, tone: 'bg-teal-50 text-teal-700' },
  support: { icon: Headphones, tone: 'bg-violet-50 text-violet-700' },
  comms: { icon: MessageSquare, tone: 'bg-sky-50 text-sky-700' },
  reports: { icon: BarChart3, tone: 'bg-emerald-50 text-emerald-700' },
};

export default function SettingsHubPage() {
  const { tx, locale } = useI18n();
  const role = useAuthStore((state) => state.role);
  const isAdmin = role === 'admin';
  const [query, setQuery] = useState('');

  const items = useMemo(
    () => searchSettings(query).filter((item) => !item.adminOnly || isAdmin),
    [query, isAdmin]
  );

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title={tx('مرکز تنظیمات و پیکربندی', 'Settings & configuration center')}
        description={tx(
          'تنظیمات سیستم، کاربران، اطلاعات پایه و ارتباطات را مدیریت کنید.',
          'Manage system, user, master data, and communication settings.'
        )}
      />

      <div className="relative max-w-2xl">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={tx('جستجوی تنظیمات…', 'Search settings…')}
          className="h-11 rounded-xl bg-[var(--surface-primary)] ps-10"
        />
      </div>

      <div className="space-y-6">
        {SETTINGS_CATEGORIES.map((category) => {
          const categoryItems = items.filter((item) => item.category === category.id);
          if (!categoryItems.length) return null;
          const visual = CATEGORY_VISUAL[category.id];
          const CategoryIcon = visual.icon;

          return (
            <SettingsSection
              key={category.id}
              title={locale === 'en' ? category.titleEn : category.titleFa}
            >
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {categoryItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="group flex min-h-20 items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-primary)] px-3.5 py-3 transition hover:border-[var(--accent)]/35 hover:bg-[var(--surface-secondary)]"
                  >
                    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', visual.tone)}>
                      <CategoryIcon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
                        {locale === 'en' ? item.titleEn : item.titleFa}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-[var(--text-muted)]">
                        {locale === 'en' ? item.descEn : item.descFa}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--accent)] rtl:rotate-180" />
                  </Link>
                ))}
              </div>
            </SettingsSection>
          );
        })}
      </div>

      {!items.length ? (
        <p className="rounded-xl border border-dashed border-[var(--border)] py-10 text-center text-sm text-[var(--text-muted)]">
          {tx('نتیجه‌ای نیست', 'No results')}
        </p>
      ) : null}
    </div>
  );
}
