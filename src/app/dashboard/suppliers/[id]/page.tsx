'use client';

import { use, useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Plus,
  Printer,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExportButtons } from '@/components/shared/export-buttons';
import { ExtraRow, MobileRecordCard, ResponsiveData } from '@/components/shared/mobile-record-card';
import { TableEmpty } from '@/components/shared/table-empty';
import { DetailHero } from '@/components/design-system';
import { MetricStrip } from '@/components/ops/ops-ui';
import { RelatedJournal } from '@/components/journal/related-journal';
import { useCompanyStore } from '@/lib/company-store';
import { PurchaseStatusBadge } from '@/components/purchases/purchase-status-badge';
import { useOpsStore, type OpsRow } from '@/lib/ops-store';
import { useProductCatalog } from '@/lib/product-catalog';
import { supplierGoodsStats, supplierGoodsValue } from '@/lib/supplier-goods';
import { useI18n } from '@/lib/i18n/store';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { isContractOpenForExpenses } from '@/lib/permissions';
import { normalizeParty } from '@/lib/stock-lots';
import { SupplierUnallocatedPayments } from '@/components/suppliers/supplier-unallocated-payments';

const EMPTY_PARTIES: OpsRow[] = [];

export default function SupplierLedgerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const supplierId = Number(id);
  const { t, locale, tx } = useI18n();
  const { company } = useCompanyStore();
  const catalog = useProductCatalog();
  const suppliersAll = useOpsStore((s) => s.suppliers);
  const contractsAll = useOpsStore((s) => s.contracts);
  const partiesRaw = useOpsStore((s) => s.lists.parties ?? EMPTY_PARTIES);
  const purchaseOrdersAll = useOpsStore((s) => s.purchaseOrders);
  const companyPurchasesAll = useOpsStore((s) => s.companyPurchases);
  const purchaseInvoicesAll = useOpsStore((s) => s.purchaseInvoices);
  const supplier = useMemo(
    () => suppliersAll.find((row) => row.id === supplierId),
    [suppliersAll, supplierId]
  );
  const orders = useMemo(
    () => purchaseOrdersAll.filter((o) => o.supplierId === supplierId),
    [purchaseOrdersAll, supplierId]
  );
  const purchases = useMemo(
    () => companyPurchasesAll.filter((p) => p.supplierId === supplierId),
    [companyPurchasesAll, supplierId]
  );
  const invoices = useMemo(
    () => purchaseInvoicesAll.filter((i) => i.supplierId === supplierId),
    [purchaseInvoicesAll, supplierId]
  );

  const linkedContracts = useMemo(
    () => contractsAll.filter((c) => c.supplierId === supplierId),
    [contractsAll, supplierId]
  );

  const linkedParties = useMemo(() => {
    const contractIds = new Set(linkedContracts.map((c) => c.id));
    return partiesRaw
      .map((r) => normalizeParty(r as unknown as Record<string, unknown>))
      .filter(
        (p) =>
          contractIds.has(p.contractId) ||
          (p.supplierName &&
            supplier &&
            p.supplierName.trim() === supplier.name.trim())
      );
  }, [partiesRaw, linkedContracts, supplier]);

  const wagonsAll = useOpsStore((s) => s.wagons);
  const linkedWagons = useMemo(
    () =>
      wagonsAll.filter(
        (w) =>
          linkedContracts.some((c) => c.id === w.contractId) ||
          (supplier && w.supplierName.trim() === supplier.name.trim())
      ),
    [wagonsAll, linkedContracts, supplier]
  );

  const goods = useMemo(
    () => supplierGoodsStats(supplierId, catalog, purchases, invoices),
    [supplierId, catalog, purchases, invoices]
  );

  const payments = useMemo(
    () =>
      invoices
        .filter((i) => i.paid > 0)
        .map((i) => ({
          id: i.id,
          date: i.date,
          invoice: i.code || i.poCode,
          amount: i.paid,
          currency: i.currency,
          status: i.status,
        })),
    [invoices]
  );

  const ledger = useMemo(() => {
    const rows: Array<{
      id: string;
      date: string;
      type: string;
      ref: string;
      product: string;
      qty: number;
      amount: number;
      paid: number;
      status: string;
    }> = [];
    for (const o of orders) {
      rows.push({
        id: `po-${o.id}`,
        date: o.date,
        type: t('tabOrders'),
        ref: o.code,
        product: o.product,
        qty: o.qty,
        amount: o.amount,
        paid: 0,
        status: o.status,
      });
    }
    for (const p of purchases) {
      rows.push({
        id: `cp-${p.id}`,
        date: p.date,
        type: t('tabPurchases'),
        ref: p.number,
        product: p.product,
        qty: p.qty,
        amount: p.amount,
        paid: p.paid,
        status: p.status,
      });
    }
    for (const i of invoices) {
      rows.push({
        id: `inv-${i.id}`,
        date: i.date,
        type: t('tabInvoices'),
        ref: i.code || i.poCode,
        product: i.product,
        qty: i.qty,
        amount: i.amount,
        paid: i.paid,
        status: i.status,
      });
    }
    return rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [orders, purchases, invoices, t]);

  if (!supplier) {
    return (
      <div className="space-y-4">
        <p>{t('supplierNotFound')}</p>
        <Link href="/dashboard/suppliers">
          <Button variant="outline">{t('back')}</Button>
        </Link>
      </div>
    );
  }

  const goodsValue = supplierGoodsValue(supplierId, purchases);

  return (
    <div className="min-w-0 space-y-5 animate-fade-in">
      <DetailHero
        title={supplier.name}
        subtitle={`${supplier.code} · ${supplier.country} · ${supplier.phone || '—'}`}
        badges={[
          {
            label: supplier.cashBalance < 0 ? t('weOwe') : t('theyOwe'),
            tone: supplier.cashBalance < 0 ? 'rose' : 'emerald',
          },
        ]}
        meta={[
          { label: tx('قراردادها', 'Contracts'), value: String(linkedContracts.length) },
          { label: tx('پارتی‌ها', 'Parties'), value: String(linkedParties.length) },
          { label: tx('واگن‌ها', 'Wagons'), value: String(linkedWagons.length) },
        ]}
        metrics={[
          {
            label: tx('ارزش قرارداد', 'Contract value'),
            value: formatCurrency(linkedContracts.reduce((s, c) => s + Number(c.totalQty || 0) * Number(c.pricePerUnit || 0), 0)),
          },
          {
            label: tx('بل‌شده', 'Invoiced'),
            value: formatCurrency(invoices.reduce((s, i) => s + (Number(i.amount) || 0), 0)),
          },
          {
            label: tx('پرداخت‌شده', 'Paid'),
            value: formatCurrency(invoices.reduce((s, i) => s + (Number(i.paid) || 0), 0)),
            tone: 'success',
          },
          {
            label: tx('مانده بل', 'Outstanding'),
            value: formatCurrency(invoices.reduce((s, i) => s + Math.max(0, (Number(i.amount) || 0) - (Number(i.paid) || 0)), 0)),
            tone: 'danger',
          },
        ]}
        actions={
          <>
              <ExportButtons
                filename={`supplier-${supplier.code}`}
                title={supplier.name}
                columns={[
                  { key: 'name', label: t('colProduct') },
                  { key: 'qty', label: t('colQty') },
                  { key: 'unit', label: t('colUnit') },
                  { key: 'amount', label: t('purchaseValue') },
                  { key: 'paid', label: t('colPaid') },
                  { key: 'txnCount', label: t('txnCount') },
                ]}
                rows={goods}
              />
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="ms-2 h-4 w-4" />
                {t('print')}
              </Button>
              <Link href="/dashboard/purchases?new=1">
                <Button size="sm" className="max-sm:sticky max-sm:bottom-2">
                  <Plus className="ms-2 h-4 w-4" />
                  {t('newPurchaseOrder')}
                </Button>
              </Link>
              <Link href="/dashboard/suppliers">
                <Button variant="outline" size="sm">
                  <ArrowRight className="ms-2 h-4 w-4" />
                  {t('back')}
                </Button>
              </Link>
          </>
        }
      />

      <MetricStrip items={[
        { label: tx('کل خرید', 'Total purchased'), value: formatCurrency(goodsValue) },
        { label: tx('مانده پرداختنی', 'Payable'), value: formatCurrency(supplier.cashBalance), tone: supplier.cashBalance > 0 ? 'gold' : 'ok' },
        { label: tx('در راه', 'In transit'), value: String(linkedWagons.filter((w) => ['departed', 'in_transit', 'at_border', 'customs'].includes(w.status)).length) },
        { label: t('colLastTxn'), value: supplier.lastTxn },
      ]} />

      <Tabs defaultValue="overview">
        <div className="overflow-x-auto pb-1">
        <TabsList className="w-max min-w-full flex-nowrap justify-start gap-1 rounded-2xl bg-[var(--surface-secondary)] p-1">
          <TabsTrigger value="overview" className="rounded-xl">
            {tx('نمای کلی', 'Overview')}
          </TabsTrigger>
          <TabsTrigger value="contracts" className="rounded-xl">
            {tx('قراردادها', 'Contracts')}
          </TabsTrigger>
          <TabsTrigger value="parties" className="rounded-xl">
            {tx('پارتی‌ها', 'Parties')}
          </TabsTrigger>
          <TabsTrigger value="wagons" className="rounded-xl">
            {tx('واگن‌ها', 'Wagons')}
          </TabsTrigger>
          <TabsTrigger value="purchases" className="rounded-xl">{t('tabPurchases')}</TabsTrigger>
          <TabsTrigger value="payments" className="rounded-xl">{t('tabPayments')}</TabsTrigger>
          <TabsTrigger value="ledger" className="rounded-xl">{t('tabLedger')}</TabsTrigger>
          <TabsTrigger value="documents" className="rounded-xl">
            {tx('اسناد', 'Documents')}
          </TabsTrigger>
        </TabsList>
        </div>

        <TabsContent value="overview">
          <Card className="border-[var(--border)] bg-[var(--card-bg)]">
            <CardContent className="space-y-3 p-5 text-sm text-[var(--text-secondary)]">
              <p>
                {tx('محصولات و موجودی این تأمین‌کننده در این نمای کلی است — نه در لیست اصلی.', 'Product balances live here on the detail account — not on the supplier list.')}
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {goods.map((g) => (
                  <div key={g.code} className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2">
                    <p className="font-semibold text-[var(--text-primary)]">{g.name}</p>
                    <p className="num text-xs text-[var(--text-muted)]">
                      {formatNumber(g.qty, 1)} {g.unit} · {formatCurrency(g.amount)}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contracts">
          <Card className="overflow-hidden border-[var(--border)] bg-[var(--card-bg)]">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {tx('قراردادهای این تأمین‌کننده', 'Contracts with this supplier')}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-4 lg:pb-0">
              <ResponsiveData
                table={
                  <div className="table-scroll">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{tx('شماره', 'Number')}</TableHead>
                          <TableHead>{t('colProduct')}</TableHead>
                          <TableHead>{tx('مقدار', 'Qty')}</TableHead>
                          <TableHead>{tx('محل', 'Location')}</TableHead>
                          <TableHead>{t('colStatus')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {linkedContracts.length === 0 ? (
                          <TableEmpty
                            colSpan={5}
                            message={tx('قراردادی ثبت نشده', 'No contracts yet')}
                          />
                        ) : null}
                        {linkedContracts.map((c) => (
                          <TableRow key={c.id}>
                            <TableCell>
                              <Link
                                href={`/dashboard/contracts/${c.id}`}
                                className="num font-semibold text-[var(--brand)] hover:underline"
                              >
                                {c.number}
                              </Link>
                            </TableCell>
                            <TableCell>{c.product}</TableCell>
                            <TableCell className="num">
                              {formatNumber(c.totalQty, 0)} {c.unit || ''}
                            </TableCell>
                            <TableCell>{c.location || '—'}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  isContractOpenForExpenses(c.status) ? 'success' : 'warning'
                                }
                              >
                                {isContractOpenForExpenses(c.status)
                                  ? locale === 'en'
                                    ? 'Active'
                                    : 'فعال'
                                  : locale === 'en'
                                    ? 'Inactive'
                                    : 'غیرفعال'}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                }
                cards={linkedContracts.map((c) => (
                  <MobileRecordCard
                    key={c.id}
                    title={c.number}
                    subtitle={c.product}
                    badge={
                      <Badge
                        variant={
                          isContractOpenForExpenses(c.status) ? 'success' : 'warning'
                        }
                      >
                        {isContractOpenForExpenses(c.status)
                          ? locale === 'en'
                            ? 'Active'
                            : 'فعال'
                          : locale === 'en'
                            ? 'Inactive'
                            : 'غیرفعال'}
                      </Badge>
                    }
                    metrics={[
                      {
                        label: tx('مقدار', 'Qty'),
                        value: `${formatNumber(c.totalQty, 0)} ${c.unit || ''}`,
                      },
                      { label: tx('محل', 'Location'), value: c.location || '—' },
                    ]}
                    footer={
                      <Link href={`/dashboard/contracts/${c.id}`}>
                        <Button size="sm" variant="outline">
                          {t('details')}
            </Button>
          </Link>
        }
      />
                ))}
              />
          </CardContent>
        </Card>
        </TabsContent>

        <TabsContent value="parties">
          <Card className="overflow-hidden border-[var(--border)] bg-[var(--card-bg)]">
        <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {tx('پارتی‌های لینک‌شده', 'Linked parties')}
              </CardTitle>
        </CardHeader>
            <CardContent className="px-0 pb-4 lg:pb-0">
              <ResponsiveData
                table={
                  <div className="table-scroll">
          <Table>
            <TableHeader>
              <TableRow>
                          <TableHead>{tx('پارتی', 'Party')}</TableHead>
                          <TableHead>{tx('قرارداد', 'Contract')}</TableHead>
                          <TableHead>{t('colProduct')}</TableHead>
                          <TableHead>{tx('محل', 'Location')}</TableHead>
                          <TableHead>{tx('قابل فروش', 'Sellable')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
                        {linkedParties.length === 0 ? (
                          <TableEmpty
                            colSpan={5}
                            message={tx('پارتی لینک‌شده نیست', 'No linked parties')}
                          />
                        ) : null}
                        {linkedParties.map((p) => (
                          <TableRow key={p.id}>
                            <TableCell>
                              <Link
                                href={`/dashboard/parties/${p.id}`}
                                className="num font-semibold text-[var(--accent)] hover:underline"
                              >
                                {p.number}
                              </Link>
                  </TableCell>
                  <TableCell>
                    <Link
                                href={`/dashboard/contracts/${p.contractId}`}
                                className="num text-[var(--brand)] hover:underline"
                    >
                                {p.contractNumber || p.contractId}
                    </Link>
                  </TableCell>
                            <TableCell>{p.product || '—'}</TableCell>
                            <TableCell>{p.location || '—'}</TableCell>
                            <TableCell className="num font-semibold text-[var(--success)]">
                              {formatNumber(p.sellable.qty, 0)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                }
                cards={linkedParties.map((p) => (
                  <MobileRecordCard
                    key={p.id}
                    title={p.number}
                    subtitle={`${p.contractNumber} · ${p.product || '—'}`}
                    metrics={[
                      { label: tx('محل', 'Location'), value: p.location || '—' },
                      {
                        label: tx('قابل فروش', 'Sellable'),
                        value: formatNumber(p.sellable.qty, 0),
                      },
                    ]}
                    footer={
                      <div className="flex gap-2">
                        <Link href={`/dashboard/parties/${p.id}`}>
                          <Button size="sm" variant="outline">
                            {t('details')}
                          </Button>
                        </Link>
                        <Link href={`/dashboard/contracts/${p.contractId}`}>
                          <Button size="sm" variant="ghost">
                            {tx('قرارداد', 'Contract')}
                          </Button>
                        </Link>
                      </div>
                    }
                  />
                ))}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card className="overflow-hidden border-[var(--border)] bg-[var(--card-bg)]">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t('goodsBreakdown')}</CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-4 lg:pb-0">
              <ResponsiveData
                table={
                  <div className="table-scroll">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t('colProduct')}</TableHead>
                          <TableHead>{t('colQty')}</TableHead>
                          <TableHead>{t('colUnit')}</TableHead>
                          <TableHead>{t('purchaseValue')}</TableHead>
                          <TableHead>{t('colPaid')}</TableHead>
                          <TableHead>{t('remaining')}</TableHead>
                          <TableHead>{t('lastPurchase')}</TableHead>
                          <TableHead>{t('txnCount')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {goods.length === 0 ? (
                          <TableEmpty colSpan={8} message={t('noRowsYet')} />
                        ) : null}
                        {goods.map((g) => (
                          <TableRow key={g.code}>
                            <TableCell className="font-medium">{g.name}</TableCell>
                            <TableCell className="num">{formatNumber(g.qty, 0)}</TableCell>
                            <TableCell>{g.unit}</TableCell>
                            <TableCell className="num">{formatCurrency(g.amount)}</TableCell>
                            <TableCell className="num text-[var(--success)]">{formatCurrency(g.paid)}</TableCell>
                            <TableCell className="num text-[var(--warning)]">
                              {formatCurrency(Math.max(0, g.amount - g.paid))}
                  </TableCell>
                            <TableCell className="num">{g.lastDate}</TableCell>
                            <TableCell className="num">{g.txnCount}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                }
                cards={goods.map((g) => (
                  <MobileRecordCard
                    key={g.code}
                    title={g.name}
                    subtitle={g.code}
                    metrics={[
                      { label: t('colQty'), value: `${formatNumber(g.qty, 0)} ${g.unit}` },
                      { label: t('purchaseValue'), value: formatCurrency(g.amount) },
                      { label: t('colPaid'), value: formatCurrency(g.paid) },
                      { label: t('txnCount'), value: String(g.txnCount) },
                    ]}
                  />
                ))}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="wagons">
          <Card className="overflow-hidden border-[var(--border)] bg-[var(--card-bg)]">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{tx('واگن‌های مرتبط', 'Linked wagons')}</CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-4">
              <ResponsiveData
                table={
                  <div className="table-scroll">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{tx('واگن', 'Wagon')}</TableHead>
                          <TableHead>{tx('پارتی', 'Party')}</TableHead>
                          <TableHead>{t('colStatus')}</TableHead>
                          <TableHead>{t('colQty')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {linkedWagons.length === 0 ? (
                          <TableEmpty colSpan={4} message={tx('واگنی نیست', 'No wagons')} />
                        ) : null}
                        {linkedWagons.map((w) => (
                          <TableRow key={w.id}>
                            <TableCell>
                              <Link href={`/dashboard/wagons/${w.id}`} className="font-semibold num hover:text-[var(--accent)]">
                                {w.wagonNumber}
                              </Link>
                  </TableCell>
                            <TableCell className="num">{w.partyNumber}</TableCell>
                            <TableCell>{w.status}</TableCell>
                            <TableCell className="num">{formatNumber(w.originWeight || w.unloadedWeight, 1)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                }
                cards={linkedWagons.map((w) => (
                  <MobileRecordCard
                    key={w.id}
                    title={w.wagonNumber}
                    subtitle={w.partyNumber}
                    metrics={[{ label: t('colStatus'), value: w.status }]}
                  />
                ))}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="__legacy_orders_hidden" className="hidden">
          <HistoryTable
            empty={t('noPurchaseOrders')}
            rows={orders.map((o) => ({
              id: o.id,
              code: o.code,
              date: o.date,
              product: o.product,
              qty: `${formatNumber(o.qty, 0)} ${o.unit}`,
              amount: formatCurrency(o.amount, o.currency),
              status: o.status,
              href: '/dashboard/purchases',
            }))}
          />
        </TabsContent>

        <TabsContent value="purchases">
          <HistoryTable
            empty={t('noCompanyPurchases')}
            rows={purchases.map((p) => ({
              id: p.id,
              code: p.number,
              date: p.date,
              product: p.product,
              qty: `${formatNumber(p.qty, 0)} ${p.unit}`,
              amount: formatCurrency(p.amount, p.currency),
              status: p.status,
              href: '/dashboard/purchases/company',
            }))}
          />
        </TabsContent>

        <TabsContent value="invoices">
          <HistoryTable
            empty={t('noPurchaseInvoices')}
            rows={invoices.map((i) => ({
              id: i.id,
              code: i.code || i.poCode,
              date: i.date,
              product: i.product,
              qty: formatNumber(i.qty, 0),
              amount: formatCurrency(i.amount, i.currency),
              status: i.status,
              href: '/dashboard/purchases/invoices',
            }))}
          />
        </TabsContent>

        <TabsContent value="payments">
          <div className="mb-4">
            <SupplierUnallocatedPayments supplierId={supplierId} />
          </div>
          <Card className="overflow-hidden border-[var(--border)] bg-[var(--card-bg)]">
            <CardContent className="px-0 pb-4 pt-4 lg:pb-0">
              <ResponsiveData
                table={
                  <div className="table-scroll">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t('colDate')}</TableHead>
                          <TableHead>{t('colInvoice')}</TableHead>
                          <TableHead>{t('colPaid')}</TableHead>
                          <TableHead>{t('colStatus')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {payments.length === 0 ? (
                          <TableEmpty colSpan={4} message={t('noRowsYet')} />
                        ) : null}
                        {payments.map((p) => (
                          <TableRow key={p.id}>
                            <TableCell className="num">{p.date}</TableCell>
                            <TableCell className="num">{p.invoice}</TableCell>
                            <TableCell className="num text-[var(--success)]">
                              {formatCurrency(p.amount, p.currency)}
                  </TableCell>
                            <TableCell>
                              <PurchaseStatusBadge status={p.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
                  </div>
                }
                cards={payments.map((p) => (
                  <MobileRecordCard
                    key={p.id}
                    title={p.invoice}
                    subtitle={p.date}
                    badge={<PurchaseStatusBadge status={p.status} />}
                    metrics={[{ label: t('colPaid'), value: formatCurrency(p.amount, p.currency) }]}
                  />
                ))}
              />
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="ledger">
          <Card className="overflow-hidden border-[var(--border)] bg-[var(--card-bg)]">
        <CardHeader className="pb-2">
              <CardTitle className="text-base">{t('tabLedger')}</CardTitle>
        </CardHeader>
            <CardContent className="px-0 pb-4 lg:pb-0">
              <ResponsiveData
                table={
                  <div className="table-scroll">
          <Table>
            <TableHeader>
              <TableRow>
                          <TableHead>{t('colDate')}</TableHead>
                          <TableHead>{t('colType')}</TableHead>
                          <TableHead>{t('code')}</TableHead>
                          <TableHead>{t('colProduct')}</TableHead>
                          <TableHead>{t('colQty')}</TableHead>
                          <TableHead>{t('colAmount')}</TableHead>
                          <TableHead>{t('colPaid')}</TableHead>
                          <TableHead>{t('colStatus')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
                        {ledger.length === 0 ? (
                          <TableEmpty colSpan={8} message={t('noRowsYet')} />
                        ) : null}
                        {ledger.map((r) => (
                          <TableRow key={r.id}>
                            <TableCell className="num">{r.date}</TableCell>
                            <TableCell>{r.type}</TableCell>
                            <TableCell className="num">{r.ref}</TableCell>
                            <TableCell>{r.product}</TableCell>
                            <TableCell className="num">{r.qty || '—'}</TableCell>
                            <TableCell className="num">{formatCurrency(r.amount)}</TableCell>
                            <TableCell className="num text-[var(--success)]">
                              {r.paid ? formatCurrency(r.paid) : '—'}
                            </TableCell>
                            <TableCell>
                              <PurchaseStatusBadge status={r.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
                  </div>
                }
                cards={ledger.map((r) => (
                  <MobileRecordCard
                    key={r.id}
                    title={r.ref}
                    subtitle={`${r.type} · ${r.date}`}
                    badge={<PurchaseStatusBadge status={r.status} />}
                    metrics={[
                      { label: t('colProduct'), value: r.product },
                      { label: t('colAmount'), value: formatCurrency(r.amount) },
                    ]}
                    extra={<ExtraRow label={t('colPaid')} value={r.paid ? formatCurrency(r.paid) : '—'} />}
                  />
                ))}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="info" className="hidden">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              [t('name'), supplier.name],
              [t('code'), supplier.code],
              [t('colCountry'), supplier.country],
              [t('phone'), supplier.phone || '—'],
              [t('colLastTxn'), supplier.lastTxn],
              [t('accountStatus'), supplier.cashBalance < 0 ? t('weOwe') : t('theyOwe')],
            ].map(([label, value]) => (
              <Card key={String(label)} className="border-[var(--border)] bg-[var(--card-bg)]">
                <CardContent className="p-4">
                  <p className="text-xs text-[var(--text-muted)]">{label}</p>
                  <p className="mt-1 text-base font-semibold text-[var(--text-primary)]">{value}</p>
        </CardContent>
      </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
      <RelatedJournal filter={{ supplierId }} />
    </div>
  );
}

function HistoryTable({
  empty,
  rows,
}: {
  empty: string;
  rows: Array<{
    id: number;
    code: string;
    date: string;
    product: string;
    qty: string;
    amount: string;
    status: string;
    href: string;
  }>;
}) {
  const { t } = useI18n();
  return (
    <Card className="overflow-hidden border-[var(--border)] bg-[var(--card-bg)]">
      <CardContent className="px-0 pb-4 pt-4 lg:pb-0">
        <ResponsiveData
          table={
            <div className="table-scroll">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('code')}</TableHead>
                    <TableHead>{t('colDate')}</TableHead>
                    <TableHead>{t('colProduct')}</TableHead>
                    <TableHead>{t('colQty')}</TableHead>
                    <TableHead>{t('colAmount')}</TableHead>
                    <TableHead>{t('colStatus')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? <TableEmpty colSpan={6} message={empty} /> : null}
                  {rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        <Link href={r.href} className="num font-semibold text-[var(--brand)] hover:underline">
                          {r.code}
                        </Link>
                      </TableCell>
                      <TableCell className="num">{r.date}</TableCell>
                      <TableCell>{r.product}</TableCell>
                      <TableCell className="num">{r.qty}</TableCell>
                      <TableCell className="num">{r.amount}</TableCell>
                      <TableCell>
                        <PurchaseStatusBadge status={r.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          }
          cards={
            rows.length === 0 ? (
              <p className="py-10 text-center text-sm text-[var(--text-muted)]">{empty}</p>
            ) : (
              rows.map((r) => (
                <MobileRecordCard
                  key={r.id}
                  title={r.code}
                  subtitle={`${r.product} · ${r.date}`}
                  badge={<PurchaseStatusBadge status={r.status} />}
                  metrics={[
                    { label: t('colQty'), value: r.qty },
                    { label: t('colAmount'), value: r.amount },
                  ]}
                />
              ))
            )
          }
        />
      </CardContent>
    </Card>
  );
}
