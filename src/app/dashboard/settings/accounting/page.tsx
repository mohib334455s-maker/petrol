'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import {
  SettingsCard,
  SettingsSaveBar,
  SettingsSection,
} from '@/components/settings/settings-kit';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/store';
import { useModuleConfigStore } from '@/lib/settings/module-config-store';

export default function AccountingSettingsPage() {
  const { tx } = useI18n();
  const accounting = useModuleConfigStore((s) => s.modules.accounting);
  const setModuleSlice = useModuleConfigStore((s) => s.setModuleSlice);
  const [dirty, setDirty] = useState(false);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('تنظیمات حسابداری', 'Accounting settings')}
        description={tx('دوره مالی، ارز پایه، گرد کردن، Auto Post', 'Fiscal year, base currency, rounding, auto post')}
      />
      <SettingsSection title={tx('عمومی', 'General')}>
        <div className="grid gap-3 md:grid-cols-2">
          <SettingsCard title={tx('شروع سال مالی (ماه)', 'Fiscal year start month')} scope="COMPANY">
            <Input
              type="number"
              min={1}
              max={12}
              value={accounting.fiscalYearStartMonth}
              onChange={(e) => {
                setModuleSlice('accounting', { fiscalYearStartMonth: Number(e.target.value) });
                setDirty(true);
              }}
            />
          </SettingsCard>
          <SettingsCard title={tx('ارز پایه حسابداری', 'Accounting base currency')} scope="COMPANY">
            <Input
              value={accounting.baseCurrency}
              onChange={(e) => {
                setModuleSlice('accounting', { baseCurrency: e.target.value });
                setDirty(true);
              }}
            />
          </SettingsCard>
          <SettingsCard title={tx('دقت گرد کردن', 'Rounding precision')} scope="COMPANY">
            <Input
              type="number"
              value={accounting.roundingPrecision}
              onChange={(e) => {
                setModuleSlice('accounting', { roundingPrecision: Number(e.target.value) });
                setDirty(true);
              }}
            />
          </SettingsCard>
          <SettingsCard title={tx('ثبت خودکار', 'Auto post')} scope="COMPANY">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={accounting.autoPostEnabled}
                onChange={(e) => {
                  setModuleSlice('accounting', { autoPostEnabled: e.target.checked });
                  setDirty(true);
                }}
              />
              {tx('فعال', 'Enabled')}
            </label>
          </SettingsCard>
        </div>
      </SettingsSection>
      <SettingsSaveBar dirty={dirty} onSave={() => setDirty(false)} />
    </div>
  );
}
