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
import { useModuleConfigStore } from '@/lib/settings/module-config-store';
import {
  resolveApprovalRule,
  type ApprovalRule,
} from '@/lib/settings/module-config';

export default function ApprovalRulesPage() {
  const { tx } = useI18n();
  const rules = useModuleConfigStore((s) => s.approvalRules);
  const setApprovalRules = useModuleConfigStore((s) => s.setApprovalRules);
  const [draft, setDraft] = useState<ApprovalRule[]>(rules);
  const [dirty, setDirty] = useState(false);
  const [testAmount, setTestAmount] = useState(1200);
  const [testKind, setTestKind] = useState('expense');

  const resolved = resolveApprovalRule(draft, testKind, testAmount);

  const save = () => {
    setApprovalRules(draft);
    setDirty(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('قوانین تأیید', 'Approval rules')}
        description={tx(
          'مثلاً Expense < $500 → Auto · $500–$5,000 → Manager · > $5,000 → Admin',
          'e.g. Expense < $500 → Auto · $500–$5,000 → Manager · > $5,000 → Admin'
        )}
      />

      <SettingsCard title={tx('شبیه‌ساز قانون', 'Rule simulator')} scope="COMPANY">
        <div className="grid gap-3 md:grid-cols-3">
          <SettingsField label={tx('نوع', 'Kind')}>
            <Select value={testKind} onChange={(e) => setTestKind(e.target.value)}>
              <option value="expense">{tx('مصرف', 'Expense')}</option>
              <option value="supplier_payment">{tx('پرداخت تأمین‌کننده', 'Supplier payment')}</option>
              <option value="payment">{tx('پرداخت', 'Payment')}</option>
            </Select>
          </SettingsField>
          <SettingsField label={tx('مبلغ', 'Amount')}>
            <Input
              type="number"
              value={testAmount}
              onChange={(e) => setTestAmount(Number(e.target.value))}
            />
          </SettingsField>
          <div className="flex items-end text-sm">
            {resolved ? (
              <span>
                → {resolved.autoApprove ? tx('خودکار', 'Auto') : resolved.approverRole} ({resolved.steps} {tx('مرحله', 'step')})
              </span>
            ) : (
              <span className="text-[var(--text-muted)]">{tx('قانونی نیست', 'No rule')}</span>
            )}
          </div>
        </div>
      </SettingsCard>

      <SettingsSection title={tx('قوانین', 'Rules')}>
        <div className="space-y-3">
          {draft.map((r, idx) => (
            <SettingsCard key={r.id} title={r.name} scope="COMPANY">
              <div className="grid gap-2 md:grid-cols-5">
                <SettingsField label={tx('نوع', 'Kind')}>
                  <Input
                    value={r.entityKind}
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = { ...r, entityKind: e.target.value };
                      setDraft(next);
                      setDirty(true);
                    }}
                  />
                </SettingsField>
                <SettingsField label={tx('حداقل', 'Min')}>
                  <Input
                    type="number"
                    value={r.minAmount}
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = { ...r, minAmount: Number(e.target.value) };
                      setDraft(next);
                      setDirty(true);
                    }}
                  />
                </SettingsField>
                <SettingsField label={tx('حداکثر', 'Max')}>
                  <Input
                    type="number"
                    value={r.maxAmount ?? ''}
                    placeholder="∞"
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = {
                        ...r,
                        maxAmount: e.target.value === '' ? null : Number(e.target.value),
                      };
                      setDraft(next);
                      setDirty(true);
                    }}
                  />
                </SettingsField>
                <SettingsField label={tx('تأییدکننده', 'Approver')}>
                  <Select
                    value={r.approverRole}
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = { ...r, approverRole: e.target.value };
                      setDraft(next);
                      setDirty(true);
                    }}
                  >
                    <option value="auto">{tx('خودکار', 'Auto')}</option>
                    <option value="manager">{tx('مدیر', 'Manager')}</option>
                    <option value="admin">{tx('مدیر سیستم', 'Admin')}</option>
                  </Select>
                </SettingsField>
                <label className="flex items-end gap-2 pb-2 text-sm">
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = { ...r, enabled: e.target.checked };
                      setDraft(next);
                      setDirty(true);
                    }}
                  />
                  {tx('فعال', 'Enabled')}
                </label>
              </div>
            </SettingsCard>
          ))}
        </div>
        <Button
          variant="outline"
          className="mt-2"
          onClick={() => {
            setDraft([
              ...draft,
              {
                id: `rule_${Date.now()}`,
                name: tx('قانون جدید', 'New rule'),
                entityKind: 'expense',
                minAmount: 0,
                maxAmount: 100,
                currency: 'USD',
                approverRole: 'manager',
                steps: 1,
                autoApprove: false,
                enabled: true,
              },
            ]);
            setDirty(true);
          }}
        >
          {tx('قانون جدید', 'Add rule')}
        </Button>
      </SettingsSection>

      <SettingsSaveBar dirty={dirty} onSave={save} />
    </div>
  );
}
