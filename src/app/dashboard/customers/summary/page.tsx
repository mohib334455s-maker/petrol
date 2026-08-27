'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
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
import { COMPANY_LABELS, useCompanyStore } from '@/lib/company-store';
import { useOpsStore } from '@/lib/ops-store';
import { useBusinessRulesStore } from '@/lib/business-rules';
import { buildGoodsPositions, groupGoodsPositions } from '@/lib/customer-360';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

export default function CustomersGoodsSummaryPage() {
  const { t, tx } = useI18n();
  const { company } = useCompanyStore();
  const recognition = useBusinessRulesStore((s) => s.receivableRecognition);
  const customers = useOpsStore((s) => s.customers);
  const saleOrders = useOpsStore((s) => s.saleOrders);
  const saleDeliveries = useOpsStore((s) => s.saleDeliveries);
  const salesInvoices = useOpsStore((s) => s.salesInvoices);
  const customerGoodsLots = useOpsStore((s) => s.customerGoodsLots);
  const goodsResales = useOpsStore((s) => s.goodsResales);
  const businessTransactions = useOpsStore((s) => s.businessTransactions);
  const [groupBy, setGroupBy] = useState<'customer' | 'product' | 'warehouse' | 'company'>('customer');

  const positions = useMemo(
    () =>
      buildGoodsPositions({
        customers,
        saleOrders,
        saleDeliveries,
        salesInvoices,
        customerGoodsLots,
        goodsResales,
        businessTransactions,
        company,
        recognition,
      }).filter((r) => r.remainingQty > 0.0001 || r.purchasedQty > 0.0001),
    [
      customers,
      saleOrders,
      saleDeliveries,
      salesInvoices,
      customerGoodsLots,
      goodsResales,
      businessTransactions,
      company,
      recognition,
    ]
  );

  const groups = useMemo(() => groupGoodsPositions(positions, groupBy), [positions, groupBy]);
  const totalQty = positions.reduce((s, r) => s + r.remainingQty, 0);
  const totalVal = positions.reduce((s, r) => s + r.remainingValue, 0);
  const warehouses = new Set(positions.map((p) => p.warehouseName).filter(Boolean)).size;

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title={t('pageCustomersSummary')}
        description={tx(
          'موقعیت جنسی — چه مقدار جنس متعلق به هر مشتری هنوز نزد شرکت است؟ (نه بدهی مالی)',
          'Commodity exposure — customer-owned goods still held at company (not cash debt)'
        )}
        actions={
          <>
            <ExportButtons
              filename="customer-goods-position"
              title={tx('خلاصه جنس مشتریان', 'Customer goods position')}
              columns={[
                { key: 'customer', label: tx('مشتری', 'Customer') },
                { key: 'product', label: tx('محصول', 'Product') },
                { key: 'purchased', label: tx('خرید', 'Purchased') },
                { key: 'delivered', label: tx('تحویل', 'Delivered') },
                { key: 'remaining', label: tx('باقی', 'Remaining') },
                { key: 'value', label: tx('ارزش', 'Value') },
              ]}
              rows={positions.map((r) => ({
                customer: r.customerName,
                product: r.productName,
                purchased: r.purchasedQty,
                delivered: r.deliveredQty,
                remaining: r.remainingQty,
                value: r.remainingValue,
              }))}
            />
            <Link href="/dashboard/customers">
              <Button variant="outline" className="rounded-xl">
                {tx('لیست مشتریان', 'Customer list')}
              </Button>
            </Link>
          </>
        }
      />

      <p className="rounded-xl border border-[var(--border)] bg-[var(--card-muted)]/60 px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
        {tx(
          'طلب جنسی = کالایی که مشتری خریده ولی هنوز تحویل نگرفته / نزد شرکت مانده است. این عدد بدهی پولی نیست.',
          'Goods claim = quantity purchased but not yet delivered / still held. This is not cash receivable.'
        )}
      </p>

      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{tx('کل جنس نزد شرکت', 'Total held goods')}</p>
          <p className="text-lg font-bold tabular-nums">{formatNumber(totalQty, 1)}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{tx('ارزش باقی‌مانده', 'Remaining value')}</p>
          <p className="text-lg font-bold tabular-nums">{formatCurrency(totalVal)}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">
            {COMPANY_LABELS[company]} · {tx('ذخیره‌ها', 'Warehouses')}: {warehouses}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="text-xs text-[var(--text-muted)] self-center">{tx('گروه‌بندی', 'Group by')}:</span>
        {([
          ['customer', tx('مشتری', 'Customer')],
          ['product', tx('محصول', 'Product')],
          ['warehouse', tx('ذخیره', 'Warehouse')],
          ['company', tx('شرکت', 'Company')],
        ] as const).map(([k, label]) => (
          <Button
            key={k}
            size="sm"
            variant={groupBy === k ? 'default' : 'outline'}
            className="rounded-lg"
            onClick={() => setGroupBy(k)}
          >
            {label}
          </Button>
        ))}
      </div>

      <div className="space-y-4">
        {groups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] px-4 py-10 text-center text-sm text-[var(--text-muted)]">
            {tx('هنوز جنس نزد شرکت برای مشتریان ثبت نشده است.', 'No customer-held goods yet.')}
          </div>
        ) : (
          groups.map((g) => (
            <div key={g.group} className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2.5">
                <h3 className="text-sm font-extrabold">{g.group}</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {formatNumber(g.remainingQty, 1)} · {formatCurrency(g.remainingValue)}
                </p>
              </div>
              <ResponsiveData
                table={
                  <div className="table-scroll">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{tx('مشتری', 'Customer')}</TableHead>
                          <TableHead>{tx('محصول', 'Product')}</TableHead>
                          <TableHead className="text-end">{tx('خرید', 'Purchased')}</TableHead>
                          <TableHead className="text-end">{tx('تحویل', 'Delivered')}</TableHead>
                          <TableHead className="text-end">{tx('باقی', 'Remaining')}</TableHead>
                          <TableHead className="text-end">{tx('نرخ', 'Rate')}</TableHead>
                          <TableHead className="text-end">{tx('ارزش باقی', 'Value')}</TableHead>
                          <TableHead>{tx('ذخیره', 'Warehouse')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {g.rows.length === 0 ? (
                          <TableEmpty colSpan={8} />
                        ) : (
                          g.rows.map((r) => (
                            <TableRow key={r.key}>
                              <TableCell>
                                <Link
                                  href={`/dashboard/customers/${r.customerId}`}
                                  className="font-semibold text-[var(--accent)] hover:underline"
                                >
                                  {r.customerName}
                                </Link>
                              </TableCell>
                              <TableCell>{r.productName}</TableCell>
                              <TableCell className="text-end tabular-nums">
                                {formatNumber(r.purchasedQty, 1)}
                              </TableCell>
                              <TableCell className="text-end tabular-nums">
                                {formatNumber(r.deliveredQty, 1)}
                              </TableCell>
                              <TableCell className="text-end tabular-nums font-bold">
                                {formatNumber(r.remainingQty, 1)} {r.unit}
                              </TableCell>
                              <TableCell className="text-end tabular-nums">
                                {formatCurrency(r.unitPrice)}
                              </TableCell>
                              <TableCell className="text-end tabular-nums font-semibold">
                                {formatCurrency(r.remainingValue)}
                              </TableCell>
                              <TableCell className="text-xs text-[var(--text-muted)]">
                                {r.warehouseName || '—'}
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
                    {g.rows.map((r) => (
                      <MobileRecordCard
                        key={r.key}
                        title={
                          <Link href={`/dashboard/customers/${r.customerId}`} className="hover:underline">
                            {`${r.customerName} · ${r.productName}`}
                          </Link>
                        }
                        subtitle={r.warehouseName || '—'}
                        metrics={[
                          {
                            label: tx('باقی', 'Remaining'),
                            value: `${formatNumber(r.remainingQty, 1)} ${r.unit}`,
                          },
                          { label: tx('ارزش', 'Value'), value: formatCurrency(r.remainingValue) },
                        ]}
                      />
                    ))}
                  </div>
                }
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
