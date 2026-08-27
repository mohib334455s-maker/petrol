'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { DetailPageShell } from '@/components/design-system';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { useOpsStore } from '@/lib/ops-store';
import { useI18n } from '@/lib/i18n/store';
import {
  WAGON_STATUSES,
  wagonStatusLabel,
  normalizeWagonStatus,
} from '@/lib/ops-lifecycle';
import { wagonShortage, wagonShortagePct } from '@/lib/wagons';
import { contractStatusTone } from '@/components/ops/ops-ui';
import { formatNumber } from '@/lib/utils';
import { use, useState } from 'react';

export default function WagonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const wagonId = Number(id);
  const { locale, tx } = useI18n();
  const wagon = useOpsStore((s) => s.wagons.find((w) => w.id === wagonId));
  const setWagonStatus = useOpsStore((s) => s.setWagonStatus);
  const [tab, setTab] = useState('overview');

  if (!wagon) {
    return (
      <div className="space-y-4">
        <p className="text-[var(--text-secondary)]">{tx('واگن یافت نشد', 'Wagon not found')}</p>
        <Link href="/dashboard/wagons">
          <Button variant="outline">{tx('بازگشت', 'Back')}</Button>
        </Link>
      </div>
    );
  }

  const shortage = wagonShortage(wagon);
  const pct = wagonShortagePct(wagon);

  const tabs = [
    { id: 'overview', label: tx('نمای کلی', 'Overview') },
    { id: 'timeline', label: tx('تایم‌لاین', 'Timeline') },
    { id: 'weights', label: tx('وزن‌ها', 'Weights') },
    { id: 'costs', label: tx('هزینه‌ها', 'Costs') },
  ];

  return (
    <DetailPageShell
      hero={{
        title: `${tx('واگن', 'Wagon')} ${wagon.wagonNumber}`,
        subtitle: `${wagon.contractNumber} · ${wagon.partyNumber} · ${wagon.product}`,
        badges: [
          {
            label: wagonStatusLabel(wagon.status, locale),
            tone: contractStatusTone(wagon.status),
          },
        ],
        meta: [
          { label: tx('تأمین‌کننده', 'Supplier'), value: wagon.supplierName },
          { label: tx('مبدأ', 'Origin'), value: `${wagon.originCountry} / ${wagon.originStation}` },
        ],
        metrics: [
          { label: tx('کسری', 'Shortage'), value: formatNumber(shortage, 2), tone: shortage > 0 ? 'warning' : 'default' },
          { label: tx('درصد کسری', 'Shortage %'), value: `${formatNumber(pct, 1)}%` },
          { label: 'ETA', value: wagon.eta || '—' },
          { label: tx('محل فعلی', 'Location'), value: wagon.currentLocation || '—' },
        ],
        actions: (
          <div className="flex flex-wrap gap-2 max-sm:sticky max-sm:bottom-2 max-sm:z-10 max-sm:bg-[var(--card-bg)] max-sm:p-2">
            <Select
              className="max-w-xs"
              value={normalizeWagonStatus(wagon.status)}
              onChange={(e) =>
                setWagonStatus(wagon.id, e.target.value as (typeof WAGON_STATUSES)[number])
              }
            >
              {WAGON_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {wagonStatusLabel(s, locale)}
                </option>
              ))}
            </Select>
            <Link href={`/dashboard/wagons/unload?wagonId=${wagon.id}`}>
              <Button>{tx('تخلیه', 'Unload')}</Button>
            </Link>
            <Link href="/dashboard/wagons">
              <Button variant="outline">
                <ArrowRight className="h-4 w-4" />
                {tx('لیست', 'List')}
              </Button>
            </Link>
          </div>
        ),
      }}
      tabs={tabs}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'overview' ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { l: tx('مرز', 'Border'), v: wagon.border || '—' },
            { l: tx('گدام', 'Warehouse'), v: wagon.warehouseName || '—' },
            { l: tx('رسیدن', 'Arrived'), v: wagon.arrivedAt || '—' },
            { l: tx('تخلیه', 'Unloaded at'), v: wagon.unloadedAt || '—' },
          ].map((x) => (
            <Card key={x.l} className="border-[var(--border)] bg-[var(--card-bg)] shadow-none">
              <CardContent className="p-4">
                <p className="type-card-label">{x.l}</p>
                <p className="mt-1 text-sm font-bold text-[var(--text-primary)]">{x.v}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === 'timeline' ? (
        <ol className="space-y-3 rounded-[var(--card-radius)] border border-[var(--border)] bg-[var(--card-bg)] p-5">
          {[...wagon.timeline].reverse().map((ev) => (
            <li key={ev.at + ev.status} className="flex gap-3 text-sm">
              <span className="shrink-0 font-mono text-xs text-[var(--text-muted)]">{ev.at}</span>
              <span className="text-[var(--text-primary)]">
                {wagonStatusLabel(ev.status, locale)}
                {ev.note ? ` — ${ev.note}` : ''}
              </span>
            </li>
          ))}
        </ol>
      ) : null}

      {tab === 'weights' ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { l: tx('بارگیری', 'Loaded'), v: wagon.originWeight },
            { l: tx('مرز', 'Border'), v: wagon.borderWeight },
            { l: tx('تخلیه', 'Unloaded'), v: wagon.unloadedWeight },
            { l: tx('کسری', 'Shortage'), v: shortage },
          ].map((x) => (
            <Card key={x.l} className="border-[var(--border)] bg-[var(--card-bg)] shadow-none">
              <CardContent className="p-4">
                <p className="type-card-label">{x.l}</p>
                <p className="type-value mt-1 text-base">{formatNumber(Number(x.v) || 0, 2)}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === 'costs' ? (
        <Card className="border-[var(--border)] bg-[var(--card-bg)] shadow-none">
          <CardContent className="p-5 text-sm text-[var(--text-secondary)]">
            {tx('هزینه‌های واگن از روزنامچه و قرارداد پیگیری می‌شود.', 'Wagon costs are tracked via journal and contract.')}
          </CardContent>
        </Card>
      ) : null}
    </DetailPageShell>
  );
}
