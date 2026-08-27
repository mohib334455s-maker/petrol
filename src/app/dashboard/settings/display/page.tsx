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
import { useI18n, useUiStore } from '@/lib/i18n/store';

export default function DisplaySettingsPage() {
  const { tx } = useI18n();
  const locale = useUiStore((s) => s.locale);
  const setLocale = useUiStore((s) => s.setLocale);
  const colorMode = useUiStore((s) => s.colorMode);
  const setColorMode = useUiStore((s) => s.setColorMode);
  const dashShowBanks = useUiStore((s) => s.dashShowBanks);
  const dashShowAlerts = useUiStore((s) => s.dashShowAlerts);
  const setDashShowBanks = useUiStore((s) => s.setDashShowBanks);
  const setDashShowAlerts = useUiStore((s) => s.setDashShowAlerts);
  const [lang, setLang] = useState(locale);
  const [theme, setTheme] = useState(colorMode);
  const [banks, setBanks] = useState(dashShowBanks);
  const [alerts, setAlerts] = useState(dashShowAlerts);
  const [dirty, setDirty] = useState(false);

  const save = () => {
    setLocale(lang);
    setColorMode(theme);
    setDashShowBanks(banks);
    setDashShowAlerts(alerts);
    setDirty(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('زبان و نمایش', 'Language & display')}
        description={tx('زبان UI، تم روشن/تیره، ویجت‌های داشبورد', 'UI language, light/dark theme, dashboard widgets')}
      />
      <SettingsSection title={tx('نمایش', 'Display')}>
        <div className="grid gap-3 md:grid-cols-2">
          <SettingsCard title={tx('زبان', 'Language')} scope="USER">
            <SettingsField label={tx('زبان رابط', 'UI language')}>
              <Select
                value={lang}
                onChange={(e) => {
                  setLang(e.target.value as 'fa' | 'en');
                  setDirty(true);
                }}
              >
                <option value="fa">{tx('فارسی', 'Persian')}</option>
                <option value="en">{tx('انگلیسی', 'English')}</option>
              </Select>
            </SettingsField>
          </SettingsCard>
          <SettingsCard title={tx('تم', 'Theme')} description={tx('Dark/Light کامل', 'Full dark/light')} scope="USER">
            <SettingsField label={tx('تم', 'Theme')}>
              <Select
                value={theme}
                onChange={(e) => {
                  setTheme(e.target.value as typeof colorMode);
                  setDirty(true);
                }}
              >
                <option value="light">{tx('روشن', 'Light')}</option>
                <option value="emerald-dark">{tx('تیره', 'Dark')}</option>
              </Select>
            </SettingsField>
          </SettingsCard>
          <SettingsCard title={tx('ویجت داشبورد', 'Dashboard widgets')} scope="USER">
            <div className="space-y-2 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={banks}
                  onChange={(e) => {
                    setBanks(e.target.checked);
                    setDirty(true);
                  }}
                />
                {tx('بانک‌ها', 'Banks')}
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={alerts}
                  onChange={(e) => {
                    setAlerts(e.target.checked);
                    setDirty(true);
                  }}
                />
                {tx('هشدارها', 'Alerts')}
              </label>
            </div>
          </SettingsCard>
        </div>
      </SettingsSection>
      <SettingsSaveBar dirty={dirty} onSave={save} />
    </div>
  );
}
