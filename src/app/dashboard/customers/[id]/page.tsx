'use client';

import { use, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  FileText,
  Plus,
  Wallet,
  Boxes,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { ExportButtons } from '@/components/shared/export-buttons';
import { TableEmpty } from '@/components/shared/table-empty';
import { DetailHero } from '@/components/design-system';
import { MetricStrip } from '@/components/ops/ops-ui';
import {
  CustomerResaleDialog,
  CustomerSaleDialog,
} from '@/components/customers/customer-trade-dialogs';
import { matchesCompany, useCompanyStore, COMPANY_LABELS } from '@/lib/company-store';
import { useOpsStore } from '@/lib/ops-store';
import { useBusinessRulesStore } from '@/lib/business-rules';
import {
  buildCashLedger,
  buildCustomerOverview,
  buildGoodsLedger,
  buildGoodsPositions,
  buildStatement,
  buildTimeline,
  openFinancialReceivables,
} from '@/lib/customer-360';
import { exportToPdf } from '@/lib/export';
import { todayIso } from '@/lib/purchase-flow';
import { paymentSourceOptions } from '@/lib/catalog-master';
import { SearchableSelect } from '@/components/shared/searchable-select';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';
import type { CompanyKey } from '@/lib/demo-data';
import type { BrandCompany } from '@/lib/brand';

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const customerId = Number(id);
  const { tx, locale } = useI18n();
  const { company } = useCompanyStore();
  const recognition = useBusinessRulesStore((s) => s.receivableRecognition);
  const customer = useOpsStore((s) => s.customers.find((c) => c.id === customerId));
  const saleOrders = useOpsStore((s) => s.saleOrders);
  const saleDeliveries = useOpsStore((s) => s.saleDeliveries);
  const salesInvoices = useOpsStore((s) => s.salesInvoices);
  const customerGoodsLots = useOpsStore((s) => s.customerGoodsLots);
  const goodsResales = useOpsStore((s) => s.goodsResales);
  const businessTransactions = useOpsStore((s) => s.businessTransactions);
  const customers = useOpsStore((s) => s.customers);
  const createBusinessTransaction = useOpsStore((s) => s.createBusinessTransaction);

  const [saleOpen, setSaleOpen] = useState(false);
  const [resaleOpen, setResaleOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [stmtOpen, setStmtOpen] = useState(false);
  const [stmtFrom, setStmtFrom] = useState('2026-01-01');
  const [stmtTo, setStmtTo] = useState(todayIso());
  const [stmtMode, setStmtMode] = useState<'cash' | 'goods' | 'full'>('full');
  const [receiptDraft, setReceiptDraft] = useState({
    amount: '',
    notes: '',
    method: 'cash' as 'cash' | 'bank' | 'exchange',
    cashLabel: '',
    asAdvance: false,
  });

  const input = useMemo(
    () => ({
      customers,
      saleOrders,
      saleDeliveries,
      salesInvoices,
      customerGoodsLots,
      goodsResales,
      businessTransactions,
      company,
      recognition,
    }),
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

  const overview = useMemo(
    () => (customer ? buildCustomerOverview(input, customerId) : null),
    [input, customerId, customer]
  );
  const goodsPos = useMemo(
    () => buildGoodsPositions(input).filter((g) => g.customerId === customerId),
    [input, customerId]
  );
  const openRecv = useMemo(
    () =>
      openFinancialReceivables(input).filter((l) => {
        const cid =
          l.kind === 'invoice'
            ? salesInvoices.find((i) => i.id === l.id)?.customerId
            : saleOrders.find((s) => s.id === l.id)?.customerId;
        return cid === customerId;
      }),
    [input, customerId, salesInvoices, saleOrders]
  );
  const cashLedger = useMemo(() => buildCashLedger(input, customerId), [input, customerId]);
  const goodsLedger = useMemo(() => buildGoodsLedger(input, customerId), [input, customerId]);
  const timeline = useMemo(() => buildTimeline(input, customerId), [input, customerId]);
  const customerSales = saleOrders.filter(
    (o) => o.customerId === customerId && matchesCompany(o.company, company)
  );
  const customerDeliveries = saleDeliveries.filter(
    (d) => d.customerId === customerId && matchesCompany(d.company, company)
  );
  const payments = businessTransactions.filter(
    (t) =>
      t.customerId === customerId &&
      t.transactionType === 'CUSTOMER_RECEIPT' &&
      t.status === 'posted'
  );
  const resales = goodsResales.filter(
    (r) => r.sourceCustomerId === customerId || r.targetCustomerId === customerId
  );
  const brandCo: BrandCompany =
    company === 'turkmen' ? 'turkmen' : 'arya';

  const accountOpts = paymentSourceOptions(
    receiptDraft.method,
    locale === 'en' ? 'en' : 'fa',
    company === 'turkmen' ? 'turkmen' : 'arya'
  );

  if (!customer || !overview) {
    return (
      <div className="space-y-4">
        <p>{tx('مشتری یافت نشد.', 'Customer not found.')}</p>
        <Link href="/dashboard/customers">
          <Button variant="outline">{tx('بازگشت', 'Back')}</Button>
        </Link>
      </div>
    );
  }

  const statement = buildStatement(input, customerId, stmtFrom, stmtTo);

  const saveReceipt = () => {
    const amount = Number(receiptDraft.amount) || 0;
    if (amount <= 0 || !receiptDraft.cashLabel) return;
    createBusinessTransaction({
      type: 'CUSTOMER_RECEIPT',
      company: company as CompanyKey,
      date: todayIso(),
      amount,
      currency: 'USD',
      customerId,
      customerName: customer.name,
      cashAccountLabel: receiptDraft.cashLabel,
      allocations: receiptDraft.asAdvance
        ? [{ kind: 'advance', amount, isOnAccount: true }]
        : openRecv[0]
          ? [
              {
                kind: openRecv[0].kind === 'invoice' ? 'invoice' : 'sale',
                amount: Math.min(amount, openRecv[0].outstanding),
                saleOrderId: openRecv[0].saleOrderId,
                saleOrderCode: openRecv[0].kind === 'sale' ? openRecv[0].code : undefined,
                invoiceId: openRecv[0].invoiceId,
                invoiceNumber: openRecv[0].kind === 'invoice' ? openRecv[0].code : undefined,
                isOnAccount: false,
              },
            ]
          : [{ kind: 'advance', amount, isOnAccount: true }],
      description: receiptDraft.notes || tx('دریافت از مشتری', 'Customer receipt'),
      sourceModule: 'customers',
      createdBy: 'customer-detail',
      idempotencyKey: `cust-rcpt:${customerId}:${Date.now()}`,
    });
    setReceiptOpen(false);
    setReceiptDraft({ amount: '', notes: '', method: 'cash', cashLabel: '', asAdvance: false });
  };

  const printStatement = () => {
    if (!statement) return;
    void exportToPdf(
      `${tx('صورت‌حساب', 'Statement')} — ${customer.name}`,
      [
        { key: 'date', label: tx('تاریخ', 'Date') },
        { key: 'type', label: tx('نوع', 'Type') },
        { key: 'debit', label: tx('بدهکار', 'Debit') },
        { key: 'credit', label: tx('بستانکار', 'Credit') },
        { key: 'balance', label: tx('مانده', 'Balance') },
      ],
      statement.lines.map((l) => ({
        date: l.date,
        type: l.type,
        debit: l.debit,
        credit: l.credit,
        balance: l.runningBalance,
      })),
      { company: brandCo }
    );
  };

  return (
    <div className="min-w-0 space-y-5 animate-fade-in">
      <DetailHero
        title={customer.name}
        subtitle={`${customer.code} · ${customer.phone || '—'} · ${COMPANY_LABELS[company]}`}
        badges={[{ label: overview.creditStatus, tone: overview.overdue > 0 ? 'amber' : 'emerald' }]}
        meta={[
          { label: tx('آخرین فروش', 'Last sale'), value: overview.lastSale || '—' },
          { label: tx('آخرین دریافت', 'Last receipt'), value: overview.lastReceipt || '—' },
        ]}
        actions={
          <>
            <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setStmtOpen(true)}>
              <FileText className="ms-1 h-4 w-4" />
              {tx('صورت‌حساب', 'Statement')}
            </Button>
            <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setReceiptOpen(true)}>
              <Wallet className="ms-1 h-4 w-4" />
              {tx('دریافت', 'Receipt')}
            </Button>
            <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setResaleOpen(true)}>
              {tx('فروش مجدد', 'Resale')}
            </Button>
            <Button size="sm" className="rounded-xl max-sm:sticky max-sm:bottom-2" onClick={() => setSaleOpen(true)}>
              <Plus className="ms-1 h-4 w-4" />
              {tx('فروش', 'Sale')}
            </Button>
            <Link href="/dashboard/customers">
              <Button size="sm" variant="ghost">
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </>
        }
        metrics={[
          {
            label: tx('طلب نقدی', 'Outstanding'),
            value: formatCurrency(overview.outstanding),
            tone: overview.outstanding > 0 ? 'warning' : 'success',
          },
          { label: tx('سررسید گذشته', 'Overdue'), value: formatCurrency(overview.overdue), tone: overview.overdue > 0 ? 'danger' : 'default' },
          { label: tx('پیش‌پرداخت', 'Advance'), value: formatCurrency(overview.advance) },
          {
            label: tx('جنس نزد شرکت', 'Goods remaining'),
            value: `${formatNumber(overview.remainingQty, 1)} · ${formatCurrency(overview.remainingValue)}`,
          },
        ]}
      />

      <MetricStrip items={[
        { label: tx('کل فروش', 'Total sales'), value: formatCurrency(overview.totalSales) },
        { label: tx('پرداخت‌شده', 'Paid'), value: formatCurrency(overview.totalPaid), tone: 'ok' },
        { label: tx('فروش باز', 'Open sales'), value: String(overview.openSales) },
        { label: tx('تحویل باقی', 'Pending delivery'), value: formatNumber(overview.pendingDeliveryQty, 1), tone: 'gold' },
      ]} />

      {(customerSales.length === 0 && payments.length === 0) ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-6 text-center">
          <p className="text-sm text-[var(--text-muted)]">
            {tx('هنوز معامله‌ای برای این مشتری ثبت نشده است.', 'No transactions for this customer yet.')}
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <Button size="sm" className="rounded-xl" onClick={() => setSaleOpen(true)}>
              {tx('فروش جدید', 'New sale')}
            </Button>
            <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setReceiptOpen(true)}>
              {tx('دریافت پول', 'Receive payment')}
            </Button>
          </div>
        </div>
      ) : null}

      <Tabs defaultValue="overview">
        <div className="overflow-x-auto pb-1">
        <TabsList className="flex h-auto w-max min-w-full flex-nowrap gap-1">
          {[
            ['overview', tx('نمای کلی', 'Overview')],
            ['sales', tx('فروش‌ها', 'Sales')],
            ['deliveries', tx('تحویل‌ها', 'Deliveries')],
            ['cash', tx('دفتر نقدی', 'Cash ledger')],
            ['goods', tx('دفتر جنسی', 'Goods ledger')],
            ['payments', tx('پرداخت‌ها', 'Payments')],
            ['balance', tx('مانده جنس', 'Goods balance')],
            ['resales', tx('فروش مجدد', 'Resales')],
            ['activity', tx('فعالیت', 'Activity')],
          ].map(([v, label]) => (
            <TabsTrigger key={v} value={v} className="rounded-lg text-xs">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        </div>

        <TabsContent value="overview" className="space-y-4 pt-3">
          <div className="grid gap-3 lg:grid-cols-2">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-extrabold">
                <Wallet className="h-4 w-4" /> {tx('مالی', 'Financial')}
              </h3>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-[11px] text-[var(--text-muted)]">{tx('کل فروش', 'Total sales')}</dt>
                  <dd className="font-bold tabular-nums">{formatCurrency(overview.totalSales)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--text-muted)]">{tx('پرداخت‌شده', 'Paid')}</dt>
                  <dd className="font-bold tabular-nums">{formatCurrency(overview.totalPaid)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--text-muted)]">{tx('مانده', 'Outstanding')}</dt>
                  <dd className="font-bold tabular-nums">{formatCurrency(overview.outstanding)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--text-muted)]">{tx('سقف اعتبار', 'Credit limit')}</dt>
                  <dd className="font-bold tabular-nums">{formatCurrency(overview.creditLimit)}</dd>
                </div>
              </dl>
              <h4 className="mb-2 mt-4 text-xs font-bold text-[var(--text-muted)]">
                {tx('فروش/بل‌های باز', 'Open sales / invoices')}
              </h4>
              {openRecv.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">{tx('طلب باز نیست', 'No open AR')}</p>
              ) : (
                <ul className="space-y-1.5">
                  {openRecv.map((l) => (
                    <li key={l.key} className="flex justify-between rounded-lg bg-[var(--card-muted)] px-2.5 py-1.5 text-xs">
                      <span className="font-mono">{l.code}</span>
                      <span className="tabular-nums font-semibold">
                        {formatCurrency(l.outstanding, l.currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-extrabold">
                <Boxes className="h-4 w-4" /> {tx('جنسی', 'Goods')}
              </h3>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-[11px] text-[var(--text-muted)]">{tx('خرید', 'Purchased')}</dt>
                  <dd className="font-bold tabular-nums">{formatNumber(overview.purchasedQty, 1)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--text-muted)]">{tx('تحویل', 'Delivered')}</dt>
                  <dd className="font-bold tabular-nums">{formatNumber(overview.deliveredQty, 1)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--text-muted)]">{tx('باقی نزد شرکت', 'Remaining')}</dt>
                  <dd className="font-bold tabular-nums">{formatNumber(overview.remainingQty, 1)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--text-muted)]">{tx('ارزش باقی', 'Value')}</dt>
                  <dd className="font-bold tabular-nums">{formatCurrency(overview.remainingValue)}</dd>
                </div>
              </dl>
              <h4 className="mb-2 mt-4 text-xs font-bold text-[var(--text-muted)]">
                {tx('آخرین فعالیت', 'Last activity')}
              </h4>
              <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                <li>{tx('فروش', 'Sale')}: {overview.lastSale || '—'}</li>
                <li>{tx('تحویل', 'Delivery')}: {overview.lastDelivery || '—'}</li>
                <li>{tx('دریافت', 'Receipt')}: {overview.lastReceipt || '—'}</li>
              </ul>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="sales" className="pt-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('کد', 'Code')}</TableHead>
                <TableHead>{tx('محصول', 'Product')}</TableHead>
                <TableHead className="text-end">{tx('فروش', 'Sold')}</TableHead>
                <TableHead className="text-end">{tx('تحویل', 'Delivered')}</TableHead>
                <TableHead className="text-end">{tx('باقی تحویل', 'Remaining')}</TableHead>
                <TableHead className="text-end">{tx('مبلغ', 'Amount')}</TableHead>
                <TableHead>{tx('وضعیت', 'Status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customerSales.length === 0 ? (
                <TableEmpty colSpan={7} />
              ) : (
                customerSales.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs">{o.code}</TableCell>
                    <TableCell>{o.productName}</TableCell>
                    <TableCell className="text-end tabular-nums">{formatNumber(o.qty, 1)}</TableCell>
                    <TableCell className="text-end tabular-nums">{formatNumber(o.deliveredQty, 1)}</TableCell>
                    <TableCell className="text-end tabular-nums font-bold">
                      {formatNumber(Math.max(0, o.qty - o.deliveredQty), 1)}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">{formatCurrency(o.amount)}</TableCell>
                    <TableCell className="text-xs">{o.status}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="deliveries" className="pt-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('کد', 'Code')}</TableHead>
                <TableHead>{tx('فروش', 'Sale')}</TableHead>
                <TableHead className="text-end">{tx('مقدار', 'Qty')}</TableHead>
                <TableHead>{tx('ذخیره', 'Warehouse')}</TableHead>
                <TableHead>{tx('تاریخ', 'Date')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customerDeliveries.length === 0 ? (
                <TableEmpty colSpan={5} />
              ) : (
                customerDeliveries.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-mono text-xs">{d.code}</TableCell>
                    <TableCell>{d.saleCode}</TableCell>
                    <TableCell className="text-end tabular-nums">
                      {formatNumber(d.qty, 1)} {d.unit}
                    </TableCell>
                    <TableCell>{d.warehouseName || '—'}</TableCell>
                    <TableCell>{d.date}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="cash" className="pt-3">
          <ExportButtons
            filename={`cash-ledger-${customer.code}`}
            title={tx('دفتر نقدی', 'Cash ledger')}
            columns={[
              { key: 'date', label: 'Date' },
              { key: 'txn', label: 'TXN' },
              { key: 'type', label: 'Type' },
              { key: 'debit', label: 'Debit' },
              { key: 'credit', label: 'Credit' },
              { key: 'bal', label: 'Balance' },
            ]}
            rows={cashLedger.map((l) => ({
              date: l.date,
              txn: l.txnNumber,
              type: l.type,
              debit: l.debit,
              credit: l.credit,
              bal: l.runningBalance,
            }))}
          />
          <Table className="mt-2">
            <TableHeader>
              <TableRow>
                <TableHead>{tx('تاریخ', 'Date')}</TableHead>
                <TableHead>TXN</TableHead>
                <TableHead>{tx('نوع', 'Type')}</TableHead>
                <TableHead className="text-end">{tx('بدهکار', 'Debit')}</TableHead>
                <TableHead className="text-end">{tx('بستانکار', 'Credit')}</TableHead>
                <TableHead className="text-end">{tx('مانده', 'Balance')}</TableHead>
                <TableHead>{tx('مرجع', 'Ref')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cashLedger.length === 0 ? (
                <TableEmpty colSpan={7} />
              ) : (
                cashLedger.map((l, i) => (
                  <TableRow key={`${l.txnId}-${i}`}>
                    <TableCell>{l.date}</TableCell>
                    <TableCell className="font-mono text-xs">{l.txnNumber}</TableCell>
                    <TableCell className="text-xs">{l.type}</TableCell>
                    <TableCell className="text-end tabular-nums">{l.debit ? formatCurrency(l.debit, l.currency) : '—'}</TableCell>
                    <TableCell className="text-end tabular-nums">{l.credit ? formatCurrency(l.credit, l.currency) : '—'}</TableCell>
                    <TableCell className="text-end tabular-nums font-semibold">
                      {formatCurrency(l.runningBalance, l.currency)}
                    </TableCell>
                    <TableCell className="text-xs">{l.saleOrInvoice || l.description}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="goods" className="pt-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('تاریخ', 'Date')}</TableHead>
                <TableHead>{tx('محصول', 'Product')}</TableHead>
                <TableHead>{tx('نوع', 'Type')}</TableHead>
                <TableHead className="text-end">{tx('ورود', 'In')}</TableHead>
                <TableHead className="text-end">{tx('خروج', 'Out')}</TableHead>
                <TableHead>{tx('مرجع', 'Ref')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {goodsLedger.length === 0 ? (
                <TableEmpty colSpan={6} />
              ) : (
                goodsLedger.map((l, i) => (
                  <TableRow key={`${l.reference}-${i}`}>
                    <TableCell>{l.date}</TableCell>
                    <TableCell>{l.productName}</TableCell>
                    <TableCell className="text-xs">{l.type}</TableCell>
                    <TableCell className="text-end tabular-nums">{l.qtyIn ? formatNumber(l.qtyIn, 1) : '—'}</TableCell>
                    <TableCell className="text-end tabular-nums">{l.qtyOut ? formatNumber(l.qtyOut, 1) : '—'}</TableCell>
                    <TableCell className="font-mono text-xs">{l.reference}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="payments" className="pt-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>TXN</TableHead>
                <TableHead className="text-end">{tx('مبلغ', 'Amount')}</TableHead>
                <TableHead>{tx('حساب', 'Account')}</TableHead>
                <TableHead>{tx('تخصیص', 'Allocation')}</TableHead>
                <TableHead>{tx('تاریخ', 'Date')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.length === 0 ? (
                <TableEmpty colSpan={5} />
              ) : (
                payments.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-mono text-xs">{t.transactionNumber}</TableCell>
                    <TableCell className="text-end tabular-nums font-semibold">
                      {formatCurrency(t.amount, t.currency)}
                    </TableCell>
                    <TableCell className="text-xs">{t.paymentLines?.[0]?.accountLabel || '—'}</TableCell>
                    <TableCell className="text-xs">
                      {(t.allocations || [])
                        .map((a) => a.saleOrderCode || a.invoiceNumber || a.kind)
                        .join(', ') || '—'}
                    </TableCell>
                    <TableCell>{t.transactionDate}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="balance" className="pt-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('محصول', 'Product')}</TableHead>
                <TableHead className="text-end">{tx('خرید', 'Bought')}</TableHead>
                <TableHead className="text-end">{tx('تحویل', 'Delivered')}</TableHead>
                <TableHead className="text-end">{tx('باقی', 'Remaining')}</TableHead>
                <TableHead className="text-end">{tx('ارزش', 'Value')}</TableHead>
                <TableHead>{tx('ذخیره', 'Warehouse')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {goodsPos.length === 0 ? (
                <TableEmpty colSpan={6} />
              ) : (
                goodsPos.map((g) => (
                  <TableRow key={g.key}>
                    <TableCell>{g.productName}</TableCell>
                    <TableCell className="text-end tabular-nums">{formatNumber(g.purchasedQty, 1)}</TableCell>
                    <TableCell className="text-end tabular-nums">{formatNumber(g.deliveredQty, 1)}</TableCell>
                    <TableCell className="text-end tabular-nums font-bold">
                      {formatNumber(g.remainingQty, 1)} {g.unit}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">{formatCurrency(g.remainingValue)}</TableCell>
                    <TableCell className="text-xs">{g.warehouseName || '—'}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="resales" className="pt-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('از', 'From')}</TableHead>
                <TableHead>{tx('به', 'To')}</TableHead>
                <TableHead>{tx('محصول', 'Product')}</TableHead>
                <TableHead className="text-end">{tx('مقدار', 'Qty')}</TableHead>
                <TableHead className="text-end">{tx('سود', 'Profit')}</TableHead>
                <TableHead>{tx('تاریخ', 'Date')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {resales.length === 0 ? (
                <TableEmpty colSpan={6} />
              ) : (
                resales.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.sourceCustomerName}</TableCell>
                    <TableCell>{r.targetCustomerName}</TableCell>
                    <TableCell>{r.productName}</TableCell>
                    <TableCell className="text-end tabular-nums">{formatNumber(r.qty, 1)}</TableCell>
                    <TableCell className="text-end tabular-nums">{formatCurrency(r.totalProfit)}</TableCell>
                    <TableCell>{r.date}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="activity" className="pt-3">
          <ol className="relative space-y-3 border-s border-[var(--border)] ps-4">
            {timeline.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">{tx('فعالیتی نیست', 'No activity')}</p>
            ) : (
              timeline.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -start-[1.15rem] top-1 h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
                  <p className="text-[11px] text-[var(--text-muted)]">{e.date} · {e.kind}</p>
                  <p className="text-sm font-semibold">{e.title}</p>
                  {e.detail ? <p className="text-xs text-[var(--text-secondary)]">{e.detail}</p> : null}
                </li>
              ))
            )}
          </ol>
        </TabsContent>
      </Tabs>

      <CustomerSaleDialog open={saleOpen} onClose={() => setSaleOpen(false)} customerId={customerId} />
      <CustomerResaleDialog open={resaleOpen} onClose={() => setResaleOpen(false)} sourceCustomerId={customerId} />

      <Dialog open={receiptOpen} onClose={() => setReceiptOpen(false)} title={tx('دریافت از مشتری', 'Customer receipt')}>
        <div className="space-y-3">
          {openRecv.length > 0 ? (
            <div className="rounded-xl border border-[var(--border)] p-2 text-xs">
              <p className="mb-1 font-bold">{tx('مطالبات باز', 'Open receivables')}</p>
              {openRecv.slice(0, 5).map((l) => (
                <div key={l.key} className="flex justify-between py-0.5">
                  <span className="font-mono">{l.code}</span>
                  <span className="tabular-nums">{formatCurrency(l.outstanding, l.currency)}</span>
                </div>
              ))}
            </div>
          ) : null}
          <div>
            <Label>{tx('مبلغ', 'Amount')}</Label>
            <Input
              inputMode="decimal"
              value={receiptDraft.amount}
              onChange={(e) => setReceiptDraft({ ...receiptDraft, amount: e.target.value })}
            />
          </div>
          <div>
            <Label>{tx('روش', 'Method')}</Label>
            <SearchableSelect
              value={receiptDraft.method}
              onChange={(v) =>
                setReceiptDraft({
                  ...receiptDraft,
                  method: v as typeof receiptDraft.method,
                  cashLabel: '',
                })
              }
              options={[
                { value: 'cash', label: tx('صندوق', 'Cash') },
                { value: 'bank', label: tx('بانک', 'Bank') },
                { value: 'exchange', label: tx('صرافی', 'Exchange') },
              ]}
            />
          </div>
          <div>
            <Label>
              {receiptDraft.method === 'cash'
                ? tx('صندوق دریافت', 'Cash account')
                : receiptDraft.method === 'bank'
                  ? tx('حساب بانکی', 'Bank account')
                  : tx('صرافی', 'Exchange house')}
            </Label>
            <SearchableSelect
              value={receiptDraft.cashLabel}
              onChange={(v) => setReceiptDraft({ ...receiptDraft, cashLabel: v })}
              options={accountOpts}
            />
          </div>
          <label className="flex items-start gap-2 text-xs">
            <input
              type="checkbox"
              checked={receiptDraft.asAdvance}
              onChange={(e) => setReceiptDraft({ ...receiptDraft, asAdvance: e.target.checked })}
            />
            {tx('ثبت به‌عنوان پیش‌پرداخت / اعتبار مشتری', 'Record as customer advance')}
          </label>
          <div>
            <Label>{tx('شرح', 'Notes')}</Label>
            <Input
              value={receiptDraft.notes}
              onChange={(e) => setReceiptDraft({ ...receiptDraft, notes: e.target.value })}
            />
          </div>
          <Button className="w-full rounded-xl" onClick={saveReceipt}>
            {tx('ثبت', 'Save')}
          </Button>
        </div>
      </Dialog>

      <Dialog open={stmtOpen} onClose={() => setStmtOpen(false)} title={tx('صورت‌حساب مشتری', 'Customer statement')} size="lg">
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <div>
              <Label>{tx('از', 'From')}</Label>
              <Input type="date" value={stmtFrom} onChange={(e) => setStmtFrom(e.target.value)} />
            </div>
            <div>
              <Label>{tx('تا', 'To')}</Label>
              <Input type="date" value={stmtTo} onChange={(e) => setStmtTo(e.target.value)} />
            </div>
            <div>
              <Label>{tx('نوع', 'Type')}</Label>
              <select
                className="h-10 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-sm"
                value={stmtMode}
                onChange={(e) => setStmtMode(e.target.value as typeof stmtMode)}
              >
                <option value="cash">{tx('نقدی', 'Cash only')}</option>
                <option value="goods">{tx('جنسی', 'Goods only')}</option>
                <option value="full">{tx('کامل', 'Full')}</option>
              </select>
            </div>
          </div>
          {statement && (stmtMode === 'cash' || stmtMode === 'full') ? (
            <div className="rounded-xl border border-[var(--border)] p-3 text-sm">
              <p className="font-bold">{tx('صورت حساب نقدی', 'Cash statement')}</p>
              <ul className="mt-2 grid grid-cols-2 gap-1 text-xs">
                <li>{tx('ابتدای دوره', 'Opening')}: {formatCurrency(statement.cash.opening)}</li>
                <li>{tx('فروش', 'Sales')}: {formatCurrency(statement.cash.sales)}</li>
                <li>{tx('پرداخت‌ها', 'Payments')}: {formatCurrency(statement.cash.payments)}</li>
                <li>{tx('پایان دوره', 'Closing')}: {formatCurrency(statement.cash.closing)}</li>
              </ul>
            </div>
          ) : null}
          {statement && (stmtMode === 'goods' || stmtMode === 'full') ? (
            <div className="rounded-xl border border-[var(--border)] p-3 text-sm">
              <p className="font-bold">{tx('صورت حساب جنسی', 'Goods statement')}</p>
              <ul className="mt-2 grid grid-cols-2 gap-1 text-xs">
                <li>{tx('خرید', 'Purchased')}: {formatNumber(statement.goods.purchased, 1)}</li>
                <li>{tx('تحویل', 'Delivered')}: {formatNumber(statement.goods.delivered, 1)}</li>
                <li>{tx('فروش مجدد', 'Resold')}: {formatNumber(statement.goods.resold, 1)}</li>
                <li>{tx('پایان', 'Closing')}: {formatNumber(statement.goods.closingQty, 1)}</li>
              </ul>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button className="rounded-xl" onClick={printStatement}>
              <FileText className="ms-1 h-4 w-4" /> PDF
            </Button>
            {statement ? (
              <ExportButtons
                filename={`statement-${customer.code}`}
                title={tx('صورت‌حساب', 'Statement')}
                columns={[
                  { key: 'date', label: 'Date' },
                  { key: 'type', label: 'Type' },
                  { key: 'debit', label: 'Debit' },
                  { key: 'credit', label: 'Credit' },
                  { key: 'bal', label: 'Balance' },
                ]}
                rows={statement.lines.map((l) => ({
                  date: l.date,
                  type: l.type,
                  debit: l.debit,
                  credit: l.credit,
                  bal: l.runningBalance,
                }))}
              />
            ) : null}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
