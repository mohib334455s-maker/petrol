'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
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
import { CompactFormDialog } from '@/components/shared/compact-form-dialog';
import { MobileRecordCard, ResponsiveData } from '@/components/shared/mobile-record-card';
import { TableEmpty } from '@/components/shared/table-empty';
import { StatusBadge } from '@/components/shared/status-badge';
import {
  ViewAccountingEntryButton,
  journalHrefFor,
} from '@/components/journal/view-accounting-entry';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { useCompanyFormOptions } from '@/lib/use-company-form';
import { useI18n } from '@/lib/i18n/store';
import { useOpsStore } from '@/lib/ops-store';
import { lotAvailable, saleRemaining } from '@/lib/sales-flow';
import { todayIso } from '@/lib/purchase-flow';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { PageShell, SectionCard, TableToolbar } from '@/components/design-system';

export default function SalesOrdersPage() {
  const { t, tx } = useI18n();
  const { company } = useCompanyStore();
  const { options: companyOptions, defaultCompany, showCompanyField } = useCompanyFormOptions();
  const customers = useOpsStore((s) => s.customers);
  const lots = useOpsStore((s) => s.stockLots);
  const sales = useOpsStore((s) => s.saleOrders);
  const addSaleOrder = useOpsStore((s) => s.addSaleOrder);
  const confirmSaleOrder = useOpsStore((s) => s.confirmSaleOrder);
  const cancelSaleOrder = useOpsStore((s) => s.cancelSaleOrder);
  const [open, setOpen] = useState(false);

  const rows = useMemo(
    () => sales.filter((s) => matchesCompany(s.company, company)),
    [sales, company]
  );

  const activeLots = useMemo(
    () =>
      lots.filter(
        (l) =>
          matchesCompany(l.company, company) &&
          l.status === 'active' &&
          lotAvailable(l.qty, l.reserved) > 0
      ),
    [lots, company]
  );

  const fields = useMemo(
    () => [
      {
        key: 'customerId',
        label: tx('مشتری', 'Customer'),
        type: 'select' as const,
        required: true,
        options: customers.map((c) => ({ value: String(c.id), label: c.name })),
      },
      {
        key: 'stockLotId',
        label: tx('لات موجودی', 'Stock lot'),
        type: 'select' as const,
        required: true,
        options: activeLots.map((l) => ({
          value: String(l.id),
          label: `${l.productName} · ${l.contractNumber} · avail ${lotAvailable(l.qty, l.reserved)} · cost ${l.landedCostPerUnit ?? l.unitPrice}`,
        })),
      },
      { key: 'qty', label: t('colQty'), type: 'number' as const, required: true },
      { key: 'unitPrice', label: t('colRate'), type: 'number' as const, required: true },
      { key: 'date', label: t('colDate'), type: 'date' as const, required: true },
      ...(showCompanyField
        ? [{ key: 'company', label: t('colCompany'), type: 'select' as const, options: companyOptions }]
        : []),
      { key: 'notes', label: t('colNotes'), type: 'text' as const },
    ],
    [customers, activeLots, t, tx, showCompanyField, companyOptions]
  );

  return (
    <PageShell>
      <PageHeader
        title={tx('سفارش فروش', 'Sale orders')}
        description={tx(
          'فروش = تعهد تجاری (رزرو). بارگیری جداست. Available = Physical − Reserved.',
          'Sale = commercial commitment (reserve). Delivery is separate.'
        )}
        actions={
          <Button onClick={() => setOpen(true)} disabled={!customers.length || !activeLots.length}>
            <Plus className="ms-2 h-4 w-4" />
            {tx('فروش جدید', 'New sale')}
          </Button>
        }
      />

      <SectionCard padding="none" className="overflow-hidden">
        <div className="p-4">
          <TableToolbar title={tx('سفارش‌های فروش', 'Sale orders')} count={rows.length} />
        </div>
          <ResponsiveData
            table={
              <div className="table-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>{tx('مشتری', 'Customer')}</TableHead>
                      <TableHead>{t('colProduct')}</TableHead>
                      <TableHead>{tx('فروخته', 'Sold')}</TableHead>
                      <TableHead>{tx('بارگیری', 'Delivered')}</TableHead>
                      <TableHead>{tx('مانده بارگیری', 'Remaining')}</TableHead>
                      <TableHead>{t('colAmount')}</TableHead>
                      <TableHead>{t('colStatus')}</TableHead>
                      <TableHead className="text-center">{t('colActions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableEmpty colSpan={9} message={tx('فروشی نیست', 'No sales')} />
                    ) : null}
                    {rows.map((r) => {
                      const rem = saleRemaining(r);
                      return (
                        <TableRow key={r.id}>
                          <TableCell className="font-semibold num">{r.code}</TableCell>
                          <TableCell>
                            <Link
                              href={`/dashboard/customers/${r.customerId}`}
                              className="hover:text-teal-700"
                            >
                              {r.customerName}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <div>{r.productName}</div>
                            {r.contractNumber ? (
                              <Link
                                href={`/dashboard/contracts/${r.contractId}`}
                                className="text-xs text-teal-700 hover:underline"
                              >
                                {r.contractNumber}
                              </Link>
                            ) : null}
                          </TableCell>
                          <TableCell className="num">
                            {formatNumber(r.qty, 1)} {r.unit}
                          </TableCell>
                          <TableCell className="num">
                            {formatNumber(r.deliveredQty, 1)} {r.unit}
                          </TableCell>
                          <TableCell className="num font-semibold text-amber-800">
                            {formatNumber(rem, 1)} {r.unit}
                          </TableCell>
                          <TableCell className="num">{formatCurrency(r.amount)}</TableCell>
                          <TableCell>
                            <StatusBadge domain="sale" value={r.status} />
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap justify-end gap-1">
                              {r.status === 'draft' ? (
                                <Button size="sm" variant="outline" onClick={() => confirmSaleOrder(r.id)}>
                                  {tx('تأیید و رزرو', 'Confirm & reserve')}
                                </Button>
                              ) : null}
                              {r.status !== 'cancelled' && r.status !== 'draft' && rem > 0 ? (
                                <Link href={`/dashboard/sales/deliveries?fromSale=${r.id}`}>
                                  <Button size="sm" variant="outline">
                                    {tx('بارگیری', 'Deliver')}
                                  </Button>
                                </Link>
                              ) : null}
                              <ViewAccountingEntryButton
                                href={journalHrefFor({ saleOrderId: r.id })}
                              />
                              {r.status !== 'cancelled' && (Number(r.deliveredQty) || 0) === 0 ? (
                                <Button size="sm" variant="ghost" onClick={() => cancelSaleOrder(r.id)}>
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
            cards={rows.map((r) => (
              <MobileRecordCard
                key={r.id}
                title={r.code}
                subtitle={r.customerName}
                badge={<StatusBadge domain="sale" value={r.status} />}
                metrics={[
                  {
                    label: tx('فروخته / بارگیری / مانده', 'Sold / Delivered / Rem'),
                    value: `${formatNumber(r.qty, 0)} / ${formatNumber(r.deliveredQty, 0)} / ${formatNumber(saleRemaining(r), 0)}`,
                  },
                  { label: t('colAmount'), value: formatCurrency(r.amount) },
                ]}
              />
            ))}
          />
      </SectionCard>

      <CompactFormDialog
        companyPicker={false}
        open={open}
        onClose={() => setOpen(false)}
        title={tx('فروش جدید', 'New sale')}
        fields={fields}
        initial={{ date: todayIso(), company: defaultCompany, qty: '', unitPrice: '' }}
        onSubmit={(values) => {
          const customer = customers.find((c) => c.id === Number(values.customerId));
          const lot = lots.find((l) => l.id === Number(values.stockLotId));
          if (!customer || !lot) return;
          addSaleOrder({
            date: String(values.date || todayIso()),
            customerId: customer.id,
            customerName: customer.name,
            productCode: lot.productCode,
            productName: lot.productName,
            unit: lot.unit,
            qty: Number(values.qty || 0),
            unitPrice: Number(values.unitPrice || 0),
            company: (values.company as 'arya' | 'turkmen') || lot.company,
            stockLotId: lot.id,
            notes: String(values.notes || ''),
          });
          setOpen(false);
        }}
      />
    </PageShell>
  );
}

