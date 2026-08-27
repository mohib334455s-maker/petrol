'use client';

import { CompanyLogo } from '@/components/brand/company-logo';
import { companyBrandName } from '@/lib/brand';
import { allowedCompanyFilters, type CompanyAccess } from '@/lib/company-access';
import { useCompanyStore, type CompanyFilter, COMPANY_LABELS } from '@/lib/company-store';
import { useAuthStore } from '@/lib/auth-store';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

export function CompanyScopeNotice({
  className,
  compact = false,
  showSwitcher = true,
  onCompanyChange,
  value,
}: {
  className?: string;
  compact?: boolean;
  /** When user has both-company access, allow switching target company on the form. */
  showSwitcher?: boolean;
  value?: CompanyFilter;
  onCompanyChange?: (company: CompanyFilter) => void;
}) {
  const { tx, locale } = useI18n();
  const headerCompany = useCompanyStore((s) => s.company);
  const setHeaderCompany = useCompanyStore((s) => s.setCompany);
  const companyAccess = useAuthStore((s) => s.companyAccess) as CompanyAccess;
  const company = value ?? headerCompany;
  const options = allowedCompanyFilters(companyAccess);
  const canSwitch = showSwitcher && options.length > 1 && Boolean(onCompanyChange);

  const setCompany = (next: CompanyFilter) => {
    onCompanyChange?.(next);
    if (!onCompanyChange) setHeaderCompany(next);
  };

  const name = companyBrandName(company, locale === 'en' ? 'en' : 'fa');

  if (compact) {
    return (
      <div
        className={cn(
          'inline-flex max-w-full items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-2.5 py-1.5',
          className
        )}
      >
        <CompanyLogo company={company} size="xs" showName={false} />
        <span className="min-w-0 truncate text-[11px] leading-5 text-[var(--text-secondary)]">
          {tx('ثبت در', 'Posting to')}{' '}
          <strong className="font-bold text-[var(--text-primary)]">{name}</strong>
        </span>
      </div>
    );
  }

  return (
    <section
      className={cn(
        'rounded-[var(--radius-control)] border border-[var(--info)]/20 bg-[var(--info-soft)] px-3.5 py-3',
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <CompanyLogo company={company} size="sm" showName={false} />
          <div className="min-w-0">
            <p className="text-[12px] font-bold text-[var(--text-primary)]">
              {tx('شرکت ثبت', 'Posting company')}
            </p>
            <p className="mt-0.5 text-[12px] leading-6 text-[var(--text-secondary)]">
              {tx(
                'این رکورد در دفتر زیر ثبت می‌شود. برای شرکت دیگر، قبل از ثبت شرکت را عوض کنید.',
                'This record posts to the book below. Switch company in the header before saving for the other entity.'
              )}
            </p>
            <p className="mt-1 text-[13px] font-bold text-[var(--accent)]">{name}</p>
            {companyAccess === 'both' ? (
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                {tx(
                  'دسترسی شما: هر دو شرکت — هر ثبت فقط به یک شرکت تعلق دارد.',
                  'Your access: both companies — each entry belongs to one company only.'
                )}
              </p>
            ) : (
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                {tx('دسترسی شما: فقط', 'Your access: only')}{' '}
                {COMPANY_LABELS[companyAccess as CompanyFilter] ?? companyAccess}
              </p>
            )}
          </div>
        </div>

        {canSwitch ? (
          <div className="inline-flex rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-0.5">
            {options.map((opt) => {
              const on = company === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setCompany(opt)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition',
                    on
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  )}
                >
                  <CompanyLogo company={opt} size="xs" showName={false} />
                  {companyBrandName(opt, locale === 'en' ? 'en' : 'fa')}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}
