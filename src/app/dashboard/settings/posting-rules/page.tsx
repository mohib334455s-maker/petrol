'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import {
  SettingsCard,
  SettingsField,
  SettingsSaveBar,
  SettingsSection,
} from '@/components/settings/settings-kit';
import { Select } from '@/components/ui/select';
import { useI18n } from '@/lib/i18n/store';
import { useModuleConfigStore } from '@/lib/settings/module-config-store';

export default function PostingRulesPage() {
  const { tx } = useI18n();
  const posting = useModuleConfigStore((s) => s.modules.posting);
  const setModuleSlice = useModuleConfigStore((s) => s.setModuleSlice);
  const [dirty, setDirty] = useState(false);

  const field = (key: keyof typeof posting, label: string) => (
    <SettingsCard key={key} title={label} scope="COMPANY">
      <SettingsField label={tx('حالت', 'Mode')}>
        <Select
          value={posting[key]}
          onChange={(e) => {
            setModuleSlice('posting', {
              [key]: e.target.value as 'auto' | 'pending_approval',
            });
            setDirty(true);
          }}
        >
          <option value="auto">{tx('ثبت خودکار', 'Auto post')}</option>
          <option value="pending_approval">{tx('در انتظار تأیید', 'Pending approval')}</option>
        </Select>
      </SettingsField>
    </SettingsCard>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('قوانین ثبت خودکار', 'Posting rules')}
        description={tx(
          'Customer Receipt → Auto · Expense → Pending — قابل تنظیم',
          'Customer receipt → Auto · Expense → Pending — configurable'
        )}
      />
      <SettingsSection title={tx('قوانین', 'Rules')}>
        <div className="grid gap-3 md:grid-cols-2">
          {field('customerReceipt', tx('دریافت مشتری', 'Customer receipt'))}
          {field('expense', tx('مصرف', 'Expense'))}
          {field('supplierPayment', tx('پرداخت تأمین‌کننده', 'Supplier payment'))}
          {field('stockAdjustment', tx('اصلاح موجودی', 'Stock adjustment'))}
        </div>
      </SettingsSection>
      <SettingsSaveBar dirty={dirty} onSave={() => setDirty(false)} />
    </div>
  );
}
