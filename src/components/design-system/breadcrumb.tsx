'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

export function Breadcrumb({
  items,
  className,
  ariaLabel,
}: {
  items: BreadcrumbItem[];
  className?: string;
  ariaLabel?: string;
}) {
  const { dir, tx } = useI18n();
  const Sep = dir === 'rtl' ? ChevronLeft : ChevronRight;

  if (!items.length) return null;

  return (
    <nav
      aria-label={ariaLabel ?? tx('مسیر صفحه', 'Breadcrumb')}
      className={cn('flex min-h-6 items-center gap-1 text-xs', className)}
    >
      {items.map((item, i) => {
        const last = i === items.length - 1;
        return (
          <span key={`${item.label}-${i}`} className="inline-flex items-center gap-1">
            {i > 0 ? <Sep className="h-3 w-3 text-[var(--text-muted)]" /> : null}
            {item.href && !last ? (
              <Link
                href={item.href}
                className="font-medium text-[var(--text-secondary)] transition hover:text-[var(--accent)]"
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={cn(
                  last ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                )}
              >
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
