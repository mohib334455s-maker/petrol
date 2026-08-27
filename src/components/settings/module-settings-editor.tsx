'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import {
  SettingsCard,
  SettingsSaveBar,
  SettingsSection,
} from '@/components/settings/settings-kit';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useI18n } from '@/lib/i18n/store';
import { useModuleConfigStore } from '@/lib/settings/module-config-store';
import { useBusinessRulesStore } from '@/lib/business-rules';
import { DEFAULT_MODULE_SETTINGS } from '@/lib/settings/module-config';

type ModuleKey =
  | 'contracts'
  | 'parties'
  | 'wagons'
  | 'customers'
  | 'suppliers'
  | 'inventory'
  | 'shortage';

const META: Record<ModuleKey, { fa: string; en: string }> = {
  contracts: { fa: 'تنظیمات قراردادها', en: 'Contract settings' },
  parties: { fa: 'تنظیمات پارتی', en: 'Party settings' },
  wagons: { fa: 'تنظیمات واگن', en: 'Wagon settings' },
  customers: { fa: 'تنظیمات مشتریان', en: 'Customer settings' },
  suppliers: { fa: 'تنظیمات تأمین‌کنندگان', en: 'Supplier settings' },
  inventory: { fa: 'تنظیمات موجودی', en: 'Inventory settings' },
  shortage: { fa: 'تنظیمات کمبود', en: 'Shortage settings' },
};

