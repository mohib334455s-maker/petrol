'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, BookOpen, LayoutDashboard, MoreHorizontal, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useI18n, useUiStore } from '@/lib/i18n/store';

const items = [
  { href: '/dashboard', labelKey: 'mobileNavDashboard' as const, icon: LayoutDashboard, exact: true },
  { href: '/dashboard/journal', labelKey: 'mobileNavOperations' as const, icon: BookOpen },
  { href: '/dashboard/reports', labelKey: 'mobileNavReports' as const, icon: BarChart3 },
  { href: '/dashboard/customers', labelKey: 'mobileNavCustomers' as const, icon: Users },
];

export function MobileNav() {
  const pathname = usePathname();
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const { t } = useI18n();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface-elevated)] px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 lg:hidden">
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition',
                active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              )}
            >
              <span
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-xl',
                  active ? 'bg-[var(--accent-soft)]' : ''
                )}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </span>
              {t(item.labelKey)}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-[var(--text-muted)]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl">
            <MoreHorizontal className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </span>
          {t('mobileNavMore')}
        </button>
      </div>
    </nav>
  );
}
