'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/shared/page-header';
import { ExportButtons } from '@/components/shared/export-buttons';
import { ExtraRow, MobileRecordCard, ResponsiveData } from '@/components/shared/mobile-record-card';
import { TableEmpty } from '@/components/shared/table-empty';
import { useCompanyStore } from '@/lib/company-store';
import { useOpsStore } from '@/lib/ops-store';
import { useBusinessRulesStore } from '@/lib/business-rules';
import { buildArAging, openFinancialReceivables } from '@/lib/customer-360';
import { Dialog } from '@/components/ui/dialog';
import { formatCurrency } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

export default function AccountsReceivablePage() {
  const { tx } = useI18n();
  const { company } = useCompanyStore();
  const recognition = useBusinessRulesStore((s) => s.receivableRecognition);
  const [search, setSearch] = useState('');
  const [drillId, setDrillId] = useState<number | null>(null);

  const customers = useOpsStore((s) => s.customers);
  const saleOrders = useOpsStore((s) => s.saleOrders);
  const saleDeliveries = useOpsStore((s) => s.saleDeliveries);
  const salesInvoices = useOpsStore((s) => s.salesInvoices);
  const customerGoodsLots = useOpsStore((s) => s.customerGoodsLots);
  const goodsResales = useOpsStore((s) => s.goodsResales);
  const businessTransactions = useOpsStore((s) => s.businessTransactions);

  const input = {
    customers,
    saleOrders,
    saleDeliveries,
    salesInvoices,
    customerGoodsLots,
    goodsResales,
    businessTransactions,
    company,
    recognition,
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return buildArAging(input).filter(
      (r) =>
        !q ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerCode.toLowerCase().includes(q)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    customers,
    saleOrders,
    saleDeliveries,
    salesInvoices,
    customerGoodsLots,
    goodsResales,
    businessTransactions,
    company,
    recognition,
    search,
  ]);

  const drillLines = useMemo(() => {
    if (drillId == null) return [];
    return openFinancialReceivables(input).filter((l) => {
      const cid =
        l.kind === 'invoice'
          ? salesInvoices.find((i) => i.id === l.id)?.customerId
          : saleOrders.find((s) => s.id === l.id)?.customerId;
      return cid === drillId;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drillId, salesInvoices, saleOrders, businessTransactions, recognition, company]);

  const totals = rows.reduce(
    (a, r) => ({
      total: a.total + r.totalReceivable,
      overdue: a.overdue + r.overdue,
    }),
    { total: 0, overdue: 0 }
  );

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title={tx('حسابات دریافتنی', 'Accounts receivable')}
        description={tx(
          'Aging حسابداری — طلب نقدی به تفکیک سررسید (نه خلاصه جنس)',
          'AR aging — cash receivables by due bucket (not goods summary)'
        )}
        actions={
          <ExportButtons
            filename="ar-aging"
            title={tx('سن طلب‌ها', 'AR Aging')}
            columns={[
              { key: 'customer', label: tx('مشتری', 'Customer') },
              { key: 'total', label: tx('کل', 'Total') },
              { key: 'notDue', label: tx('موعد نرسیده', 'Not due') },
              { key: 'd1', label: '1-30' },
              { key: 'd31', label: '31-60' },
              { key: 'd61', label: '61-90' },
              { key: 'd90', label: '90+' },
              { key: 'overdue', label: tx('سررسید گذشته', 'Overdue') },
            ]}
            rows={rows.map((r) => ({
              customer: r.customerName,
              total: r.totalReceivable,
              notDue: r.notDue,
              d1: r.d1_30,
              d31: r.d31_60,
              d61: r.d61_90,
              d90: r.d90plus,
              overdue: r.overdue,
            }))}
          />
        }
      />

      <p className="text-xs text-[var(--text-muted)]">
        {tx('شناسایی طلب', 'Receivable recognition')}:{' '}
        <strong>
          {recognition === 'on_sales_invoice'
            ? tx('روی بل فروش (Sales Invoice)', 'On Sales Invoice')
            : tx('روی تأیید فروش', 'On Sale Confirmation')}
        </strong>
        {' · '}
        {tx('ارزها با هم جمع نمی‌شوند', 'Currencies are not mixed')}
      </p>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{tx('کل طلب', 'Total AR')}</p>
          <p className="text-lg font-bold tabular-nums">{formatCurrency(totals.total)}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{tx('سررسید گذشته', 'Overdue')}</p>
          <p className="text-lg font-bold tabular-nums text-orange-800">
            {formatCurrency(totals.overdue)}
          </p>
        </div>
      </div>

      <Input
        className="max-w-xs rounded-xl"
        placeholder={tx('جستجو…', 'Search…')}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)]">
        <ResponsiveData
          table={
            <div className="table-scroll">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tx('مشتری', 'Customer')}</TableHead>
                    <TableHead>{tx('ارز', 'CCY')}</TableHead>
                    <TableHead className="text-end">{tx('کل', 'Total')}</TableHead>
                    <TableHead className="text-end">{tx('موعد نرسیده', 'Not due')}</TableHead>
                    <TableHead className="text-end">1–30</TableHead>
                    <TableHead className="text-end">31–60</TableHead>
                    <TableHead className="text-end">61–90</TableHead>
                    <TableHead className="text-end">90+</TableHead>
                    <TableHead className="text-end">{tx('سررسید گذشته', 'Overdue')}</TableHead>
                    <TableHead>{tx('آخرین پرداخت', 'Last pay')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableEmpty colSpan={10} message={tx('طلبی نیست', 'No AR')} />
                  ) : (
                    rows.map((r) => (
                      <TableRow key={`${r.customerId}-${r.currency}`}>
                        <TableCell>
                          <button
                            type="button"
                            className="font-semibold text-[var(--accent)] hover:underline"
                            onClick={() => setDrillId(r.customerId)}
                          >
                            {r.customerName}
                          </button>
                        </TableCell>
                        <TableCell className="text-xs">{r.currency}</TableCell>
                        <TableCell className="text-end tabular-nums font-bold">
                          <button
                            type="button"
                            className="hover:underline"
                            onClick={() => setDrillId(r.customerId)}
                          >
                            {formatCurrency(r.totalReceivable, r.currency)}
                          </button>
                        </TableCell>
                        <TableCell className="text-end tabular-nums">{formatCurrency(r.notDue, r.currency)}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatCurrency(r.d1_30, r.currency)}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatCurrency(r.d31_60, r.currency)}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatCurrency(r.d61_90, r.currency)}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatCurrency(r.d90plus, r.currency)}</TableCell>
                        <TableCell className="text-end tabular-nums font-semibold text-orange-800">
                          {formatCurrency(r.overdue, r.currency)}
                        </TableCell>
                        <TableCell className="text-xs text-[var(--text-muted)]">
                          {r.lastPayment || '—'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          }
          cards={
            <div className="space-y-2 p-3">
              {rows.map((r) => (
                <MobileRecordCard
                  key={r.customerId}
                  title={
                    <button type="button" className="text-start hover:underline" onClick={() => setDrillId(r.customerId)}>
                      {r.customerName}
                    </button>
                  }
                  subtitle={r.currency}
                  metrics={[
                    { label: tx('کل', 'Total'), value: formatCurrency(r.totalReceivable, r.currency) },
                    { label: tx('سررسید گذشته', 'Overdue'), value: formatCurrency(r.overdue, r.currency) },
                  ]}
                />
              ))}
            </div>
          }
        />
      </div>

      <Dialog
        open={drillId != null}
        onClose={() => setDrillId(null)}
        title={tx('جزئیات طلب', 'Receivable drill-down')}
      >
        <div className="max-h-[60vh] space-y-2 overflow-y-auto">
          {drillLines.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">{tx('ردیفی نیست', 'No lines')}</p>
          ) : (
            drillLines.map((l) => (
              <div
                key={l.key}
                className="rounded-xl border border-[var(--border)] px-3 py-2 text-sm"
              >
                <div className="flex justify-between gap-2">
                  <span className="font-mono text-xs font-bold">{l.code}</span>
                  <span className="tabular-nums font-semibold">
                    {formatCurrency(l.outstanding, l.currency)}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {l.kind} · {l.date}
                  {l.dueDate ? ` · due ${l.dueDate}` : ''} · {l.description}
                </p>
              </div>
            ))
          )}
          {drillId != null ? (
            <Link
              href={`/dashboard/customers/${drillId}`}
              className="block pt-2 text-center text-sm font-semibold text-[var(--accent)]"
            >
              {tx('پروفایل مشتری', 'Customer profile')}
            </Link>
          ) : null}
        </div>
      </Dialog>
    </div>
  );
}
