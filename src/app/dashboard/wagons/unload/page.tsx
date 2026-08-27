'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { companyIdForKey } from '@/lib/api/transactions-client';
import { useOpsStore } from '@/lib/ops-store';
import { useI18n } from '@/lib/i18n/store';
import { normalizeWagonStatus, shortagePct } from '@/lib/ops-lifecycle';
import { formatNumber } from '@/lib/utils';
import { todayIso } from '@/lib/purchase-flow';
import { notifyAdminChange } from '@/lib/activity-store';
import { SERVER_UNAVAILABLE_MSG } from '@/lib/runtime-flags';

export default function WagonUnloadPage() {
  const { tx } = useI18n();
  const { company } = useCompanyStore();
  const searchParams = useSearchParams();
  const wagons = useOpsStore((s) => s.wagons);
  const warehouses = useOpsStore((s) => s.warehouseEntities);

  const unloadable = useMemo(
    () =>
      wagons.filter((w) => {
        if (!matchesCompany(w.company, company)) return false;
        const s = normalizeWagonStatus(w.status);
        return ![
          'unloaded',
          'closed',
          'cancelled',
          'planned',
        ].includes(s);
      }),
    [wagons, company]
  );

  const initialId = searchParams.get('wagonId') || '';
  const [wagonId, setWagonId] = useState(initialId);
  const [warehouseId, setWarehouseId] = useState('');
  const [unloadedWeight, setUnloadedWeight] = useState('');
  const [wasteWeight, setWasteWeight] = useState('0');
  const [date, setDate] = useState(todayIso());
  const [time, setTime] = useState('12:00');
  const [doc, setDoc] = useState('');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const wagon = wagons.find((w) => String(w.id) === wagonId);
  const origin = Number(wagon?.originWeight) || 0;
  const unloaded = Number(unloadedWeight) || 0;
  const shortage = Math.max(0, origin - unloaded);
  const pct = shortagePct(origin, unloaded);

  const scopedWh = warehouses.filter((w) => matchesCompany(w.company, company));

  const submit = async () => {
    if (!wagon || !warehouseId || unloaded <= 0) {
      setMsg(tx('واگن، گدام و وزن تخلیه الزامی است', 'Wagon, warehouse and weight required'));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/wagons/${wagon.id}/unload`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          unloadedWeight: unloaded,
          warehouseId: Number(warehouseId),
          date,
          companyKey: company,
          companyId: companyIdForKey(company),
          notes: notes ? `${notes} @ ${time}` : `Unload @ ${time}`,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg((json as { error?: string }).error || SERVER_UNAVAILABLE_MSG);
        return;
      }
      notifyAdminChange({
        action: 'update',
        module: 'wagons',
        moduleFa: 'تخلیه واگن',
        moduleEn: 'Wagon unload',
        entityLabelFa: 'واگن',
        entityLabelEn: 'Wagon',
        entityName: wagon.wagonNumber,
        detailsFa: `تخلیه ${unloaded} — کسری ${shortage} (${formatNumber(pct, 2)}٪)`,
        detailsEn: `Unloaded ${unloaded} — shortage ${shortage} (${formatNumber(pct, 2)}%)`,
      });
      const lotId = (json as { data?: { lot?: { id?: number } } }).data?.lot?.id;
      setMsg(
        tx(
          `تخلیه تأیید شد. کسری: ${formatNumber(shortage, 3)} (${formatNumber(pct, 2)}٪).${lotId ? ` لات #${lotId}` : ''}`,
          `Unload confirmed. Shortage: ${formatNumber(shortage, 3)} (${formatNumber(pct, 2)}%).${lotId ? ` Lot #${lotId}` : ''}`
        )
      );
    } catch {
      setMsg(SERVER_UNAVAILABLE_MSG);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={tx('تخلیه واگن', 'Wagon unload')}
        description={tx(
          'وزن مبدأ خودکار است؛ فقط واقعیت تخلیه را وارد کنید. موجودی فقط از این تراکنش ساخته می‌شود.',
          'Origin weight is auto-filled; enter actual unload data. Stock is created only from this transaction.'
        )}
        actions={
          <Link href="/dashboard/wagons">
            <Button variant="outline">{tx('لیست واگن‌ها', 'Wagons list')}</Button>
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 p-5">
            <div>
              <Label>{tx('انتخاب واگن', 'Select wagon')}</Label>
              <Select
                className="mt-1.5"
                value={wagonId}
                onChange={(e) => {
                  setWagonId(e.target.value);
                  const w = wagons.find((x) => String(x.id) === e.target.value);
                  if (w?.warehouseId) setWarehouseId(String(w.warehouseId));
                }}
              >
                <option value="">{tx('انتخاب…', 'Select…')}</option>
                {unloadable.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.wagonNumber} — {w.contractNumber} / {w.partyNumber}
                  </option>
                ))}
              </Select>
            </div>

            {wagon ? (
              <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-sm">
                <p>
                  <strong>{tx('قرارداد', 'Contract')}:</strong> {wagon.contractNumber}
                </p>
                <p>
                  <strong>{tx('پارتی', 'Party')}:</strong> {wagon.partyNumber}
                </p>
                <p>
                  <strong>{tx('محصول', 'Product')}:</strong> {wagon.product}
                </p>
                <p>
                  <strong>{tx('وزن مبدأ', 'Origin weight')}:</strong>{' '}
                  <span className="num font-bold">{formatNumber(origin, 3)}</span>
                </p>
              </div>
            ) : null}

            <div>
              <Label>{tx('گدام / تانک مقصد', 'Dest warehouse / tank')}</Label>
              <Select
                className="mt-1.5"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
              >
                <option value="">{tx('انتخاب…', 'Select…')}</option>
                {scopedWh.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>{tx('وزن تخلیه', 'Unloaded weight')}</Label>
                <Input
                  className="mt-1.5 num"
                  type="number"
                  value={unloadedWeight}
                  onChange={(e) => setUnloadedWeight(e.target.value)}
                />
              </div>
              <div>
                <Label>{tx('ضایعات', 'Waste')}</Label>
                <Input
                  className="mt-1.5 num"
                  type="number"
                  value={wasteWeight}
                  onChange={(e) => setWasteWeight(e.target.value)}
                />
              </div>
              <div>
                <Label>{tx('تاریخ', 'Date')}</Label>
                <Input
                  className="mt-1.5"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div>
                <Label>{tx('ساعت', 'Time')}</Label>
                <Input
                  className="mt-1.5"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label>{tx('سند وزن', 'Weight document')}</Label>
              <Input className="mt-1.5" value={doc} onChange={(e) => setDoc(e.target.value)} />
            </div>
            <div>
              <Label>{tx('توضیحات', 'Notes')}</Label>
              <Input className="mt-1.5" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            <Button className="w-full" onClick={submit}>
              {tx('تأیید تخلیه و ساخت لات', 'Confirm unload & create lot')}
            </Button>
            {msg ? <p className="text-sm font-semibold text-teal-800">{msg}</p> : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5">
            <h3 className="text-base font-extrabold text-slate-900">
              {tx('محاسبه خودکار', 'Auto calculation')}
            </h3>
            <div className="grid gap-3">
              <div className="rounded-xl bg-[var(--surface-secondary)] px-4 py-3">
                <p className="text-xs text-slate-500">{tx('کسری', 'Shortage')}</p>
                <p className="text-2xl font-extrabold num text-slate-900">
                  {formatNumber(shortage, 3)}
                </p>
                <p className="text-xs text-slate-500">{tx('مبدأ − تخلیه‌شده', 'Origin − unloaded')}</p>
              </div>
              <div className="rounded-xl bg-[var(--surface-secondary)] px-4 py-3">
                <p className="text-xs text-slate-500">{tx('درصد کسری', 'Shortage %')}</p>
                <p className="text-2xl font-extrabold num text-rose-600">
                  {formatNumber(pct, 3)}%
                </p>
              </div>
              <p className="text-sm leading-6 text-slate-600">
                {tx(
                  'پس از تأیید، Stock Lot با منشأ Contract + Party + Wagon ساخته می‌شود و موجودی گدام افزایش می‌یابد.',
                  'After confirm, a Stock Lot keyed by Contract + Party + Wagon is created and warehouse stock increases.'
                )}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
