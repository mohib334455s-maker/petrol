'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { SettingsCard, SettingsSaveBar, SettingsSection } from '@/components/settings/settings-kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/store';

const DEFAULTS = [
  { code: 'DIESEL', name: 'Diesel' },
  { code: 'PETROL', name: 'Petrol' },
  { code: 'GAS', name: 'Gas' },
  { code: 'LPG', name: 'LPG' },
  { code: 'OIL', name: 'Oil' },
  { code: 'OTHER', name: 'Other' },
];

export default function ProductCategoriesPage() {
  const { tx } = useI18n();
  const [rows, setRows] = useState(DEFAULTS);
  const [dirty, setDirty] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('دسته‌بندی محصولات', 'Product categories')}
        description={tx('دسته‌های قابل تعریف توسط Admin', 'Admin-definable categories')}
      />
      <SettingsSection title={tx('دسته‌ها', 'Categories')}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <SettingsCard key={r.code} title={r.name} description={r.code} scope="SYSTEM">
              <Button
                size="sm"
                variant="ghost"
                className="text-rose-600"
                onClick={() => {
                  setRows(rows.filter((x) => x.code !== r.code));
                  setDirty(true);
                }}
              >
                {tx('حذف', 'Remove')}
              </Button>
            </SettingsCard>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Input
            className="w-32"
            placeholder="CODE"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <Input
            className="w-40"
            placeholder={tx('نام', 'Name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button
            onClick={() => {
              if (!code || !name) return;
              setRows([...rows, { code, name }]);
              setCode('');
              setName('');
              setDirty(true);
            }}
          >
            {tx('افزودن', 'Add')}
          </Button>
        </div>
      </SettingsSection>
      <SettingsSaveBar
        dirty={dirty}
        onSave={() => setDirty(false)}
        onReset={() => {
          setRows(DEFAULTS);
          setDirty(true);
        }}
      />
    </div>
  );
}
