'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import {
  SettingsCard,
  SettingsField,
  SettingsSaveBar,
  SettingsSection,
} from '@/components/settings/settings-kit';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/store';
import type { DocumentNumbering } from '@/lib/admin/types';

function preview(n: DocumentNumbering, company = 'ARYA', year = 2026) {
  const parts = [n.prefix];
  if (n.includeCompany) parts.push(company);
  if (n.includeYear) parts.push(String(year));
  parts.push(String(1).padStart(n.padLength, '0'));
  return parts.join('-');
}

export default function NumberingSettingsPage() {
  const { tx } = useI18n();
  const [rows, setRows] = useState<DocumentNumbering[]>([]);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/system?kind=settings')
      .then((r) => r.json())
      .then((d) => setRows(d.numbering ?? []))
      .catch(() => undefined);
  }, []);

  const save = async () => {
    const res = await fetch('/api/admin/system', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'settings', settings: { numbering: rows } }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error);
      return;
    }
    setDirty(false);
    setMsg(tx('شماره‌گذاری ذخیره شد', 'Numbering saved'));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('شماره‌گذاری اسناد', 'Document numbering')}
        description={tx(
          'Server-side — Duplicate ایجاد نمی‌شود. نمونه زنده زیر هر نوع سند.',
          'Server-side — no duplicates. Live preview under each doc type.'
        )}
      />
      <SettingsSection title={tx('توالی‌ها', 'Sequences')}>
        <div className="space-y-3">
          {rows.map((n, idx) => (
            <SettingsCard
              key={n.docType}
              title={n.docType}
              description={tx('پیش‌نمایش', 'Preview') + ': ' + preview(n)}
              scope="COMPANY"
            >
              <div className="grid gap-3 md:grid-cols-4">
                <SettingsField label="Prefix">
                  <Input
                    value={n.prefix}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx] = { ...n, prefix: e.target.value };
                      setRows(next);
                      setDirty(true);
                    }}
                  />
                </SettingsField>
                <SettingsField label="Pad">
                  <Input
                    type="number"
                    value={n.padLength}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx] = { ...n, padLength: Number(e.target.value) };
                      setRows(next);
                      setDirty(true);
                    }}
                  />
                </SettingsField>
                <label className="flex items-end gap-2 pb-2 text-sm">
                  <input
                    type="checkbox"
                    checked={n.includeCompany}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx] = { ...n, includeCompany: e.target.checked };
                      setRows(next);
                      setDirty(true);
                    }}
                  />
                  Company
                </label>
                <label className="flex items-end gap-2 pb-2 text-sm">
                  <input
                    type="checkbox"
                    checked={n.includeYear}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx] = { ...n, includeYear: e.target.checked };
                      setRows(next);
                      setDirty(true);
                    }}
                  />
                  Year
                </label>
              </div>
              <p className="mt-2 font-mono text-sm text-[var(--accent)]">{preview(n)}</p>
            </SettingsCard>
          ))}
        </div>
      </SettingsSection>
      <SettingsSaveBar dirty={dirty} onSave={save} message={msg} />
    </div>
  );
}
