'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { SettingsSaveBar } from '@/components/settings/settings-kit';
import { useI18n, useUiStore } from '@/lib/i18n/store';
import type { DocumentNumbering, SystemGeneralSettings } from '@/lib/admin/types';

export default function SystemGeneralPage() {
  const { tx } = useI18n();
  const setCalendarType = useUiStore((s) => s.setCalendarType);
  const setLocale = useUiStore((s) => s.setLocale);
  const setBaseCurrency = useUiStore((s) => s.setBaseCurrency);
  const [settings, setSettings] = useState<SystemGeneralSettings | null>(null);
  const [numbering, setNumbering] = useState<DocumentNumbering[]>([]);
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    fetch('/api/admin/system?kind=settings')
      .then((r) => r.json())
      .then((d) => {
        setSettings(d.settings);
        setNumbering(d.numbering ?? []);
        setPrefs(d.notificationPrefs ?? {});
      })
      .catch(() => undefined);
  }, []);

  const save = async () => {
    const res = await fetch('/api/admin/system', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'settings',
        settings: { settings, numbering, notificationPrefs: prefs },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error);
      return;
    }
    if (settings) {
      setCalendarType(settings.calendar);
      setLocale(settings.language);
      setBaseCurrency(settings.baseCurrency);
    }
    setMsg(tx('ذخیره شد', 'Saved'));
    setDirty(false);
  };

  if (!settings) return <div className="p-8 text-sm text-[var(--text-muted)]">…</div>;

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('تنظیمات عمومی سیستم', 'System general settings')}
        description={tx(
          'تقویم، ارز پایه، زبان، قالب عدد، انبار/صندوق پیش‌فرض و اعلان‌ها',
          'Calendar, base currency, language, number format, defaults and notifications'
        )}
      />
      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="grid gap-3 p-5 md:grid-cols-3">
          <div>
            <Label>{tx('تقویم', 'Calendar')}</Label>
            <Select
              value={settings.calendar}
              onChange={(e) => {
                setSettings({ ...settings, calendar: e.target.value as 'jalali' | 'gregorian' });
                setDirty(true);
              }}
            >
              <option value="jalali">{tx('شمسی (پیش‌فرض)', 'Jalali (default)')}</option>
              <option value="gregorian">{tx('میلادی', 'Gregorian')}</option>
            </Select>
          </div>
          <div>
            <Label>{tx('زبان', 'Language')}</Label>
            <Select
              value={settings.language}
              onChange={(e) => {
                setSettings({ ...settings, language: e.target.value as 'fa' | 'en' });
                setDirty(true);
              }}
            >
              <option value="fa">{tx('فارسی', 'Persian')}</option>
              <option value="en">{tx('انگلیسی', 'English')}</option>
            </Select>
          </div>
          <div>
            <Label>{tx('ارز پایه', 'Base currency')}</Label>
            <Input
              value={settings.baseCurrency}
              onChange={(e) => {
                setSettings({ ...settings, baseCurrency: e.target.value });
                setDirty(true);
              }}
            />
          </div>
          <div>
            <Label>{tx('منطقه زمانی', 'Timezone')}</Label>
            <Input
              value={settings.timezone}
              onChange={(e) => {
                setSettings({ ...settings, timezone: e.target.value });
                setDirty(true);
              }}
            />
          </div>
          <div>
            <Label>{tx('دقت اعشار', 'Decimal precision')}</Label>
            <Input
              type="number"
              value={settings.decimalPrecision}
              onChange={(e) => {
                setSettings({ ...settings, decimalPrecision: Number(e.target.value) });
                setDirty(true);
              }}
            />
          </div>
          <div>
            <Label>{tx('انبار پیش‌فرض', 'Default warehouse')}</Label>
            <Input
              value={settings.defaultWarehouseCode ?? ''}
              onChange={(e) => {
                setSettings({ ...settings, defaultWarehouseCode: e.target.value });
                setDirty(true);
              }}
            />
          </div>
          <div>
            <Label>{tx('صندوق پیش‌فرض', 'Default cash')}</Label>
            <Input
              value={settings.defaultCashAccount ?? ''}
              onChange={(e) => {
                setSettings({ ...settings, defaultCashAccount: e.target.value });
                setDirty(true);
              }}
            />
          </div>
          <div>
            <Label>{tx('بانک پیش‌فرض', 'Default bank')}</Label>
            <Input
              value={settings.defaultBank ?? ''}
              onChange={(e) => {
                setSettings({ ...settings, defaultBank: e.target.value });
                setDirty(true);
              }}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="p-5">
          <h3 className="mb-3 font-bold">{tx('تنظیمات اسناد / Number sequences', 'Document numbering')}</h3>
          <div className="space-y-3">
            {numbering.map((n, idx) => (
              <div key={n.docType} className="grid gap-2 rounded-lg border border-[var(--border-subtle)] p-3 md:grid-cols-5">
                <div className="text-sm font-medium">{n.docType}</div>
                <Input
                  value={n.prefix}
                  onChange={(e) => {
                    const next = [...numbering];
                    next[idx] = { ...n, prefix: e.target.value };
                    setNumbering(next);
                    setDirty(true);
                  }}
                />
                <label className="flex items-center gap-1 text-xs">
                  <input
                    type="checkbox"
                    checked={n.includeCompany}
                    onChange={(e) => {
                      const next = [...numbering];
                      next[idx] = { ...n, includeCompany: e.target.checked };
                      setNumbering(next);
                      setDirty(true);
                    }}
                  />
                  Company
                </label>
                <label className="flex items-center gap-1 text-xs">
                  <input
                    type="checkbox"
                    checked={n.includeYear}
                    onChange={(e) => {
                      const next = [...numbering];
                      next[idx] = { ...n, includeYear: e.target.checked };
                      setNumbering(next);
                      setDirty(true);
                    }}
                  />
                  Year
                </label>
                <Input
                  type="number"
                  value={n.padLength}
                  onChange={(e) => {
                    const next = [...numbering];
                    next[idx] = { ...n, padLength: Number(e.target.value) };
                    setNumbering(next);
                    setDirty(true);
                  }}
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="p-5">
          <h3 className="mb-3 font-bold">{tx('ترجیحات اعلان', 'Notification preferences')}</h3>
          <div className="grid gap-2 md:grid-cols-2">
            {Object.entries(prefs).map(([k, v]) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={v}
                  onChange={(e) => {
                    setPrefs({ ...prefs, [k]: e.target.checked });
                    setDirty(true);
                  }}
                />
                {k}
                {k === 'backup_failed' ? (
                  <span className="text-xs text-rose-600">(Critical)</span>
                ) : null}
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      <SettingsSaveBar dirty={dirty} onSave={() => void save()} message={msg} />
    </div>
  );
}
