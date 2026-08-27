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
import { buildExposureMatrix } from '@/lib/customer-360';
import { cn, formatCurrency, formatNumber } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

const toneClass = {
  normal: 'border-emerald-200/80 bg-emerald-50/50',
  attention: 'border-amber-200/80 bg-amber-50/50',
  overdue: 'border-orange-200/80 bg-orange-50/60',
  severe: 'border-rose-200/80 bg-rose-50/60',
} as const;

export default function ReceivablesMatrixPage() {
  const { t, tx } = useI18n();
  const { company } = useCompanyStore();
  const recognition = useBusinessRulesStore((s) => s.receivableRecognition);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'cash' | 'goods' | 'name'>('cash');

  const customers = useOpsStore((s) => s.customers);
  const saleOrders = useOpsStore((s) => s.saleOrders);
  const saleDeliveries = useOpsStore((s) => s.saleDeliveries);
  const salesInvoices = useOpsStore((s) => s.salesInvoices);
  const customerGoodsLots = useOpsStore((s) => s.customerGoodsLots);
  const goodsResales = useOpsStore((s) => s.goodsResales);
  const businessTransactions = useOpsStore((s) => s.businessTransactions);

  const rows = useMemo(() => {
    let list = buildExposureMatrix({
      customers,
      saleOrders,
      saleDeliveries,
      salesInvoices,
      customerGoodsLots,
      goodsResales,
      businessTransactions,
      company,
      recognition,
    });
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) => r.customerName.toLowerCase().includes(q) || r.customerCode.toLowerCase().includes(q)
      );
    }
    if (sort === 'goods') list = [...list].sort((a, b) => b.goodsRemainingValue - a.goodsRemainingValue);
    else if (sort === 'name') list = [...list].sort((a, b) => a.customerName.localeCompare(b.customerName));
    else list = [...list].sort((a, b) => b.cashReceivable - a.cashReceivable);
    return list;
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
    sort,
  ]);

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title={t('pageReceivablesMatrix')}
        description={tx(
          'ماتریس ریسک — طلب نقدی (Receivable) + جنس نزد شرکت در یک نگاه مدیریتی',
          'Risk matrix — cash receivable + goods held, for management'
        )}
        actions={
          <ExportButtons
            filename="exposure-matrix"
            title={tx('طلب جنسی و نقدی', 'Cash & goods exposure')}
            columns={[
              { key: 'customer', label: tx('مشتری', 'Customer') },
              { key: 'cash', label: tx('طلب نقدی', 'Cash receivable') },
              { key: 'goodsQty', label: tx('جنس نزد شرکت', 'Goods held') },
              { key: 'goodsVal', label: tx('ارزش جنس', 'Goods value') },
              { key: 'status', label: tx('وضعیت', 'Status') },
            ]}
            rows={rows.map((r) => ({
              customer: r.customerName,
              cash: r.cashReceivable,
              goodsQty: r.goodsRemainingQty,
              goodsVal: r.goodsRemainingValue,
              status: r.creditStatus,
            }))}
          />
        }
      />

      <div className="grid gap-2 sm:grid-cols-2">
        <p className="rounded-xl border border-[var(--border)] bg-[var(--card-muted)]/50 px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
          <strong>{tx('طلب نقدی', 'Cash receivable')}:</strong>{' '}
          {tx(
            'مبلغی که مشتری بابت Sale/Invoice هنوز پرداخت نکرده است.',
            'Amount the customer still owes on sales/invoices.'
          )}
        </p>
        <p className="rounded-xl border border-[var(--border)] bg-[var(--card-muted)]/50 px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
          <strong>{tx('طلب جنسی', 'Goods claim')}:</strong>{' '}
          {tx(
            'کالایی که خریده شده ولی هنوز تحویل نشده / نزد شرکت مانده — بدهی پولی نیست.',
            'Goods purchased but not yet delivered / still held — not a cash debt.'
          )}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          className="max-w-xs rounded-xl"
          placeholder={tx('جستجوی مشتری…', 'Search customer…')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="h-10 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-xs"
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
        >
          <option value="cash">{tx('بیشترین طلب نقدی', 'Highest cash')}</option>
          <option value="goods">{tx('بیشترین ارزش جنس', 'Highest goods')}</option>
          <option value="name">{tx('نام', 'Name')}</option>
        </select>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)]">
        <ResponsiveData
          table={
            <div className="table-scroll">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tx('مشتری', 'Customer')}</TableHead>
                    <TableHead className="text-end">{tx('طلب نقدی', 'Cash receivable')}</TableHead>
                    <TableHead className="text-end">{tx('پیش‌پرداخت', 'Advance')}</TableHead>
                    <TableHead>{tx('جنس نزد شرکت', 'Goods held')}</TableHead>
                    <TableHead className="text-end">{tx('ارزش جنس', 'Goods value')}</TableHead>
                    <TableHead>{tx('وضعیت', 'Status')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableEmpty colSpan={6} message={tx('ریسکی ثبت نشده', 'No exposure rows')} />
                  ) : (
                    rows.map((r) => (
                      <TableRow key={r.customerId} className={cn(toneClass[r.riskTone])}>
                        <TableCell className="font-semibold">
                          <Link
                            href={`/dashboard/customers/${r.customerId}`}
                            className="hover:underline"
                          >
                            {r.customerName}
                          </Link>
                          <span className="ms-2 font-mono text-[10px] text-[var(--text-muted)]">
                            {r.customerCode}
                          </span>
                        </TableCell>
                        <TableCell className="text-end tabular-nums font-bold">
                          {formatCurrency(r.cashReceivable)}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {formatCurrency(r.advance)}
                        </TableCell>
                        <TableCell className="text-xs">
                          {r.goodsSummary || `${formatNumber(r.goodsRemainingQty, 1)}`}
                        </TableCell>
                        <TableCell className="text-end tabular-nums font-semibold">
                          {formatCurrency(r.goodsRemainingValue)}
                        </TableCell>
                        <TableCell className="text-xs font-semibold capitalize">{r.creditStatus}</TableCell>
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
                    <Link href={`/dashboard/customers/${r.customerId}`} className="hover:underline">
                      {r.customerName}
                    </Link>
                  }
                  subtitle={r.creditStatus}
                  className={toneClass[r.riskTone]}
                  metrics={[
                    { label: tx('طلب نقدی', 'Cash'), value: formatCurrency(r.cashReceivable) },
                    { label: tx('ارزش جنس', 'Goods'), value: formatCurrency(r.goodsRemainingValue) },
                  ]}
                />
              ))}
            </div>
          }
        />
      </div>
    </div>
  );
}
