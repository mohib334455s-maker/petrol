'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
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
import { MobileRecordCard, ResponsiveData } from '@/components/shared/mobile-record-card';
import { TableEmpty } from '@/components/shared/table-empty';
import { CompactFormDialog } from '@/components/shared/compact-form-dialog';
import { PurchaseStatusBadge, useCompanyName } from '@/components/purchases/purchase-status-badge';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { useCompanyFormOptions } from '@/lib/use-company-form';
import { useI18n } from '@/lib/i18n/store';
import { useOpsStore } from '@/lib/ops-store';
import { useProductCatalog } from '@/lib/product-catalog';
import { todayIso } from '@/lib/purchase-flow';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { FlowLinks, PURCHASE_FLOW_STEPS } from '@/components/shared/flow-links';
import { currencySelectOptions } from '@/lib/catalog-master';
import { PageShell, SectionCard, TableToolbar } from '@/components/design-system';

export default function PurchaseOrdersPage() {
  const { t, tx, locale } = useI18n();
  const companyName = useCompanyName();
  const { company } = useCompanyStore();
  const { options: companyOptions, defaultCompany, showCompanyField } =
    useCompanyFormOptions();
  const catalog = useProductCatalog();
  const suppliers = useOpsStore((s) => s.suppliers);
  const orders = useOpsStore((s) => s.purchaseOrders);
  const purchases = useOpsStore((s) => s.companyPurchases);
  const addPurchaseOrder = useOpsStore((s) => s.addPurchaseOrder);
  const setPurchaseOrderStatus = useOpsStore((s) => s.setPurchaseOrderStatus);
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(() => searchParams.get('new') === '1');

  const rows = useMemo(
    () => orders.filter((o) => matchesCompany(o.company, company)),
    [orders, company]
  );

  const fields = useMemo(
    () =>
      [
        {
          key: 'supplierId',
          label: t('colSupplier'),
          type: 'select' as const,
          required: true,
          options: suppliers.map((s) => ({ value: String(s.id), label: s.name })),
        },
        {
          key: 'productCode',
          label: t('colProduct'),
          type: 'select' as const,
          required: true,
          options: catalog.map((p) => ({ value: p.code, label: `${p.label} (${p.unit})` })),
        },
        { key: 'qty', label: t('colQty'), type: 'number' as const, required: true },
        { key: 'unitPrice', label: t('colRate'), type: 'number' as const, required: true },
        { key: 'date', label: t('colOrderDate'), type: 'date' as const, required: true },
        {
          key: 'currency',
          label: t('colCurrency'),
          type: 'select' as const,
          options: currencySelectOptions(locale),
        },
        ...(showCompanyField
          ? [
              {
                key: 'company',
                label: t('colCompany'),
                type: 'select' as const,
                options: companyOptions,
              },
            ]
          : []),
        { key: 'notes', label: t('colNotes'), type: 'text' as const },
      ],
    [t, suppliers, catalog, companyOptions, showCompanyField, locale]
  );

  return (
    <PageShell>
      <FlowLinks
        steps={PURCHASE_FLOW_STEPS.map((s) => ({
          ...s,
          active: s.href === '/dashboard/purchases',
        }))}
      />

      <PageHeader
        title={tx('سفارش خرید عادی', 'Normal purchase orders')}
        description={tx(
          'فقط خرید غیرقراردادی. واردات قراردادی از مسیر قرارداد → پارتی → واگن → تخلیه مدیریت می‌شود.',
          'Ad-hoc purchases only. Contract imports use Contract → Party → Wagon → Unload.'
        )}
        actions={
          <>
            <Button
              onClick={() => setOpen(true)}
              disabled={suppliers.length === 0 || catalog.length === 0}
            >
              <Plus className="ms-2 h-4 w-4" />
              {tx('سفارش جدید', 'New order')}
            </Button>
          </>
        }
      />

      {suppliers.length === 0 ? (
        <p className="text-sm text-amber-700">
          <Link href="/dashboard/suppliers?new=1" className="underline">
            {t('selectSupplierFirst')}
          </Link>
        </p>
      ) : null}

      <SectionCard padding="none" className="overflow-hidden">
        <div className="p-4">
          <TableToolbar title={tx('لیست خریدها', 'Purchase list')} count={rows.length} />
        </div>
          <ResponsiveData
            table={
              <div className="table-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('colOrderNo')}</TableHead>
                      <TableHead>{tx('مرجع', 'Ref')}</TableHead>
                      <TableHead>{t('colSupplier')}</TableHead>
                      <TableHead>{t('colProduct')}</TableHead>
                      <TableHead>{t('colQty')}</TableHead>
                      <TableHead>{t('colApproxAmount')}</TableHead>
                      <TableHead>{t('colOrderDate')}</TableHead>
                      <TableHead>{t('colStatus')}</TableHead>
                      <TableHead className="text-center">{t('colActions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableEmpty colSpan={8} message={t('noPurchaseOrders')} />
                    ) : null}
                    {rows.map((r) => {
                      const purchase = purchases.find(
                        (p) => p.purchaseOrderId === r.id && p.status !== 'cancelled'
                      );
                      return (
                        <TableRow key={r.id}>
                          <TableCell className="font-semibold num">{r.code}</TableCell>
                          <TableCell className="num text-xs text-slate-500">{r.chainRef || r.code}</TableCell>
                          <TableCell>
                            <Link
                              href={`/dashboard/suppliers/${r.supplierId}`}
                              className="hover:text-teal-700"
                            >
                              {r.supplier}
                            </Link>
                          </TableCell>
                          <TableCell>{r.product}</TableCell>
                          <TableCell className="num">
                            {formatNumber(r.qty, 0)} {r.unit}
                          </TableCell>
                          <TableCell className="num font-semibold">
                            {formatCurrency(r.amount, r.currency)}
                          </TableCell>
                          <TableCell className="num">{r.date}</TableCell>
                          <TableCell>
                            <PurchaseStatusBadge status={r.status} />
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center justify-end gap-1">
                              {r.status === 'pending' ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setPurchaseOrderStatus(r.id, 'approved')}
                                >
                                  {t('approve')}
                                </Button>
                              ) : null}
                              {r.status === 'approved' || r.status === 'completed' ? (
                                <Link href={`/dashboard/purchases/company?fromOrder=${r.id}`}>
                                  <Button size="sm" variant="outline">
                                    {t('receiveGoods')}
                                  </Button>
                                </Link>
                              ) : null}
                              {r.status !== 'cancelled' && r.status !== 'completed' ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setPurchaseOrderStatus(r.id, 'cancelled')}
                                >
                                  {t('cancelRecord')}
                                </Button>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            }
            cards={
              rows.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">{t('noPurchaseOrders')}</p>
              ) : (
                rows.map((r) => (
                  <MobileRecordCard
                    key={r.id}
                    title={r.code}
                    subtitle={`${r.supplier} · ${r.date}`}
                    badge={<PurchaseStatusBadge status={r.status} />}
                    metrics={[
                      { label: t('colProduct'), value: r.product },
                      { label: t('colQty'), value: `${formatNumber(r.qty, 0)} ${r.unit}` },
                      {
                        label: t('colApproxAmount'),
                        value: formatCurrency(r.amount, r.currency),
                      },
                      { label: t('colCompany'), value: companyName(r.company) },
                    ]}
                  />
                ))
              )
            }
          />
      </SectionCard>

      <CompactFormDialog
        companyPicker={false}
        open={open}
        onClose={() => setOpen(false)}
        title={tx('خرید جدید', 'New purchase')}
        description={tx(
          'تأمین‌کننده، کالا، مقدار و نرخ را وارد کنید.',
          'Enter vendor, product, quantity and rate.'
        )}
        fields={fields}
        initial={{
          date: todayIso(),
          qty: '',
          unitPrice: '',
          currency: 'USD',
          company: defaultCompany,
        }}
        submitLabel={t('save')}
        onSubmit={(values) => {
          const supplier = suppliers.find((s) => String(s.id) === values.supplierId);
          const product = catalog.find((p) => p.code === values.productCode);
          if (!supplier || !product) return;
          addPurchaseOrder({
            date: values.date || todayIso(),
            expectedDate: '',
            supplier: supplier.name,
            supplierId: supplier.id,
            product: product.label,
            productCode: product.code,
            qty: Number(values.qty || 0),
            unit: product.unit,
            unitPrice: Number(values.unitPrice || 0),
            currency: values.currency || 'USD',
            company: values.company === 'turkmen' ? 'turkmen' : defaultCompany,
            notes: values.notes || '',
          });
        }}
      />
    </PageShell>
  );
}

