'use client';

import { useMemo } from 'react';
import { useOpsStore } from '@/lib/ops-store';
import { computePartyFinance } from '@/lib/purchase-architecture';
import { normalizeParty } from '@/lib/stock-lots';
import { computePartyMetrics } from '@/lib/contract-metrics';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';
import type { OpsRow } from '@/lib/ops-store';

export function PartyFinancePanel({
  partyId,
  partyRaw,
}: {
  partyId: number;
  partyRaw: Record<string, unknown>;
}) {
  const { tx, locale } = useI18n();
  const contracts = useOpsStore((s) => s.contracts);
  const invoices = useOpsStore((s) => s.purchaseInvoices);
  const expenses = useOpsStore((s) => s.expenseEntries);
  const wagons = useOpsStore((s) => s.wagons);
  const lots = useOpsStore((s) => s.stockLots);
  const saleOrders = useOpsStore((s) => s.saleOrders);

  const party = useMemo(() => normalizeParty(partyRaw as OpsRow), [partyRaw]);
  const contract = contracts.find((c) => c.id === party.contractId);

  const partyWagons = useMemo(
    () => wagons.filter((w) => w.partyId === partyId),
    [wagons, partyId]
  );
  const partyLots = useMemo(
    () => lots.filter((l) => l.partyId === partyId),
    [lots, partyId]
  );
  const live = useMemo(
    () => computePartyMetrics({ party, wagons: partyWagons, lots: partyLots }),
    [party, partyWagons, partyLots]
  );

  const salesRevenue = useMemo(() => {
    return saleOrders
      .filter((o) => o.partyId === partyId && o.status !== 'cancelled')
      .reduce((s, o) => s + (Number(o.amount) || 0), 0);
  }, [saleOrders, partyId]);

  const fin = useMemo(() => {
    const unloadedQty = Number(live?.unloaded) || party.unloaded.qty;
    const arrivedQty = Number(live?.arrived) || party.arrived.qty;
    const shortageQty = Number(live?.shortage) || party.shortage.qty;
    const wasteQty = Number(live?.waste) || party.waste.qty;
    const soldQty = Number(live?.sold) || party.sold.qty;
    return computePartyFinance({
      plannedQty: party.plannedQty,
      unloadedQty,
      arrivedQty,
      contractRate: contract?.pricePerUnit || 0,
      partyId,
      contractId: contract?.id || party.contractId,
      invoices,
      expenses,
      shortageQty,
      wasteQty,
      salesRevenue,
      soldQty,
    });
  }, [contract, party, live, invoices, expenses, partyId, salesRevenue]);

  const rows: Array<{ fa: string; en: string; v: string }> = [
    { fa: 'مقدار برنامه‌ای', en: 'Planned qty', v: formatNumber(fin.plannedQty, 2) },
    { fa: 'رسید واقعی', en: 'Actual received', v: formatNumber(fin.actualReceived, 2) },
    { fa: 'تخلیه واقعی', en: 'Actual unloaded', v: formatNumber(fin.actualUnloaded, 2) },
    { fa: 'ارزش خرید', en: 'Purchase value', v: formatCurrency(fin.purchaseValue) },
    { fa: 'جمع بل', en: 'Total invoiced', v: formatCurrency(fin.totalInvoiced) },
    { fa: 'جمع پرداخت', en: 'Total paid', v: formatCurrency(fin.totalPaid) },
    { fa: 'مانده', en: 'Outstanding', v: formatCurrency(fin.outstanding) },
    { fa: 'مصارف', en: 'Expenses', v: formatCurrency(fin.expenses) },
    { fa: 'کرایه', en: 'Freight', v: formatCurrency(fin.freight) },
    { fa: 'گمرک', en: 'Customs', v: formatCurrency(fin.customs) },
    { fa: 'تخلیه', en: 'Unloading', v: formatCurrency(fin.unloadingCosts) },
    { fa: 'هزینه واگن', en: 'Wagon costs', v: formatCurrency(fin.wagonCosts) },
    { fa: 'کسری (مقدار)', en: 'Shortage qty', v: formatNumber(fin.shortageQty, 2) },
    { fa: 'ارزش کسری', en: 'Shortage value', v: formatCurrency(fin.shortageValue) },
    { fa: 'ارزش ضایعات', en: 'Waste value', v: formatCurrency(fin.wasteValue) },
    { fa: 'Landed Cost', en: 'Landed cost', v: formatCurrency(fin.landedCost) },
    { fa: 'بهای فی تن', en: 'Cost/ton', v: formatCurrency(fin.costPerTon) },
    { fa: 'عواید فروش', en: 'Sales revenue', v: formatCurrency(fin.salesRevenue) },
    { fa: 'مفاد تحقق‌یافته', en: 'Realized profit', v: formatCurrency(fin.realizedProfit) },
    { fa: 'مفاد فی تن', en: 'Profit/ton', v: formatNumber(fin.profitPerTon, 2) },
  ];

  const partyExpenses = expenses.filter((e) => e.partyId === partyId);

  return (
    <div className="space-y-5">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { fa: 'ارزش', en: 'Value', v: formatCurrency(fin.purchaseValue) },
          { fa: 'تخلیه', en: 'Unloaded', v: formatNumber(fin.actualUnloaded, 1) },
          { fa: 'مصارف', en: 'Expenses', v: formatCurrency(fin.expenses) },
          { fa: 'بهای/تن', en: 'Cost/ton', v: formatCurrency(fin.costPerTon) },
          { fa: 'فروش', en: 'Sold revenue', v: formatCurrency(fin.salesRevenue) },
          { fa: 'مفاد', en: 'Profit', v: formatCurrency(fin.realizedProfit) },
        ].map((c) => (
          <div key={c.en} className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-3">
            <p className="text-[11px] text-[var(--text-muted)]">{locale === 'en' ? c.en : c.fa}</p>
            <p className="mt-1 text-sm font-bold tabular-nums">{c.v}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card-bg)]">
        <table className="w-full text-sm">
          <tbody>
            {rows.map((r) => (
              <tr key={r.en} className="border-b border-[var(--border-subtle)]">
                <td className="px-3 py-2 text-[var(--text-secondary)]">{locale === 'en' ? r.en : r.fa}</td>
                <td className="px-3 py-2 text-end font-medium tabular-nums">{r.v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section>
        <h3 className="mb-2 text-sm font-bold">{tx('مصارف پارتی', 'Party expenses')}</h3>
        <ul className="space-y-1 text-sm">
          {partyExpenses.length === 0 ? (
            <li className="text-[var(--text-muted)]">—</li>
          ) : (
            partyExpenses.map((e) => (
              <li key={e.id} className="flex justify-between gap-2 border-b border-[var(--border-subtle)] py-1">
                <span>{e.expenseType} · {e.details}</span>
                <span className="tabular-nums">
                  {formatCurrency(Number(e.taken || 0) + Number(e.given || 0))}
                </span>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
