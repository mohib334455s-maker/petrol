'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowRight, Link2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/shared/page-header';
import { ExportButtons } from '@/components/shared/export-buttons';
import { PageShell } from '@/components/design-system';
import { goodsArrivals } from '@/lib/demo-data';
import { useI18n } from '@/lib/i18n/store';
import {
  calculateProfitLoss,
  emptyExpenses,
  sumDomesticExpenses,
  sumForeignExpenses,
} from '@/lib/calculations/profit-loss';
import { formatCurrency, formatNumber } from '@/lib/utils';

export default function GoodsArrivalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { tx } = useI18n();
  const arrival = goodsArrivals.find((g) => g.id === Number(id));

  if (!arrival) {
    return (
      <PageShell>
        <p className="text-sm text-[var(--text-secondary)]">
          {tx('وارده یافت نشد.', 'Goods arrival not found.')}
        </p>
        <Link href="/dashboard/goods-arrivals">
          <Button variant="outline">{tx('بازگشت', 'Back')}</Button>
        </Link>
      </PageShell>
    );
  }

  const expenses = { ...emptyExpenses, ...(arrival.expenses ?? {}) };
  const foreign = sumForeignExpenses(expenses);
  const domestic = sumDomesticExpenses(expenses);
  const impact = calculateProfitLoss({
    product: arrival.contractNumber,
    purchaseQty: arrival.netWeight,
    purchaseAmount: arrival.totalPrice,
    wasteQty: Math.abs(arrival.weightDiff),
    soldQty: 0,
    salesAmount: 0,
    remainingQty: arrival.netWeight,
    marketRate: arrival.pricePerUnit * 1.1,
    expenses,
  });

  const foreignItems: [string, number][] = [
    [tx('ترانسپورت خارجی', 'International transport'), expenses.transport],
    [tx('کمیسیون بانکی', 'Bank commission'), expenses.bankCommission],
    [tx('راه‌آهن', 'Railway'), expenses.railway],
    [tx('کرایه موتر', 'Truck rent'), expenses.truckRent],
    [tx('ذخیره', 'Storage'), expenses.storage],
    [tx('جریمه', 'Fine'), expenses.fine],
    [tx('بارگیری', 'Loading'), expenses.loading],
    [tx('گمرک خارجی', 'Foreign customs'), expenses.foreignCustoms],
    [tx('سایر', 'Other'), expenses.otherForeign],
  ];

  const domesticItems: [string, number][] = [
    [tx('گمرک', 'Customs'), expenses.customs],
    [tx('تلکس', 'Telex'), expenses.telex],
    [tx('راه‌آهن', 'Railway'), expenses.railwayLocal],
    [tx('خدمات مواد نفتی', 'Petroleum services'), expenses.oilServices],
    [tx('لابراتوار', 'Laboratory'), expenses.lab],
    [tx('جریمه توقف', 'Demurrage'), expenses.demurrage],
    [tx('خدمات بندری', 'Port services'), expenses.port],
    [tx('ترانسپورت', 'Transport'), expenses.transportLocal],
    [tx('ذخیره', 'Storage'), expenses.storageLocal],
    [tx('کمیسیون لیتری', 'Per-litre commission'), expenses.literCommission],
    [tx('حق‌الوزن', 'Weighing fee'), expenses.weighing],
    [tx('هزینه انتقال', 'Transfer expense'), expenses.transfer],
    [tx('مصارف دولتی', 'Government expenses'), expenses.government],
    [tx('مصارف قرارداد', 'Contract expenses'), expenses.contractCost],
    [tx('مصارف دفتر', 'Office expenses'), expenses.office],
    [tx('سایر', 'Other'), expenses.otherLocal],
  ];

  return (
    <PageShell>
      <PageHeader
        title={tx(`وارده جنسی ${arrival.number}`, `Goods arrival ${arrival.number}`)}
        description={`${arrival.dateJalali} | ${arrival.dateGregorian}`}
        actions={
          <>
            <ExportButtons
              filename={`goods-arrival-${arrival.number}`}
              title={tx(`وارده ${arrival.number}`, `Arrival ${arrival.number}`)}
              columns={[
                { key: 'field', label: tx('فیلد', 'Field') },
                { key: 'value', label: tx('مقدار', 'Value') },
              ]}
              rows={[
                { field: tx('تاریخ شمسی', 'Solar date'), value: arrival.dateJalali },
                { field: tx('تاریخ میلادی', 'Gregorian date'), value: arrival.dateGregorian },
                { field: tx('فروشنده', 'Supplier'), value: arrival.supplier },
                { field: tx('قرارداد', 'Contract'), value: arrival.contractNumber },
                { field: tx('محل', 'Location'), value: arrival.location },
                { field: tx('واگن', 'Wagon'), value: arrival.wagonNumber },
                { field: tx('وزن CMR', 'CMR weight'), value: arrival.cmrWeight },
                { field: tx('وزن خالص', 'Net weight'), value: arrival.netWeight },
                { field: tx('اختلاف وزن', 'Weight difference'), value: arrival.weightDiff },
                { field: tx('قیمت/تن', 'Price/ton'), value: arrival.pricePerUnit },
                { field: tx('قیمت کل', 'Total price'), value: arrival.totalPrice },
                { field: tx('بیلانس', 'Balance'), value: arrival.balance },
                { field: tx('مصارف خارجی', 'Foreign expenses'), value: foreign },
                { field: tx('مصارف داخلی', 'Domestic expenses'), value: domestic },
                ...foreignItems.map(([field, value]) => ({
                  field: `${tx('خارجی', 'Foreign')} - ${field}`,
                  value,
                })),
                ...domesticItems.map(([field, value]) => ({
                  field: `${tx('داخلی', 'Domestic')} - ${field}`,
                  value,
                })),
              ]}
            />
            <Link href="/dashboard/goods-arrivals">
            <Button variant="outline" size="sm">
              <ArrowRight className="me-2 h-4 w-4" />
              {tx('بازگشت', 'Back')}
            </Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          [tx('فروشنده', 'Supplier'), arrival.supplier],
          [tx('قرارداد', 'Contract'), arrival.contractNumber],
          [tx('محل / گدام', 'Location / warehouse'), `${arrival.location} / ${arrival.warehouse}`],
          [tx('شرکت', 'Company'), arrival.company === 'arya' ? tx('آریا', 'Arya') : tx('ترکمن', 'Turkmen')],
        ].map(([label, value]) => (
          <Card key={String(label)} className="border-[var(--border)] shadow-none">
            <CardContent className="p-4">
              <p className="text-xs text-[var(--text-muted)]">{label}</p>
              <p className="mt-1 font-semibold text-[var(--text-primary)]">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-[var(--border)] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{tx('اطلاعات وزن و قیمت', 'Weight and pricing information')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [tx('شماره واگن', 'Wagon number'), arrival.wagonNumber],
              [tx('شماره CMR', 'CMR number'), arrival.cmrNumber],
              [tx('وزن CMR', 'CMR weight'), formatNumber(arrival.cmrWeight, 2)],
              [tx('وزن خالص', 'Net weight'), formatNumber(arrival.netWeight, 2)],
              [tx('اختلاف وزن', 'Weight difference'), formatNumber(arrival.weightDiff, 2)],
              [tx('قیمت هر تن', 'Price per ton'), formatCurrency(arrival.pricePerUnit)],
              [tx('قیمت کل', 'Total price'), formatCurrency(arrival.totalPrice)],
              [tx('بیلانس', 'Balance'), formatCurrency(arrival.balance)],
            ].map(([label, value]) => (
              <div
                key={String(label)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2"
              >
                <p className="text-xs text-[var(--text-muted)]">{label}</p>
                <p className="mt-1 font-semibold num">{value}</p>
              </div>
            ))}
          </div>
          {arrival.notes ? (
            <p className="mt-4 text-sm text-[var(--text-secondary)]">
              {tx('توضیحات', 'Notes')}: {arrival.notes}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border-[var(--border)] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{tx('هزینه‌های مرتبط با واردات', 'Import-related expenses')}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [tx('حمل / ترانسپورت', 'Freight / transport'), expenses.transport + expenses.transportLocal],
            [tx('گمرک', 'Customs'), expenses.customs + expenses.foreignCustoms],
            [tx('خدمات', 'Services'), expenses.oilServices + expenses.port + expenses.lab],
            [tx('کمیسیون‌ها', 'Commissions'), expenses.bankCommission + expenses.literCommission],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2">
              <p className="text-xs text-[var(--text-muted)]">{label}</p>
              <p className="mt-1 font-bold num">{formatCurrency(Number(value))}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-[var(--border)] shadow-none">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              {tx('مصارف خارجی (نمونه ساختار ۲)', 'Foreign expenses (structure sample 2)')}{' '}
              <Badge variant="muted" className="ms-2">
                {formatCurrency(foreign)}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {foreignItems.map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between border-b border-[var(--border-subtle)] py-1.5 text-sm"
              >
                <span className="text-[var(--text-secondary)]">{label}</span>
                <span className="num font-medium">{formatCurrency(value)}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-[var(--border)] shadow-none">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              {tx('مصارف داخلی', 'Domestic expenses')}{' '}
              <Badge variant="muted" className="ms-2">
                {formatCurrency(domestic)}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {domesticItems.map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between border-b border-[var(--border-subtle)] py-1.5 text-sm"
              >
                <span className="text-[var(--text-secondary)]">{label}</span>
                <span className="num font-medium">{formatCurrency(value)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="border-[var(--success)]/30 bg-[var(--success-soft)] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Link2 className="h-4 w-4" />
            {tx('اثر خودکار روی سیستم (نمایش فاز ۱)', 'Automatic system impact (phase 1 view)')}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href={`/dashboard/contracts/${arrival.contractId}`}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 transition-colors hover:bg-[var(--surface-secondary)]"
          >
            <p className="text-xs text-[var(--text-muted)]">{tx('قرارداد', 'Contract')}</p>
            <p className="font-semibold num">{arrival.contractNumber}</p>
          </Link>
          <Link
            href={`/dashboard/suppliers/${arrival.supplierId}`}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 transition-colors hover:bg-[var(--surface-secondary)]"
          >
            <p className="text-xs text-[var(--text-muted)]">{tx('حساب فروشنده', 'Supplier account')}</p>
            <p className="font-semibold">{arrival.supplier}</p>
          </Link>
          <Link
            href={`/dashboard/warehouses/${arrival.warehouseId}`}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 transition-colors hover:bg-[var(--surface-secondary)]"
          >
            <p className="text-xs text-[var(--text-muted)]">{tx('موجودی گدام', 'Warehouse stock')}</p>
            <p className="font-semibold">{arrival.warehouse}</p>
          </Link>
          <Link
            href="/dashboard/profit-loss"
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 transition-colors hover:bg-[var(--surface-secondary)]"
          >
            <p className="text-xs text-[var(--text-muted)]">{tx('بهای تمام‌شده / تن', 'Landed cost / ton')}</p>
            <p className="font-semibold num">
              {formatCurrency(impact.costPerTon)}
            </p>
          </Link>
        </CardContent>
      </Card>
    </PageShell>
  );
}
