'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  BookOpen,
  LayoutDashboard,
  Package,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

export function DesktopQuickBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { t, tx } = useI18n();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const rootRef = useRef<HTMLDivElement>(null);
  const onDashboard = pathname === '/dashboard' || pathname === '/dashboard/';
  const onJournal =
    pathname === '/dashboard/journal' || pathname.startsWith('/dashboard/journal/');

  const addItems = [
    {
      title: t('quickAddCustomer'),
      hint: t('quickAddCustomerHint'),
      href: '/dashboard/customers?new=1',
      icon: Users,
      tone: 'bg-[var(--info-soft)] text-[var(--info)]',
    },
    {
      title: t('quickAddProduct'),
      hint: t('quickAddProductHint'),
      href: '/dashboard/settings/products?new=1',
      icon: Package,
      tone: 'bg-[var(--accent-soft)] text-[var(--accent)]',
    },
    {
      title: t('quickAddSupplier'),
      hint: t('quickAddSupplierHint'),
      href: '/dashboard/suppliers?new=1',
      icon: Building2,
      tone: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    },
  ];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpenPath(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPath(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="pointer-events-none fixed bottom-6 start-1/2 z-40 -translate-x-1/2 lg:hidden"
    >
      <div className="pointer-events-auto relative flex items-end gap-3">
        {open ? (
          <div className="absolute bottom-[4.25rem] start-1/2 w-72 -translate-x-1/2 origin-bottom animate-fade-in rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-2 shadow-[var(--shadow-popover)]">
            <div className="mb-1 flex items-center justify-between px-3 pb-1 pt-2">
              <p className="text-xs font-bold text-[var(--text-primary)]">{t('quickAddTitle')}</p>
              <button
                type="button"
                onClick={() => setOpenPath(null)}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
                aria-label={t('close')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1">
              {addItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => {
                      setOpenPath(null);
                      router.push(item.href);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start transition hover:bg-[var(--accent-soft)]"
                  >
                    <span
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-lg',
                        item.tone
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-[var(--text-primary)]">
                        {item.title}
                      </span>
                      <span className="block text-[11px] text-[var(--text-muted)]">
                        {item.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-1.5">
          <Link
            href="/dashboard"
            title={t('mobileNavDashboard')}
            className={cn(
              'inline-flex h-12 w-12 items-center justify-center rounded-lg transition',
              onDashboard
                ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                : 'bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--surface-secondary)]'
            )}
          >
            <LayoutDashboard className="h-5 w-5" strokeWidth={1.8} />
          </Link>

          <Link
            href="/dashboard/journal"
            title={tx('روزنامچه', 'Day book')}
            className={cn(
              'inline-flex h-12 w-12 items-center justify-center rounded-lg transition',
              onJournal
                ? 'bg-[var(--info)] text-[var(--text-inverse)]'
                : 'bg-[var(--info-soft)] text-[var(--info)] hover:bg-[var(--surface-secondary)]'
            )}
          >
            <BookOpen className="h-5 w-5" strokeWidth={1.8} />
          </Link>

          <button
            type="button"
            title={t('quickAddTitle')}
            onClick={() => setOpenPath((current) => (current === pathname ? null : pathname))}
            className={cn(
              'inline-flex h-12 w-12 items-center justify-center rounded-lg transition',
              open
                ? 'bg-[var(--text-primary)] text-[var(--text-inverse)]'
                : 'bg-[var(--accent)] text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]'
            )}
          >
            {open ? <X className="h-5 w-5" /> : <Plus className="h-5 w-5" strokeWidth={2.2} />}
          </button>
        </div>
      </div>
    </div>
  );
}
