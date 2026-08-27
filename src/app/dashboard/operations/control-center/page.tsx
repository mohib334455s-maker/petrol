'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/shared/page-header';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { useI18n } from '@/lib/i18n/store';
import { useOpsStore } from '@/lib/ops-store';
import { normalizeParty } from '@/lib/stock-lots';
import { normalizeWagonStatus } from '@/lib/ops-lifecycle';
import { lotAvailable } from '@/lib/sales-flow';
import { formatCurrency, formatNumber, cn } from '@/lib/utils';
import type { OpsRow } from '@/lib/ops-store';
import { computeContractFinance } from '@/lib/purchase-architecture';

type StageKey =
  | 'origin'
  | 'in_transit'
  | 'border'
  | 'customs'
  | 'warehouse'
  | 'available'
  | 'reserved'
  | 'delivered';

const EMPTY_PARTIES: OpsRow[] = [];

const STAGES: Array<{ key: StageKey; fa: string; en: string; tone: string }> = [
  { key: 'origin', fa: 'مبدأ', en: 'Origin', tone: 'bg-[var(--surface-secondary)]' },
  { key: 'in_transit', fa: 'در راه', en: 'In Transit', tone: 'bg-sky-50' },
  { key: 'border', fa: 'مرز', en: 'Border', tone: 'bg-violet-50' },
  { key: 'customs', fa: 'گمرک', en: 'Customs', tone: 'bg-orange-50' },
  { key: 'warehouse', fa: 'تخلیه/ذخیره', en: 'Warehouse', tone: 'bg-amber-50' },
  { key: 'available', fa: 'موجود', en: 'Available', tone: 'bg-teal-50' },
  { key: 'reserved', fa: 'رزرو', en: 'Reserved', tone: 'bg-indigo-50' },
  { key: 'delivered', fa: 'تحویل', en: 'Delivered', tone: 'bg-emerald-50' },
];

function wagonStage(status: string): StageKey {
  const s = normalizeWagonStatus(status);
  if (['planned', 'loaded'].includes(s)) return 'origin';
  if (['departed', 'in_transit', 'delayed'].includes(s)) return 'in_transit';
  if (s === 'at_border') return 'border';
  if (['customs', 'released', 'missing_document'].includes(s)) return 'customs';
  if (['arrived', 'waiting_unload', 'unloading', 'unloaded'].includes(s)) return 'warehouse';
  if (s === 'closed') return 'warehouse';
  return 'in_transit';
}