export function ModuleSettingsEditor({ moduleKey }: { moduleKey: ModuleKey }) {
  const { tx } = useI18n();
  const modules = useModuleConfigStore((s) => s.modules);
  const setModuleSlice = useModuleConfigStore((s) => s.setModuleSlice);
  const setReceivable = useBusinessRulesStore((s) => s.setReceivableRecognition);
  const [dirty, setDirty] = useState(false);
  const meta = META[moduleKey];

  const save = () => {
    if (moduleKey === 'customers') {
      setReceivable(modules.customers.receivableRecognition);
    }
    setDirty(false);
  };

  const reset = () => {
    setModuleSlice(moduleKey, DEFAULT_MODULE_SETTINGS[moduleKey] as never);
    setDirty(true);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx(meta.fa, meta.en)}
      />
      <SettingsSection title={tx('پیکربندی', 'Configuration')}>
        {moduleKey === 'contracts' ? (
          <div className="grid gap-3 md:grid-cols-2">
            <SettingsCard title={tx('ارز پیش‌فرض', 'Default currency')} scope="COMPANY">
              <Input
                value={modules.contracts.defaultCurrency}
                onChange={(e) => {
                  setModuleSlice('contracts', { defaultCurrency: e.target.value });
                  setDirty(true);
                }}
              />
            </SettingsCard>
            <SettingsCard title={tx('انبار پیش‌فرض', 'Default warehouse')} scope="COMPANY">
              <Input
                value={modules.contracts.defaultWarehouseCode}
                onChange={(e) => {
                  setModuleSlice('contracts', { defaultWarehouseCode: e.target.value });
                  setDirty(true);
                }}
              />
            </SettingsCard>
            <SettingsCard title={tx('تأیید لازم', 'Approval required')} scope="COMPANY">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={modules.contracts.approvalRequired}
                  onChange={(e) => {
                    setModuleSlice('contracts', { approvalRequired: e.target.checked });
                    setDirty(true);
                  }}
                />
                Required
              </label>
            </SettingsCard>
            <SettingsCard title={tx('شماره‌گذاری خودکار', 'Auto numbering')} scope="COMPANY">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={modules.contracts.autoNumbering}
                  onChange={(e) => {
                    setModuleSlice('contracts', { autoNumbering: e.target.checked });
                    setDirty(true);
                  }}
                />
                Auto
              </label>
            </SettingsCard>
          </div>
        ) : null}

        {moduleKey === 'parties' ? (
          <div className="grid gap-3 md:grid-cols-2">
            <SettingsCard title={tx('تلرانس مقدار %', 'Qty tolerance %')} scope="COMPANY">
              <Input
                type="number"
                step="0.01"
                value={modules.parties.quantityTolerancePct}
                onChange={(e) => {
                  setModuleSlice('parties', { quantityTolerancePct: Number(e.target.value) });
                  setDirty(true);
                }}
              />
            </SettingsCard>
            <SettingsCard title={tx('آستانه کمبود %', 'Shortage threshold %')} scope="COMPANY">
              <Input
                type="number"
                step="0.01"
                value={modules.parties.shortageThresholdPct}
                onChange={(e) => {
                  setModuleSlice('parties', { shortageThresholdPct: Number(e.target.value) });
                  setDirty(true);
                }}
              />
            </SettingsCard>
          </div>
        ) : null}

        {moduleKey === 'wagons' ? (
          <SettingsCard
            title={tx('Workflow', 'Workflow')}
            description={modules.wagons.workflow.join(' → ')}
            scope="COMPANY"
          >
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={modules.wagons.blockInvalidTransitions}
                onChange={(e) => {
                  setModuleSlice('wagons', { blockInvalidTransitions: e.target.checked });
                  setDirty(true);
                }}
              />
              {tx('بلاک انتقال غیرمنطقی', 'Block invalid transitions')}
            </label>
          </SettingsCard>
        ) : null}

        {moduleKey === 'shortage' ? (
          <div className="grid gap-3 md:grid-cols-2">
            <SettingsCard title={tx('کمبود مجاز %', 'Allowed shortage %')} scope="COMPANY">
              <Input
                type="number"
                step="0.01"
                value={modules.shortage.allowedShortagePct}
                onChange={(e) => {
                  setModuleSlice('shortage', { allowedShortagePct: Number(e.target.value) });
                  setDirty(true);
                }}
              />
            </SettingsCard>
            <SettingsCard title={tx('بیش از آستانه', 'Over threshold')} scope="COMPANY">
              <Select
                value={modules.shortage.overThresholdAction}
                onChange={(e) => {
                  setModuleSlice('shortage', {
                    overThresholdAction: e.target.value as 'warning' | 'approval',
                  });
                  setDirty(true);
                }}
              >
                <option value="warning">{tx('هشدار', 'Warning')}</option>
                <option value="approval">{tx('تأیید', 'Approval')}</option>
              </Select>
            </SettingsCard>
          </div>
        ) : null}

        {moduleKey === 'customers' ? (
          <div className="grid gap-3 md:grid-cols-2">
            <SettingsCard
              title={tx('تشخیص دریافتنی', 'Receivable recognition')}
              description={tx('پیش‌فرض: On Sales Invoice', 'Default: On Sales Invoice')}
              scope="COMPANY"
            >
              <Select
                value={modules.customers.receivableRecognition}
                onChange={(e) => {
                  setModuleSlice('customers', {
                    receivableRecognition: e.target.value as
                      | 'on_sale_confirmation'
                      | 'on_sales_invoice',
                  });
                  setDirty(true);
                }}
              >
                <option value="on_sales_invoice">
                  {tx('هنگام فاکتور فروش', 'On Sales Invoice')}
                </option>
                <option value="on_sale_confirmation">
                  {tx('هنگام تأیید فروش', 'On Sale Confirmation')}
                </option>
              </Select>
            </SettingsCard>
            <SettingsCard title={tx('سقف اعتبار پیش‌فرض', 'Default credit limit')} scope="COMPANY">
              <Input
                type="number"
                value={modules.customers.defaultCreditLimit}
                onChange={(e) => {
                  setModuleSlice('customers', { defaultCreditLimit: Number(e.target.value) });
                  setDirty(true);
                }}
              />
            </SettingsCard>
            <SettingsCard title={tx('سطل‌های Aging', 'Aging buckets')} scope="COMPANY">
              <Input
                value={modules.customers.agingBuckets.join(',')}
                onChange={(e) => {
                  setModuleSlice('customers', {
                    agingBuckets: e.target.value.split(',').map((x) => Number(x.trim()) || 0),
                  });
                  setDirty(true);
                }}
              />
            </SettingsCard>
          </div>
        ) : null}

        {moduleKey === 'suppliers' ? (
          <SettingsCard title={tx('حالت تخصیص پرداخت', 'Payment allocation mode')} scope="COMPANY">
            <Select
              value={modules.suppliers.paymentAllocationMode}
              onChange={(e) => {
                setModuleSlice('suppliers', {
                  paymentAllocationMode: e.target.value as
                    | 'oldest_first'
                    | 'manual'
                    | 'selected_contract',
                });
                setDirty(true);
              }}
            >
              <option value="oldest_first">
                {tx('قدیمی‌ترین فاکتور اول', 'Oldest Invoice First')}
              </option>
              <option value="manual">{tx('دستی', 'Manual')}</option>
              <option value="selected_contract">
                {tx('قرارداد انتخاب‌شده', 'Selected Contract')}
              </option>
            </Select>
          </SettingsCard>
        ) : null}

        {moduleKey === 'inventory' ? (
          <div className="grid gap-3 md:grid-cols-2">
            <SettingsCard
              title={tx('روش هزینه', 'Cost method')}
              description={tx('پیشنهاد نفت: Specific Lot', 'Oil trade: Specific Lot')}
              scope="COMPANY"
            >
              <Select
                value={modules.inventory.costMethod}
                onChange={(e) => {
                  setModuleSlice('inventory', {
                    costMethod: e.target.value as 'fifo' | 'weighted_average' | 'specific_lot',
                  });
                  setDirty(true);
                }}
              >
                <option value="specific_lot">
                  {tx('لات یا قرارداد مشخص', 'Specific Lot / Contract')}
                </option>
                <option value="fifo">{tx('اولین ورودی، اولین خروجی', 'FIFO')}</option>
                <option value="weighted_average">
                  {tx('میانگین موزون', 'Weighted Average')}
                </option>
              </Select>
            </SettingsCard>
            <SettingsCard title={tx('کنترل ظرفیت', 'Capacity enforcement')} scope="COMPANY">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={modules.inventory.enforceCapacity}
                  onChange={(e) => {
                    setModuleSlice('inventory', { enforceCapacity: e.target.checked });
                    setDirty(true);
                  }}
                />
                {tx('بلاک Unload بیش از ظرفیت', 'Block unload over capacity')}
              </label>
            </SettingsCard>
          </div>
        ) : null}
      </SettingsSection>
      <SettingsSaveBar dirty={dirty} onSave={save} onReset={reset} />
    </div>
  );
}
