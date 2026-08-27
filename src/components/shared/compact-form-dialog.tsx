'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog } from '@/components/ui/dialog';
import { SearchableSelect } from '@/components/shared/searchable-select';
import { PreferredDateInput } from '@/components/shared/preferred-date-input';
import {
  CompanyCreatePicker,
  resolveCreateTargets,
  type CreateCompanyTarget,
} from '@/components/shared/company-create-picker';
import { useCompanyStore, type CompanyFilter } from '@/lib/company-store';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

export type CompactField = {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'select' | 'date' | 'checkbox' | 'readonly';
  required?: boolean;
  options?: { value: string; label: string }[];
  placeholder?: string;
  dir?: 'ltr' | 'rtl';
  /** Unit / currency suffix shown beside number inputs */
  suffix?: string;
  /** Force searchable even under 10 options */
  searchable?: boolean;
  /** When true, field spans full width */
  fullWidth?: boolean;
  min?: number;
  max?: number;
  step?: string;
  helper?: string;
};

export type CompactFormSubmitMeta = {
  companyTarget: CreateCompanyTarget;
  companyKeys: CompanyFilter[];
};

function initialValues(fields: CompactField[], initial?: Record<string, string>) {
  const values: Record<string, string> = {};
  for (const field of fields) {
    values[field.key] = initial?.[field.key] ?? field.options?.[0]?.value ?? '';
  }
  return values;
}

export function CompactFormDialog({
  open,
  onClose,
  title,
  description,
  fields,
  initial,
  submitLabel,
  onSubmit,
  size = 'md',
  onFieldChange,
  columns = 1,
  /** Show Arya / Turkmen / Both picker (master-data creates). Off for operational txns. */
  companyPicker = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  fields: CompactField[];
  initial?: Record<string, string>;
  submitLabel?: string;
  onSubmit: (values: Record<string, string>, meta: CompactFormSubmitMeta) => void;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Called when a field changes — useful for product→unit autofill */
  onFieldChange?: (key: string, value: string, all: Record<string, string>) => Record<string, string> | void;
  /** 1 = single column (preferred for finance forms) */
  columns?: 1 | 2;
  companyPicker?: boolean;
}) {
  const { t } = useI18n();
  const headerCompany = useCompanyStore((s) => s.company);
  const [values, setValues] = useState<Record<string, string>>(() =>
    open ? initialValues(fields, initial) : {}
  );
  const [createTarget, setCreateTarget] = useState<CreateCompanyTarget>(headerCompany);

  useEffect(() => {
    if (!open) return;
    setValues(initialValues(fields, initial));
    setCreateTarget(headerCompany);
    // Reset only when dialog opens — not on every field/initial identity change.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional open-gated reset
  }, [open]);

  const setField = (key: string, value: string) => {
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      const patched = onFieldChange?.(key, value, next);
      return patched ? { ...next, ...patched } : next;
    });
  };

  const save = () => {
    for (const f of fields) {
      if (f.type === 'readonly') continue;
      if (f.required && !String(values[f.key] ?? '').trim()) return;
      if (f.type === 'number') {
        const n = Number(values[f.key]);
        if (Number.isFinite(n)) {
          if (f.min != null && n < f.min) return;
          if (f.max != null && n > f.max) return;
        }
      }
    }
    const companyTarget = companyPicker ? createTarget : headerCompany;
    const companyKeys = companyPicker
      ? resolveCreateTargets(createTarget)
      : [headerCompany];
    onSubmit(values, { companyTarget, companyKeys });
    onClose();
  };

  const fieldList = useMemo(() => fields, [fields]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size={size}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="button" onClick={save}>
            {submitLabel ?? t('save')}
          </Button>
        </>
      }
    >
      {companyPicker ? (
        <CompanyCreatePicker
          className="mb-4"
          value={createTarget}
          onChange={setCreateTarget}
        />
      ) : null}
      <div className={cn('grid gap-3', columns === 2 && 'sm:grid-cols-2')}>
        {fieldList.map((f) => {
          const span =
            columns === 2 && (f.fullWidth || fieldList.length === 1) ? 'sm:col-span-2' : undefined;
          return (
            <div key={f.key} className={span}>
              <Label>
                {f.label}
                {f.required ? <span className="mx-1 text-red-500">*</span> : null}
              </Label>
              {f.type === 'select' ? (
                <SearchableSelect
                  value={values[f.key] ?? ''}
                  onChange={(v) => setField(f.key, v)}
                  options={f.options ?? []}
                  searchThreshold={f.searchable ? 0 : 10}
                  placeholder={f.placeholder}
                />
              ) : f.type === 'checkbox' ? (
                <label className="mt-1 flex h-10 items-center gap-2 text-sm text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded-[calc(var(--radius-control)/2)] accent-[var(--accent)]"
                    checked={values[f.key] === '1'}
                    onChange={(e) => setField(f.key, e.target.checked ? '1' : '')}
                  />
                  {f.placeholder || f.label}
                </label>
              ) : f.type === 'readonly' ? (
                <div className="mt-1 flex h-10 items-center rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm tabular-nums text-[var(--text-secondary)]">
                  {values[f.key] || '—'}
                  {f.suffix ? <span className="ms-2 text-xs text-[var(--text-muted)]">{f.suffix}</span> : null}
                </div>
              ) : f.type === 'date' ? (
                <PreferredDateInput
                  value={values[f.key] ?? ''}
                  onChange={(iso) => setField(f.key, iso)}
                />
              ) : (
                <div className="relative">
                  <Input
                    required={f.required}
                    type={f.type === 'number' ? 'number' : 'text'}
                    value={values[f.key] ?? ''}
                    onChange={(e) => setField(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    min={f.min}
                    max={f.max}
                    step={f.step ?? (f.type === 'number' ? 'any' : undefined)}
                    dir={f.dir ?? (f.type === 'number' || f.dir === 'ltr' ? 'ltr' : undefined)}
                    className={cn(
                      f.type === 'number' || f.dir === 'ltr' ? 'text-left' : undefined,
                      f.suffix ? 'pe-14' : undefined
                    )}
                    inputMode={f.type === 'number' ? 'decimal' : undefined}
                  />
                  {f.suffix ? (
                    <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs text-[var(--text-muted)]">
                      {f.suffix}
                    </span>
                  ) : null}
                </div>
              )}
              {f.helper ? <p className="mt-1 text-[11px] text-[var(--text-muted)]">{f.helper}</p> : null}
            </div>
          );
        })}
      </div>
    </Dialog>
  );
}
