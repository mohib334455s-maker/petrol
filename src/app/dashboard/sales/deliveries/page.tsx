'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { useI18n } from '@/lib/i18n/store';
import { useOpsStore } from '@/lib/ops-store';
import { saleRemaining } from '@/lib/sales-flow';
import { todayIso } from '@/lib/purchase-flow';
import { formatNumber } from '@/lib/utils';

function SalesDeliveriesInner() {
  const { t, tx } = useI18n();
  const { company } = useCompanyStore();
  const searchParams = useSearchParams();
  const sales = useOpsStore((s) => s.saleOrders);
  const deliveries = useOpsStore((s) => s.saleDeliveries);
  const addDelivery = useOpsStore((s) => s.addSaleDelivery);
  const [open, setOpen] = useState(() => Boolean(searchParams.get('fromSale')));

  const rows = useMemo(
    () => deliveries.filter((d) => matchesCompany(d.company, company)),
    [deliveries, company]
  );

  const eligible = useMemo(
    () =>
      sales.filter(
        (s) =>
          matchesCompany(s.company, company) &&
          s.status !== 'cancelled' &&
          s.status !== 'draft' &&
          saleRemaining(s) > 0
      ),
    [sales, company]
  );

  const fromSale = searchParams.get('fromSale');
  const selected = eligible.find((s) => String(s.id) === fromSale) ?? eligible[0];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={tx('بارگیری / تحویل', 'Deliveries')}
        description={tx(
          'خروج فیزیکی کالا. فقط تا سقف مقدار رزرو/مانده فروش مجاز است.',
          'Physical outbound. Cannot exceed reserved / remaining sale qty.'
        )}
        actions={
          <Button onClick={() => setOpen(true)} disabled={eligible.length === 0}>
            <Plus className="ms-2 h-4 w-4" />
            {tx('بارگیری جدید', 'New delivery')}
          </Button>
        }
      />

      <Card className="rounded-xl border-[var(--border)] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{tx('اسناد بارگیری', 'Delivery documents')}</CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-4 lg:pb-0">
          <ResponsiveData
            table={
              <div className="table-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>{tx('فروش', 'Sale')}</TableHead>
                      <TableHead>{tx('مشتری', 'Customer')}</TableHead>
                      <TableHead>{t('colProduct')}</TableHead>
                      <TableHead>{t('colQty')}</TableHead>
                      <TableHead>{t('colDate')}</TableHead>
                      <TableHead>{t('colStatus')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableEmpty colSpan={7} message={tx('بارگیری نیست', 'No deliveries')} />
                    ) : null}
                    {rows.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-semibold num">{r.code}</TableCell>
                        <TableCell>
                          <Link href="/dashboard/sales" className="num text-teal-700 hover:underline">
                            {r.saleCode}
                          </Link>
                          <p className="text-[10px] text-slate-400">{r.chainRef}</p>
                        </TableCell>
                        <TableCell>
                          <Link href={`/dashboard/customers/${r.customerId}`} className="hover:text-teal-700">
                            {r.customerName}
                          </Link>
                        </TableCell>
                        <TableCell>{r.productName}</TableCell>
                        <TableCell className="num">
                          {formatNumber(r.qty, 1)} {r.unit}
                        </TableCell>
                        <TableCell className="num">{r.date}</TableCell>
                        <TableCell>
                          <StatusBadge domain="delivery" value={r.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            }
            cards={rows.map((r) => (
              <MobileRecordCard
                key={r.id}
                title={r.code}
                subtitle={`${r.saleCode} · ${r.customerName}`}
                badge={<StatusBadge domain="delivery" value={r.status} />}
                metrics={[
                  { label: t('colQty'), value: `${formatNumber(r.qty, 1)} ${r.unit}` },
                  { label: t('colDate'), value: r.date },
                ]}
              />
            ))}
          />
        </CardContent>
      </Card>

      <CompactFormDialog
        companyPicker={false}
        open={open}
        onClose={() => setOpen(false)}
        title={tx('بارگیری جدید', 'New delivery')}
        fields={[
          {
            key: 'saleOrderId',
            label: tx('سفارش فروش', 'Sale order'),
            type: 'select',
            required: true,
            options: eligible.map((s) => ({
              value: String(s.id),
              label: `${s.code} · ${s.customerName} · rem ${saleRemaining(s)}`,
            })),
          },
          { key: 'qty', label: t('colQty'), type: 'number', required: true },
          { key: 'date', label: t('colDate'), type: 'date', required: true },
          { key: 'vehicle', label: tx('وسیله', 'Vehicle'), type: 'text' },
          { key: 'notes', label: t('colNotes'), type: 'text' },
        ]}
        initial={{
          saleOrderId: selected ? String(selected.id) : '',
          qty: selected ? String(saleRemaining(selected)) : '',
          date: todayIso(),
        }}
        onSubmit={(values) => {
          addDelivery({
            saleOrderId: Number(values.saleOrderId),
            qty: Number(values.qty || 0),
            date: String(values.date || todayIso()),
            vehicle: String(values.vehicle || ''),
            notes: String(values.notes || ''),
          });
          setOpen(false);
        }}
      />
    </div>
  );
}

export default function SalesDeliveriesPage() {
  const { t } = useI18n();
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">{t('loading')}</p>}>
      <SalesDeliveriesInner />
    </Suspense>
  );
}

