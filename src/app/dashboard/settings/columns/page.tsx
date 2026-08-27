'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { SettingsCard, SettingsSection } from '@/components/settings/settings-kit';
import { ColumnConfigurator } from '@/components/settings/column-configurator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/store';
import { useAuthStore } from '@/lib/auth-store';
import {
  useSettingsPrefsStore,
  type ColumnPref,
} from '@/lib/settings/prefs-store';

const CUSTOMER_COLS: ColumnPref[] = [
  { key: 'code', label: 'Code', visible: true },
  { key: 'name', label: 'Name', visible: true },
  { key: 'phone', label: 'Phone', visible: true },
  { key: 'balance', label: 'Balance', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'lastPayment', label: 'Last Payment', visible: false },
];

const WAGON_COLS: ColumnPref[] = [
  { key: 'code', label: 'Code', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'product', label: 'Product', visible: true },
  { key: 'qty', label: 'Qty', visible: true },
  { key: 'eta', label: 'ETA', visible: false },
];

export default function ColumnsViewsPage() {
  const { tx } = useI18n();
  const email = useAuthStore((s) => s.email);
  const role = useAuthStore((s) => s.role);
  const views = useSettingsPrefsStore((s) => s.views);
  const saveView = useSettingsPrefsStore((s) => s.saveView);
  const deleteView = useSettingsPrefsStore((s) => s.deleteView);
  const [viewName, setViewName] = useState('');
  const [module, setModule] = useState('customers');

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('ستون‌ها و نماهای ذخیره‌شده', 'Columns & saved views')}
        description={tx(
          'Show/Hide، Reorder، Persist کاربر — Admin می‌تواند Shared View بسازد',
          'Show/Hide, reorder, user persist — Admin can create shared views'
        )}
      />

      <SettingsSection title={tx('پیکربندی ستون', 'Column configuration')}>
        <div className="flex flex-wrap gap-3">
          <SettingsCard title={tx('مشتریان', 'Customers')} scope="USER">
            <ColumnConfigurator module="customers" defaults={CUSTOMER_COLS} />
          </SettingsCard>
          <SettingsCard title={tx('واگن‌ها', 'Wagons')} scope="USER">
            <ColumnConfigurator module="wagons" defaults={WAGON_COLS} />
          </SettingsCard>
        </div>
      </SettingsSection>

      <SettingsSection title={tx('Saved Views', 'Saved Views')}>
        <SettingsCard title={tx('ذخیره نمای فعلی', 'Save current view')} scope="USER">
          <div className="flex flex-wrap gap-2">
            <Input
              className="max-w-xs"
              placeholder={tx('مثلاً بل‌های پرداخت‌نشده', 'e.g. Unpaid invoices')}
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
            />
            <select
              className="rounded-lg border border-[var(--border)] bg-[var(--input-bg)] px-2 text-sm"
              value={module}
              onChange={(e) => setModule(e.target.value)}
            >
              <option value="customers">{tx('مشتریان', 'Customers')}</option>
              <option value="wagons">{tx('واگن‌ها', 'Wagons')}</option>
              <option value="contracts">{tx('قراردادها', 'Contracts')}</option>
            </select>
            <Button
              onClick={() => {
                if (!viewName.trim()) return;
                saveView({
                  name: viewName.trim(),
                  module,
                  columns: module === 'wagons' ? WAGON_COLS : CUSTOMER_COLS,
                  shared: role === 'admin',
                  createdBy: email || 'user',
                });
                setViewName('');
              }}
            >
              {tx('ذخیره', 'Save')}
            </Button>
          </div>
        </SettingsCard>

        <div className="mt-3 space-y-2">
          {views.map((v) => (
            <SettingsCard
              key={v.id}
              title={v.name}
              description={`${v.module}${v.shared ? ' · shared' : ''}`}
              scope={v.shared ? 'COMPANY' : 'USER'}
            >
              <Button size="sm" variant="ghost" onClick={() => deleteView(v.id)}>
                {tx('حذف', 'Delete')}
              </Button>
            </SettingsCard>
          ))}
          {!views.length ? (
            <p className="text-sm text-[var(--text-muted)]">
              {tx('نمایی ذخیره نشده', 'No saved views')}
            </p>
          ) : null}
        </div>
      </SettingsSection>
    </div>
  );
}
