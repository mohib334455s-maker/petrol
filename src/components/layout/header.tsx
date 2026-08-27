'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  CalendarDays,
  ChevronDown,
  Globe2,
  Menu,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import { CompanySwitcher } from '@/components/layout/company-switcher';
import { GlobalSearch } from '@/components/layout/global-search';
import { QuickAccessMenu } from '@/components/layout/quick-access-menu';
import { HeaderCalculator } from '@/components/layout/header-calculator';
import { HeaderUndoRedo } from '@/components/layout/header-undo-redo';
import { useI18n, useUiStore } from '@/lib/i18n/store';
import {
  formatPreferredDate,
  formatSecondaryDate,
} from '@/lib/date-utils';
import {
  unreadActivityCount,
  useActivityStore,
  type ActivityNote,
} from '@/lib/activity-store';
import { cn } from '@/lib/utils';

function actionLabel(n: ActivityNote, locale: string) {
  if (locale === 'en') {
    if (n.action === 'create') return 'Created';
    if (n.action === 'update') return 'Updated';
    if (n.action === 'delete') return 'Deleted';
    return 'Activity';
  }
  if (n.action === 'create') return 'ایجاد';
  if (n.action === 'update') return 'ویرایش';
  if (n.action === 'delete') return 'حذف';
  return 'فعالیت';
}

export function Header() {
  const { t, locale, tx } = useI18n();
  const toggleLocale = useUiStore((s) => s.toggleLocale);
  const toggleMobileNav = useUiStore((s) => s.toggleMobileNav);
  const toggleColorMode = useUiStore((s) => s.toggleColorMode);
  const colorMode = useUiStore((s) => s.colorMode);
  const calendarType = useUiStore((s) => s.calendarType);
  const quickAccessPlacement = useUiStore((s) => s.quickAccessPlacement);
  const activityItems = useActivityStore((s) => s.items);
  const markRead = useActivityStore((s) => s.markRead);
  const markAllRead = useActivityStore((s) => s.markAllRead);
  const unread = unreadActivityCount(activityItems);
  const primary = formatPreferredDate(new Date(), calendarType);
  const secondary = formatSecondaryDate(new Date(), calendarType);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const preview = activityItems.slice(0, 8);
  const dark = colorMode === 'emerald-dark';

  const iconBtn =
    'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--accent)]';

  useEffect(() => {
    if (!notifOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!notifRef.current?.contains(e.target as Node)) setNotifOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [notifOpen]);

  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="flex min-h-16 flex-wrap items-center gap-3 px-3 py-2.5 sm:px-5 lg:px-7">
        <button
          type="button"
          onClick={toggleMobileNav}
          className={cn(iconBtn, 'lg:hidden')}
          aria-label={tx('باز کردن منو', 'Open menu')}
        >
          <Menu className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </button>

        <div className="hidden min-w-0 flex-1 items-center lg:flex">
          <GlobalSearch />
        </div>

        <div className="ms-auto flex min-w-0 items-center gap-2">
          <div className="hidden lg:block">
            <CompanySwitcher />
          </div>

          <HeaderCalculator />
          <HeaderUndoRedo />

          <div
            className="hidden items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1.5 xl:flex"
            title={
              calendarType === 'jalali'
                ? t('calendarHintJalali')
                : t('calendarHintGregorian')
            }
          >
            <CalendarDays className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} />
            <span className="num text-xs font-semibold text-[var(--text-primary)]">{primary}</span>
            <span className="text-[var(--border)]">|</span>
            <span className="num text-xs font-medium text-[var(--text-muted)]" dir="ltr">
              {secondary}
            </span>
          </div>

          {quickAccessPlacement === 'header' ? (
            <QuickAccessMenu iconClassName={iconBtn} />
          ) : null}

          <button
            type="button"
            onClick={toggleColorMode}
            className={iconBtn}
            title={dark ? tx('تم روشن', 'Light theme') : tx('تم سبز تیره', 'Emerald dark')}
          >
            {dark ? (
              <Sun className="h-4 w-4 text-[var(--gold)]" strokeWidth={1.75} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            className={cn(iconBtn, 'w-auto gap-1.5 px-3')}
            title={t('language')}
          >
            <Globe2 className="h-4 w-4" strokeWidth={1.75} />
            <span className="text-[11px] font-semibold">{locale === 'fa' ? 'EN' : 'FA'}</span>
          </button>

          <div className="relative" ref={notifRef}>
            <button
              type="button"
              className={cn(iconBtn, 'relative')}
              title={t('notifications')}
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((v) => !v)}
            >
              <Bell className="h-4 w-4" strokeWidth={1.75} />
              {unread > 0 ? (
                <span className="absolute -end-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                  {unread > 9 ? '9+' : unread}
                </span>
              ) : null}
            </button>

            {notifOpen ? (
              <div className="absolute end-0 top-[calc(100%+0.5rem)] z-50 w-[min(100vw-1.5rem,22rem)] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                  <p className="text-sm font-extrabold text-[var(--text-primary)]">
                    {t('notifications')}
                  </p>
                  {unread > 0 ? (
                    <button
                      type="button"
                      className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
                      onClick={() => markAllRead()}
                    >
                      {tx('همه خوانده شد', 'Mark all read')}
                    </button>
                  ) : null}
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {preview.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">
                      {tx('اعلانی نیست', 'No notifications')}
                    </p>
                  ) : (
                    preview.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className={cn(
                          'block w-full border-b border-[var(--border-subtle)] px-4 py-3 text-start transition hover:bg-[var(--table-row-hover)]',
                          !n.read && 'bg-[var(--accent-soft)]'
                        )}
                        onClick={() => markRead(n.id)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-[var(--text-primary)]">
                            {actionLabel(n, locale)} ·{' '}
                            {locale === 'en' ? n.moduleEn : n.moduleFa}
                          </p>
                          {!n.read ? (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{n.entityName}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-muted)]">
                          {(locale === 'en' ? n.detailsEn : n.detailsFa) ||
                            `${n.userName}`}
                        </p>
                        <p className="mt-1 text-[10px] text-[var(--text-muted)] num">
                          {new Date(n.createdAt).toLocaleString(
                            locale === 'fa' ? 'fa-AF' : 'en-GB',
                            { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' }
                          )}
                        </p>
                      </button>
                    ))
                  )}
                </div>
                <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-4 py-2.5">
                  <Link
                    href="/dashboard/notifications"
                    className="block text-center text-xs font-bold text-[var(--accent)] hover:underline"
                    onClick={() => setNotifOpen(false)}
                  >
                    {tx('صفحه کامل اعلان‌ها', 'Open notifications page')}
                  </Link>
                </div>
              </div>
            ) : null}
          </div>

          <div className="hidden items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1 ps-1 pe-3 sm:flex">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[var(--accent)] text-sm font-bold text-[var(--accent-foreground)]">
              {locale === 'fa' ? 'ا' : 'SA'}
            </div>
            <div className="hidden leading-tight md:block">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {t('systemManager')}
              </p>
            </div>
            <ChevronDown className="hidden h-4 w-4 text-[var(--text-muted)] lg:block" />
          </div>
        </div>

        <div className="w-full lg:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              placeholder={t('search')}
              className="h-11 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] pe-3 ps-10 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-[var(--input-placeholder)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--focus-ring)]"
            />
          </div>
        </div>

        <div className="w-full lg:hidden">
          <CompanySwitcher className="w-full" />
        </div>
      </div>
    </header>
  );
}
