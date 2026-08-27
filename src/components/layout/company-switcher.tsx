'use client';

import { useEffect } from 'react';
import { CompanyLogo } from '@/components/brand/company-logo';
import { useCompanyStore, type CompanyFilter } from '@/lib/company-store';
import { allowedCompanyFilters, clampCompany } from '@/lib/company-access';
import { useAuthStore } from '@/lib/auth-store';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

export function CompanySwitcher({ className }: { className?: string }) {
  const { company, setCompany } = useCompanyStore();
  const companyAccess = useAuthStore((s) => s.companyAccess);
  const { t, tx } = useI18n();
  const options = allowedCompanyFilters(companyAccess);

  useEffect(() => {
    const next = clampCompany(company, companyAccess);
    if (next !== company) setCompany(next);
  }, [company, companyAccess, setCompany]);

  const label = (opt: CompanyFilter) =>
    opt === 'turkmen' ? t('companyTurkmen') : t('companyArya');

  const brand = (opt: CompanyFilter) =>
    opt === 'turkmen' || opt === 'arya' ? opt : null;

  if (options.length === 1) {
    const only = options[0];
    return (
      <div
        className={cn(
          'inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-sm font-medium text-[var(--text-primary)]',
          className
        )}
      >
        {brand(only) ? <CompanyLogo company={brand(only)!} size="xs" /> : null}
        <span className="pe-1.5">
          <span className="me-1 text-xs text-[var(--text-muted)]">{tx('دفتر', 'Book')}</span>
          {label(only)}
        </span>
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={tx('انتخاب شرکت', 'Company switch')}
      className={cn(
        'inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] p-1',
        className
      )}
    >
      {options.map((opt) => {
        const on = company === opt;
        return (
          <button
            key={opt}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => setCompany(opt)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm transition',
              on
                ? 'bg-[var(--surface)] font-semibold text-[var(--accent)] ring-1 ring-[var(--border)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            )}
          >
            {brand(opt) ? (
              <span className={cn('opacity-70', on && 'opacity-100')}>
                <CompanyLogo company={brand(opt)!} size="xs" showName={false} />
              </span>
            ) : null}
            <span className="pe-1">{label(opt)}</span>
          </button>
        );
      })}
    </div>
  );
}
