'use client';

import { use, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Boxes, Wallet } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DetailPageShell } from '@/components/design-system';
import { MetricStrip } from '@/components/ops/ops-ui';
import { useOpsStore } from '@/lib/ops-store';
import { cashNet } from '@/lib/storage-ledger';
import { portLabel, unitLabel } from '@/lib/catalog-master';
import { useI18n } from '@/lib/i18n/store';
import { formatCurrency, formatNumber } from '@/lib/utils';

export default function StorageChoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const warehouseId = Number(id);
  const { tx, locale } = useI18n();
  const [tab, setTab] = useState('overview');
  const warehouseEntities = useOpsStore((s) => s.warehouseEntities);
  const ports = useOpsStore((s) => s.ports);
  const stockLotsAll = useOpsStore((s) => s.stockLots);
  const storageGoodsMovesAll = useOpsStore((s) => s.storageGoodsMoves);
  const storageCashEntriesAll = useOpsStore((s) => s.storageCashEntries);
  const warehouse = useMemo(
    () => warehouseEntities.find((w) => w.id === warehouseId),
    [warehouseEntities, warehouseId]
  );
  const lots = useMemo(
    () => stockLotsAll.filter((l) => l.warehouseId === warehouseId),
    [stockLotsAll, warehouseId]
  );
  const moves = useMemo(
    () => storageGoodsMovesAll.filter((m) => m.warehouseId === warehouseId),
    [storageGoodsMovesAll, warehouseId]
  );
  const cash = useMemo(
    () => storageCashEntriesAll.filter((e) => e.warehouseId === warehouseId),
    [storageCashEntriesAll, warehouseId]
  );

  if (!warehouse) {
    return (
      <div className="space-y-3">
        <p>{tx('ذخیره یافت نشد.', 'Storage not found.')}</p>
        <Link href="/dashboard/warehouses">
          <Button variant="outline">{tx('بازگشت', 'Back')}</Button>
        </Link>
      </div>
    );
  }

  const qty = lots.reduce((s, l) => s + l.qty, 0);
  const cashBal = cash.reduce((s, e) => s + cashNet(e), 0);
  const capacityUnit = warehouse.capacityUnit || lots[0]?.unit || 'تن';
  const port = warehouse.port || warehouse.location || '';
  const portText = portLabel(port, locale, ports) || '—';

  const tabs = [
    { id: 'overview', label: tx('نمای کلی', 'Overview') },
    { id: 'goods', label: tx('بخش جنسی', 'Goods') },
    { id: 'cash', label: tx('بخش نقدی', 'Cash') },
  ];

  return (
    <DetailPageShell
      hero={{
        title: warehouse.name,
        subtitle: tx(
          `بندر: ${portText} · ظرفیت: ${formatNumber(warehouse.capacity || 0, 0)} ${unitLabel(capacityUnit, locale)} · ${warehouse.type || 'ذخیره'}`,
          `Port: ${portText} · Capacity: ${formatNumber(warehouse.capacity || 0, 0)} ${unitLabel(capacityUnit, locale)} · ${warehouse.type || 'Storage'}`
        ),
        meta: [
          { label: tx('بندر', 'Port'), value: portText },
          { label: tx('نوع', 'Type'), value: warehouse.type || tx('ذخیره', 'Storage') },
          { label: tx('حرکت‌ها', 'Movements'), value: String(moves.length) },
        ],
        metrics: [
          {
            label: tx('ظرفیت', 'Capacity'),
            value: `${formatNumber(warehouse.capacity || 0, 0)} ${unitLabel(capacityUnit, locale)}`,
          },
          {
            label: tx('موجودی فعلی', 'Current stock'),
            value: `${formatNumber(qty, 3)} ${unitLabel(capacityUnit, locale)}`,
            tone: 'success',
          },
          { label: tx('مانده نقدی', 'Cash balance'), value: formatCurrency(cashBal) },
          { label: tx('اقلام نقدی', 'Cash lines'), value: String(cash.length) },
        ],
        actions: (
          <Link href="/dashboard/warehouses">
            <Button variant="outline" size="sm">
              <ArrowRight className="ms-2 h-4 w-4" />
              {tx('فهرست ذخایر', 'Storage list')}
            </Button>
          </Link>
        ),
      }}
      tabs={tabs}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'overview' ? (
        <MetricStrip items={[
          { label: tx('بندر', 'Port'), value: portText },
          { label: tx('حرکت‌های جنسی', 'Goods movements'), value: moves.length },
          { label: tx('اقلام نقدی', 'Cash lines'), value: cash.length },
        ]} />
      ) : null}

      <div className={`grid gap-4 ${tab === 'overview' ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
        {tab !== 'cash' ? (
        <Link href={`/dashboard/warehouses/${warehouseId}/goods`} className="block">
          <Card className="h-full border-[var(--border)] bg-[var(--card-bg)] transition hover:border-[var(--accent)]/40">
            <CardContent className="flex flex-col gap-4 p-6">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <Boxes className="h-7 w-7" />
              </span>
              <div>
                <h2 className="text-xl font-extrabold">{tx('بخش جنسی', 'Goods section')}</h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">
                  {tx(
                    'تخلیه به ذخیره و بارگیری از ذخیره. موجودی با واحد کالا (تن، کارتن، خریطه…).',
                    'Unload into the depot and load out. Stock uses each product unit (ton, carton, bag…).'
                  )}
                </p>
              </div>
              <p className="num text-2xl font-extrabold text-[var(--text-primary)]">
                {formatNumber(qty, 3)}
                <span className="ms-2 text-sm font-medium text-[var(--text-muted)]">
                  {unitLabel(capacityUnit, locale)}
                </span>
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {tx(`${moves.length} حرکت ثبت‌شده`, `${moves.length} movement(s)`)}
              </p>
            </CardContent>
          </Card>
        </Link>
        ) : null}

        {tab !== 'goods' ? (
        <Link href={`/dashboard/warehouses/${warehouseId}/cash`} className="block">
          <Card className="h-full border-[var(--border)] bg-[var(--card-bg)] transition hover:border-[var(--accent)]/40">
            <CardContent className="flex flex-col gap-4 p-6">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--info-soft)] text-[var(--info)]">
                <Wallet className="h-7 w-7" />
              </span>
              <div>
                <h2 className="text-xl font-extrabold">{tx('بخش نقدی', 'Cash section')}</h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">
                  {tx(
                    'طلب و پرداخت ذخیره، و سنجش کرایه ذخیره.',
                    'Storage claims, payments, and storage rent assessment.'
                  )}
                </p>
              </div>
              <p className="num text-2xl font-extrabold text-[var(--text-primary)]">{formatCurrency(cashBal)}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {tx(`${cash.length} قلم نقدی`, `${cash.length} cash line(s)`)}
              </p>
            </CardContent>
          </Card>
        </Link>
        ) : null}
      </div>
    </DetailPageShell>
  );
}
