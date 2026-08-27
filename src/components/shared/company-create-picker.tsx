'use client';

import { useI18n } from '@/lib/i18n/store';
import { useAuthStore } from '@/lib/auth-store';
import { asCompanyAccess } from '@/lib/company-access';
import { companyBrandName } from '@/lib/brand';
import { useCompanyStore, type CompanyFilter } from '@/lib/company-store';
import { cn } from '@/lib/utils';

export type CreateCompanyTarget = CompanyFilter | 'both';

/** Company picker for create dialogs — includes «هر دو» when user can access both. */
export function CompanyCreatePicker({
  value,
  onChange,
  className,
}: {
  value: CreateCompanyTarget;
  onChange: (next: CreateCompanyTarget) => void;
  className?: string;
}) {
  const { tx, locale } = useI18n();
  const access = asCompanyAccess(useAuthStore((s) => s.companyAccess));
  const headerCompany = useCompanyStore((s) => s.company);

  if (access !== 'both') {
    return (
      <div
        className={cn(
          'rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-secondary)]',
          className
        )}
      >
        {tx('ثبت در', 'Posting to')}{' '}
        <strong className="text-[var(--text-primary)]">
          {companyBrandName(headerCompany, locale === 'en' ? 'en' : 'fa')}
        </strong>
      </div>
    );
  }

  const options: Array<{ value: CreateCompanyTarget; label: string }> = [
    { value: 'arya', label: companyBrandName('arya', locale === 'en' ? 'en' : 'fa') },
    { value: 'turkmen', label: companyBrandName('turkmen', locale === 'en' ? 'en' : 'fa') },
    { value: 'both', label: tx('هر دو شرکت', 'Both companies') },
  ];

  return (
    <div className={cn('space-y-1.5', className)}>
      <p className="text-xs font-semibold text-[var(--text-secondary)]">
        {tx('ثبت برای شرکت', 'Create for company')}
      </p>
      <div className="inline-flex w-full flex-wrap gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-1">
        {options.map((opt) => {
          const on = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={cn(
                'flex-1 rounded-lg px-2.5 py-2 text-[11px] font-semibold transition',
                on
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      {value === 'both' ? (
        <p className="text-[11px] leading-5 text-[var(--text-muted)]">
          {tx(
            'یک رکورد برای آزیا و یک رکورد برای ترکمن ساخته می‌شود.',
            'One record will be created for Arya and one for Turkmen.'
          )}
        </p>
      ) : null}
    </div>
  );
}

export function resolveCreateTargets(target: CreateCompanyTarget): CompanyFilter[] {
  if (target === 'both') return ['arya', 'turkmen'];
  return [target];
}
