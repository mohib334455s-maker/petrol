'use client';

import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { SettingsSaveBar } from '@/components/settings/settings-kit';
import { useI18n } from '@/lib/i18n/store';
import type { CurrencyRateConfig, CurrencyRateHistoryRow } from '@/lib/admin/types';

export default function CurrenciesSettingsPage() {
  const { tx } = useI18n();
  const [currencies, setCurrencies] = useState<CurrencyRateConfig[]>([]);
  const [history, setHistory] = useState<CurrencyRateHistoryRow[]>([]);
  const [edit, setEdit] = useState<CurrencyRateConfig | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/currencies');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'error');
    setCurrencies(data.currencies ?? []);
    setHistory(data.history ?? []);
  }, []);

  useEffect(() => {
    // Initial server synchronization hydrates currency configuration and history.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch((e) => setMsg(e.message));
  }, [load]);

  const save = async () => {
    if (!edit) return;
    const res = await fetch('/api/admin/currencies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(edit),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error);
      return;
    }
    setMsg(tx('ذخیره شد — نرخ پیش‌فرض از نرخ واقعی معامله جداست', 'Saved — default rate is separate from transaction rate'));
    setEdit(null);
    await load();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('ارزها و نرخ‌ها', 'Currencies & rates')}
        description={tx(
          'ارز پایه، حالت Fixed/Manual، تاریخچه نرخ — نرخ معامله می‌تواند جدا باشد',
          'Base currency, Fixed/Manual modes, rate history — transaction rate stays separate'
        )}
      />
      {msg ? <div className="rounded-lg bg-[var(--accent-soft)] px-4 py-2 text-sm text-[var(--accent)]">{msg}</div> : null}

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="overflow-x-auto p-5">
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="border-b text-xs text-[var(--text-muted)]">
                <th className="py-2 text-start">{tx('کد', 'Code')}</th>
                <th className="py-2 text-start">{tx('نام', 'Name')}</th>
                <th className="py-2 text-start">{tx('دقت اعشار', 'Decimals')}</th>
                <th className="py-2 text-start">{tx('پایه', 'Base')}</th>
                <th className="py-2 text-start">{tx('حالت', 'Mode')}</th>
                <th className="py-2 text-start">{tx('نرخ ثابت', 'Fixed rate')}</th>
                <th className="py-2 text-start" />
              </tr>
            </thead>
            <tbody>
              {currencies.map((c) => (
                <tr key={c.code} className="border-b border-[var(--border-subtle)]">
                  <td className="py-2 font-mono">{c.code}</td>
                  <td className="py-2">{c.name}</td>
                  <td className="py-2">{c.decimalPrecision}</td>
                  <td className="py-2">{c.isBaseCurrency ? '✓' : ''}</td>
                  <td className="py-2">{c.rateMode}</td>
                  <td className="py-2">{c.fixedRate ?? '—'}</td>
                  <td className="py-2">
                    <Button size="sm" variant="outline" onClick={() => setEdit({ ...c })}>
                      {tx('ویرایش', 'Edit')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {edit ? (
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="grid gap-3 p-5 md:grid-cols-3">
            <div>
              <Label>{tx('کد', 'Code')}</Label>
              <Input value={edit.code} disabled />
            </div>
            <div>
              <Label>{tx('نام', 'Name')}</Label>
              <Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </div>
            <div>
              <Label>{tx('حالت', 'Mode')}</Label>
              <Select
                value={edit.rateMode}
                onChange={(e) =>
                  setEdit({ ...edit, rateMode: e.target.value as CurrencyRateConfig['rateMode'] })
                }
              >
                <option value="manual">{tx('دستی', 'Manual')}</option>
                <option value="fixed">{tx('ثابت', 'Fixed')}</option>
                <option value="live">{tx('زنده (به‌زودی)', 'Live (soon)')}</option>
              </Select>
            </div>
            <div>
              <Label>{tx('نرخ', 'Rate')}</Label>
              <Input
                type="number"
                step="0.000001"
                value={edit.fixedRate ?? ''}
                onChange={(e) =>
                  setEdit({ ...edit, fixedRate: e.target.value === '' ? null : Number(e.target.value) })
                }
              />
            </div>
            <div>
              <Label>{tx('دقت اعشار', 'Decimals')}</Label>
              <Input
                type="number"
                value={edit.decimalPrecision}
                onChange={(e) => setEdit({ ...edit, decimalPrecision: Number(e.target.value) })}
              />
            </div>
            <label className="flex items-end gap-2 text-sm">
              <input
                type="checkbox"
                checked={edit.isBaseCurrency}
                onChange={(e) => setEdit({ ...edit, isBaseCurrency: e.target.checked })}
              />
              {tx('ارز پایه', 'Base currency')}
            </label>
          </CardContent>
        </Card>
      ) : null}

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="p-5">
          <h3 className="mb-3 font-bold">{tx('تاریخچه نرخ', 'Rate history')}</h3>
          <div className="space-y-2 text-sm">
            {history.slice(0, 20).map((h) => (
              <div key={h.id} className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] py-2">
                <span className="font-mono">{h.currencyCode}</span>
                <span>
                  {h.oldRate ?? '—'} → {h.newRate}
                </span>
                <span className="text-[var(--text-muted)]">{h.changedBy}</span>
                <span className="text-xs text-[var(--text-muted)]">
                  {new Date(h.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
            {!history.length ? (
              <p className="text-[var(--text-muted)]">{tx('هنوز تغییری ثبت نشده', 'No rate changes yet')}</p>
            ) : null}
          </div>
        </CardContent>
      </Card>
      <SettingsSaveBar
        dirty={Boolean(edit)}
        onSave={() => void save()}
        onReset={() => setEdit(null)}
        message={msg}
      />
    </div>
  );
}
