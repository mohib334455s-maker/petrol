'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { MetricStrip, StatusPill } from '@/components/ops/ops-ui';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { useOpsStore } from '@/lib/ops-store';
import { useI18n } from '@/lib/i18n/store';
import {
  DEFAULT_SHORTAGE_THRESHOLD_PCT,
  shortagePct,
} from '@/lib/ops-lifecycle';
import {
  wagonBorderShortage,
  wagonShortage,
  wagonWarehouseLegShortage,
} from '@/lib/wagons';
import { formatNumber } from '@/lib/utils';
import { Input } from '@/components/ui/input';

export default function ShortagesPage() {
  const { tx } = useI18n();
  const { company } = useCompanyStore();
  const wagons = useOpsStore((s) => s.wagons);
  const [threshold, setThreshold] = useState(String(DEFAULT_SHORTAGE_THRESHOLD_PCT));
  const thr = Number(threshold) || DEFAULT_SHORTAGE_THRESHOLD_PCT;

  const rows = useMemo(() => {
    return wagons
      .filter((w) => matchesCompany(w.company, company))
      .filter((w) => (Number(w.unloadedWeight) || 0) > 0 || (Number(w.borderWeight) || 0) > 0)
      .map((w) => {
        const originBorder = wagonBorderShortage(w);
        const borderWh = wagonWarehouseLegShortage(w);
        const originWh = wagonShortage(w);
        const pct = shortagePct(Number(w.originWeight) || 0, Number(w.unloadedWeight) || 0);
        return {
          w,
          originBorder,
          borderWh,
          originWh,
          pct,
          alert: pct > thr,
        };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [wagons, company, thr]);

  const alertCount = rows.filter((r) => r.alert).length;
  const totalLoss = rows.reduce((s, r) => s + r.originWh + (Number(r.w.wasteWeight) || 0), 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={tx('کسری و ضایعات', 'Shortage & loss')}
        description={tx(
          'کسری در مراحل Origin→Border، Border→Warehouse و Origin→Warehouse؛ هشدار بالای آستانه.',
          'Shortages across Origin→Border, Border→Warehouse and Origin→Warehouse with threshold alerts.'
        )}
      />

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-500">
            {tx('آستانه مجاز کسری ٪', 'Allowed shortage %')}
          </p>
          <Input
            className="mt-1 w-32 num"
            type="number"
            step="0.01"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
          />
        </div>
      </div>

      <MetricStrip
        items={[
          { label: tx('رکوردها', 'Records'), value: rows.length },
          { label: tx('هشدار', 'Alerts'), value: alertCount, tone: 'danger' },
          {
            label: tx('جمع کسری Origin→WH', 'Total Origin→WH'),
            value: formatNumber(totalLoss, 2),
            tone: 'gold',
          },
        ]}
      />

      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-primary)]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tx('واگن', 'Wagon')}</TableHead>
              <TableHead>{tx('قرارداد', 'Contract')}</TableHead>
              <TableHead>{tx('پارتی', 'Party')}</TableHead>
              <TableHead>{tx('تأمین‌کننده', 'Supplier')}</TableHead>
              <TableHead>{tx('مبدأ ← مرز', 'Origin → Border')}</TableHead>
              <TableHead>{tx('مرز ← ذخیره', 'Border → Warehouse')}</TableHead>
              <TableHead>{tx('مبدأ ← ذخیره', 'Origin → Warehouse')}</TableHead>
              <TableHead>%</TableHead>
              <TableHead>{tx('وضعیت', 'Flag')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-slate-500">
                  {tx('کسری ثبت‌شده‌ای نیست', 'No shortage records yet')}
                </TableCell>
              </TableRow>
            ) : (
              rows.map(({ w, originBorder, borderWh, originWh, pct, alert }) => (
                <TableRow key={w.id} className={alert ? 'bg-rose-50/40' : undefined}>
                  <TableCell>
                    <Link
                      href={`/dashboard/wagons/${w.id}`}
                      className="font-bold text-teal-700 hover:underline num"
                    >
                      {w.wagonNumber}
                    </Link>
                  </TableCell>
                  <TableCell className="num">{w.contractNumber}</TableCell>
                  <TableCell className="num">{w.partyNumber}</TableCell>
                  <TableCell>{w.supplierName}</TableCell>
                  <TableCell className="num">{formatNumber(originBorder, 3)}</TableCell>
                  <TableCell className="num">{formatNumber(borderWh, 3)}</TableCell>
                  <TableCell className="num">{formatNumber(originWh, 3)}</TableCell>
                  <TableCell className="num font-bold">{formatNumber(pct, 2)}%</TableCell>
                  <TableCell>
                    {alert ? (
                      <StatusPill
                        label={tx(`هشدار > ${thr}%`, `Alert > ${thr}%`)}
                        tone="rose"
                      />
                    ) : (
                      <StatusPill label={tx('عادی', 'OK')} tone="emerald" />
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
