'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import {
  SettingsCard,
  SettingsField,
  SettingsSaveBar,
  SettingsSection,
} from '@/components/settings/settings-kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useI18n } from '@/lib/i18n/store';

type CustomField = {
  id: string;
  entity: string;
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select' | 'checkbox';
  required: boolean;
  options?: string;
};

export default function CustomFieldsPage() {
  const { tx } = useI18n();
  const [fields, setFields] = useState<CustomField[]>([]);
  const [draft, setDraft] = useState<Omit<CustomField, 'id'>>({
    entity: 'customer',
    key: '',
    label: '',
    type: 'text',
    required: false,
    options: '',
  });
  const [dirty, setDirty] = useState(false);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('فیلدهای سفارشی', 'Custom fields')}
        description={tx(
          'فیلدهای هسته‌ای Business قابل غیرفعال شدن نیستند — فقط فیلدهای اضافی',
          'Core business fields cannot be disabled — additional fields only'
        )}
      />
      <SettingsCard title={tx('فیلد جدید', 'New field')} scope="COMPANY">
        <div className="grid gap-3 md:grid-cols-3">
          <SettingsField label={tx('موجودیت', 'Entity')}>
            <Select
              value={draft.entity}
              onChange={(e) => setDraft({ ...draft, entity: e.target.value })}
            >
              <option value="customer">{tx('مشتری', 'Customer')}</option>
              <option value="supplier">{tx('تأمین‌کننده', 'Supplier')}</option>
              <option value="contract">{tx('قرارداد', 'Contract')}</option>
              <option value="product">{tx('کالا', 'Product')}</option>
            </Select>
          </SettingsField>
          <SettingsField label={tx('کلید', 'Key')}>
            <Input value={draft.key} onChange={(e) => setDraft({ ...draft, key: e.target.value })} />
          </SettingsField>
          <SettingsField label={tx('برچسب', 'Label')}>
            <Input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
          </SettingsField>
          <SettingsField label={tx('نوع', 'Type')}>
            <Select
              value={draft.type}
              onChange={(e) =>
                setDraft({ ...draft, type: e.target.value as CustomField['type'] })
              }
            >
              <option value="text">{tx('متن', 'Text')}</option>
              <option value="number">{tx('عدد', 'Number')}</option>
              <option value="date">{tx('تاریخ', 'Date')}</option>
              <option value="select">{tx('انتخاب', 'Select')}</option>
              <option value="checkbox">{tx('چک‌باکس', 'Checkbox')}</option>
            </Select>
          </SettingsField>
          <label className="flex items-end gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              checked={draft.required}
              onChange={(e) => setDraft({ ...draft, required: e.target.checked })}
            />
            {tx('الزامی', 'Required')}
          </label>
          <div className="flex items-end">
            <Button
              onClick={() => {
                if (!draft.key || !draft.label) return;
                setFields([...fields, { ...draft, id: `cf_${Date.now()}` }]);
                setDirty(true);
              }}
            >
              {tx('افزودن', 'Add')}
            </Button>
          </div>
        </div>
      </SettingsCard>
      <SettingsSection title={tx('فیلدهای تعریف‌شده', 'Defined fields')}>
        {fields.map((f) => (
          <SettingsCard key={f.id} title={f.label} description={`${f.entity}.${f.key} · ${f.type}`} scope="COMPANY" />
        ))}
        {!fields.length ? (
          <p className="text-sm text-[var(--text-muted)]">{tx('هنوز فیلدی نیست', 'No fields yet')}</p>
        ) : null}
      </SettingsSection>
      <SettingsSaveBar dirty={dirty} onSave={() => setDirty(false)} />
    </div>
  );
}