export default function OperationsControlCenterPage() {
  const { tx, locale } = useI18n();
  const { company } = useCompanyStore();
  const wagons = useOpsStore((s) => s.wagons);
  const lots = useOpsStore((s) => s.stockLots);
  const partiesRaw = useOpsStore((s) => s.lists.parties ?? EMPTY_PARTIES);
  const sales = useOpsStore((s) => s.saleOrders);
  const deliveries = useOpsStore((s) => s.saleDeliveries);

  const contracts = useOpsStore((s) => s.contracts);
  const invoices = useOpsStore((s) => s.purchaseInvoices);
  const contractPayments = useOpsStore((s) => s.contractPayments);
  const businessTransactions = useOpsStore((s) => s.businessTransactions);

  const companyWagons = useMemo(
    () => wagons.filter((w) => matchesCompany(w.company, company)),
    [wagons, company]
  );
  const companyLots = useMemo(
    () => lots.filter((l) => matchesCompany(l.company, company) && l.status === 'active'),
    [lots, company]
  );
  const companySales = useMemo(
    () => sales.filter((s) => matchesCompany(s.company, company) && s.status !== 'cancelled'),
    [sales, company]
  );

  const buckets = useMemo(() => {
    const map: Record<StageKey, Array<{ id: string; title: string; sub: string; href: string; qty: number }>> = {
      origin: [],
      in_transit: [],
      border: [],
      customs: [],
      warehouse: [],
      available: [],
      reserved: [],
      delivered: [],
    };

    for (const w of companyWagons) {
      if (['cancelled', 'closed'].includes(normalizeWagonStatus(w.status))) continue;
      const stage = wagonStage(w.status);
      map[stage].push({
        id: `w-${w.id}`,
        title: w.wagonNumber,
        sub: `${w.partyNumber || ''} · ${w.product}`,
        href: `/dashboard/wagons/${w.id}`,
        qty: Number(w.originWeight) || Number(w.unloadedWeight) || 0,
      });
    }

    for (const l of companyLots) {
      const avail = lotAvailable(l.qty, l.reserved);
      if (avail > 0.0001) {
        map.available.push({
          id: `lot-a-${l.id}`,
          title: l.productName,
          sub: `${l.contractNumber} · ${l.warehouseName}`,
          href: `/dashboard/inventory`,
          qty: avail,
        });
      }
      if ((Number(l.reserved) || 0) > 0.0001) {
        map.reserved.push({
          id: `lot-r-${l.id}`,
          title: l.productName,
          sub: `${l.contractNumber} · ${tx('رزرو', 'reserved')}`,
          href: `/dashboard/sales`,
          qty: Number(l.reserved) || 0,
        });
      }
    }

    for (const d of deliveries.filter((x) => matchesCompany(x.company, company))) {
      map.delivered.push({
        id: `dl-${d.id}`,
        title: d.code,
        sub: `${d.customerName} · ${d.saleCode}`,
        href: `/dashboard/sales/deliveries`,
        qty: d.qty,
      });
    }

    return map;
  }, [companyWagons, companyLots, deliveries, company, tx]);

  const totals = {
    transit: buckets.in_transit.reduce((s, x) => s + x.qty, 0),
    border: buckets.border.reduce((s, x) => s + x.qty, 0) + buckets.customs.reduce((s, x) => s + x.qty, 0),
    available: buckets.available.reduce((s, x) => s + x.qty, 0),
    reserved: buckets.reserved.reduce((s, x) => s + x.qty, 0),
    delivered: buckets.delivered.reduce((s, x) => s + x.qty, 0),
    openSales: companySales.reduce((s, o) => s + Math.max(0, o.qty - o.deliveredQty), 0),
    parties: partiesRaw.filter((p) => {
      const n = normalizeParty(p);
      return matchesCompany(n.company, company);
    }).length,
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title={tx('مرکز کنترل عملیات', 'Operations Control Center')}
        description={tx(
          'نمای زنده مسیر کالا: مبدأ تا تحویل — بدون پرش بین صفحات.',
          'Live pipeline from origin to delivery — one screen for ops control.'
        )}
      />

      <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: tx('در راه', 'In transit'), value: totals.transit },
          { label: tx('مرز/گمرک', 'Border/Customs'), value: totals.border },
          { label: tx('موجود آزاد', 'Available'), value: totals.available },
          { label: tx('رزرو', 'Reserved'), value: totals.reserved },
          { label: tx('تحویل‌شده', 'Delivered'), value: totals.delivered },
          { label: tx('مانده تحویل فروش', 'Remaining delivery'), value: totals.openSales },
        ].map((m) => (
          <Card key={m.label} className="rounded-xl border-[var(--border)] shadow-none">
            <CardContent className="p-3">
              <p className="text-[11px] font-semibold text-slate-500">{m.label}</p>
              <p className="num mt-0.5 text-lg font-bold text-slate-900">
                {formatNumber(m.value, 0)} T
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="rounded-xl border-[var(--border)] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold">
            {tx('خلاصه مالی قراردادهای فعال', 'Active contracts — finance')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 p-4 pt-0">
          {contracts
            .filter((c) => matchesCompany(c.company, company))
            .slice(0, 8)
            .map((c) => {
              const fin = computeContractFinance({
                contract: c,
                invoices: invoices.filter((i) => i.contractId === c.id),
                payments: contractPayments.filter((p) => p.contractId === c.id),
                businessTransactions,
              });
              return (
                <Link
                  key={c.id}
                  href={`/dashboard/contracts/${c.id}?tab=finance`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2 text-sm hover:border-[var(--accent)]/35 hover:bg-[var(--accent-soft)]"
                >
                  <span className="font-semibold text-slate-800">{c.number}</span>
                  <span className="text-xs text-slate-500">{c.supplierName}</span>
                  <span className="ms-auto flex flex-wrap gap-3 text-xs tabular-nums">
                    <span>
                      {Math.round(fin.receivedPct)}% {tx('دریافت', 'Recv')}
                    </span>
                    <span>
                      {Math.round(fin.invoicedPct)}% {tx('بل', 'Inv')}
                    </span>
                    <span>
                      {Math.round(fin.paidPct)}% {tx('پرداخت', 'Paid')}
                    </span>
                    <span className="font-medium text-rose-700">
                      {tx('مانده', 'Due')}:{' '}
                      {formatCurrency(
                        fin.outstandingInvoices ||
                          Math.max(0, fin.contractValue - fin.totalPaid)
                      )}
                    </span>
                  </span>
                </Link>
              );
            })}
          {contracts.filter((c) => matchesCompany(c.company, company)).length === 0 ? (
            <p className="text-xs text-slate-400">—</p>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex gap-3 overflow-x-auto pb-2">
        {STAGES.map((stage) => (
          <div
            key={stage.key}
            className={cn(
              'min-w-[200px] max-w-[220px] flex-1 rounded-xl border border-[var(--border)] p-2',
              stage.tone
            )}
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <h3 className="text-xs font-bold text-slate-700">
                {locale === 'en' ? stage.en : stage.fa}
              </h3>
              <span className="num rounded-md bg-[var(--surface-primary)]/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                {buckets[stage.key].length}
              </span>
            </div>
            <div className="max-h-[420px] space-y-1.5 overflow-y-auto">
              {buckets[stage.key].length === 0 ? (
                <p className="px-1 py-4 text-center text-[11px] text-slate-400">—</p>
              ) : (
                buckets[stage.key].slice(0, 40).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="block rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-primary)] px-2 py-1.5 shadow-sm transition hover:border-[var(--accent)]/45"
                  >
                    <p className="truncate text-xs font-semibold text-slate-800">{item.title}</p>
                    <p className="truncate text-[10px] text-slate-500">{item.sub}</p>
                    {item.qty > 0 ? (
                      <p className="num mt-0.5 text-[10px] font-bold text-teal-700">
                        {formatNumber(item.qty, 1)} T
                      </p>
                    ) : null}
                  </Link>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      <Card className="rounded-xl border-[var(--border)] shadow-none">
        <CardHeader className="py-3">
          <CardTitle className="text-sm">
            {tx('میان‌برهای عملیات', 'Operations shortcuts')}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 pb-4">
          {[
            { href: '/dashboard/contracts', label: tx('قراردادها', 'Contracts') },
            { href: '/dashboard/parties', label: tx('پارتی‌ها', 'Parties') },
            { href: '/dashboard/wagons', label: tx('واگن‌ها', 'Wagons') },
            { href: '/dashboard/foreign-arrivals', label: tx('وارده خارجی', 'Foreign arrivals') },
            { href: '/dashboard/wagons/unload', label: tx('تخلیه', 'Unload') },
            { href: '/dashboard/warehouses/transfers', label: tx('انتقال ذخیره', 'Transfers') },
            { href: '/dashboard/sales', label: tx('فروش', 'Sales') },
            { href: '/dashboard/sales/deliveries', label: tx('بارگیری', 'Deliveries') },
          ].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[var(--accent)]/45 hover:bg-[var(--accent-soft)]"
            >
              {l.label}
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
