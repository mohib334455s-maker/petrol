'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
import { MobileRecordCard, ResponsiveData } from '@/components/shared/mobile-record-card';
import { TableEmpty } from '@/components/shared/table-empty';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { products, warehouses } from '@/lib/demo-data';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';
import { PageShell, SectionCard, TableToolbar } from '@/components/design-system';

export default function InventoryPage() {
  const { t, tx } = useI18n();
  const { company } = useCompanyStore();
  const rows = warehouses.filter((w) => matchesCompany(w.company, company));

  const totals = products.map((p) => {
    const qty = rows.reduce((s, w) => s + (w.stock[p.code] ?? 0), 0);
    const reserved = rows.reduce((s, w) => s + (w.reserved[p.code] ?? 0), 0);
    const value = rows.reduce(
      (s, w) => s + (w.stock[p.code] ?? 0) * (w.unitPrice?.[p.code] ?? 0),
      0
    );
    return { ...p, qty, reserved, available: qty - reserved, value };
  });

  return (
    <PageShell>
      <PageHeader
        title={t('pageInventory')}
        description={tx('موجودی، رزرو، آزاد و ارزش — تجمیع همه گدام‌ها', 'Stock, reserved, available, and value across all warehouses')}
        actions={
          <>
            <ExportButtons
              filename="inventory"
              title={t('pageInventory')}
              columns={[
                { key: 'name', label: tx('کالا', 'Product') },
                { key: 'qty', label: tx('موجودی', 'Stock') },
                { key: 'reserved', label: tx('رزرو', 'Reserved') },
                { key: 'available', label: tx('قابل فروش', 'Available') },
                { key: 'value', label: tx('ارزش', 'Value') },
              ]}
              rows={totals.map((t) => ({
                name: t.name,
                qty: t.qty,
                reserved: t.reserved,
                available: t.available,
                value: t.value,
              }))}
            />
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="rounded-xl bg-[var(--card-bg)] shadow-none">
          <CardContent className="px-3 py-2.5">
            <p className="text-xs text-[var(--text-muted)]">{tx('موجودی کل', 'Total stock')}</p>
            <p className="mt-0.5 text-lg font-bold num">
              {formatNumber(
                totals.reduce((s, t) => s + t.qty, 0),
                0
              )}{' '}
              {tx('تن', 'tons')}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-xl bg-[var(--card-bg)] shadow-none">
          <CardContent className="px-3 py-2.5">
            <p className="text-xs text-[var(--text-muted)]">{tx('رزرو شده', 'Reserved')}</p>
            <p className="mt-0.5 text-lg font-bold num">
              {formatNumber(
                totals.reduce((s, t) => s + t.reserved, 0),
                0
              )}{' '}
              {tx('تن', 'tons')}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-xl bg-[var(--card-bg)] shadow-none">
          <CardContent className="px-3 py-2.5">
            <p className="text-xs text-[var(--text-muted)]">{tx('ارزش موجودی', 'Inventory value')}</p>
            <p className="mt-0.5 text-lg font-bold num">
              {formatCurrency(totals.reduce((s, t) => s + t.value, 0))}
            </p>
          </CardContent>
        </Card>
      </div>

      <SectionCard padding="none" className="overflow-hidden">
        <div className="p-4">
          <TableToolbar title={tx('به تفکیک کالا', 'By product')} count={totals.length} />
        </div>
          <ResponsiveData
            breakpoint="md"
            table={
              <div className="table-scroll">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('کالا', 'Product')}</TableHead>
                <TableHead>{tx('موجودی', 'Stock')}</TableHead>
                <TableHead>{tx('رزرو', 'Reserved')}</TableHead>
                <TableHead>{tx('قابل فروش', 'Available')}</TableHead>
                <TableHead>{tx('ارزش', 'Value')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {totals.map((t) => (
                <TableRow key={t.code}>
                  <TableCell className="font-semibold">{t.name}</TableCell>
                  <TableCell className="num">{formatNumber(t.qty, 0)}</TableCell>
                  <TableCell className="num">{formatNumber(t.reserved, 0)}</TableCell>
                  <TableCell className="num text-emerald-700">
                    {formatNumber(t.available, 0)}
                  </TableCell>
                  <TableCell className="num font-semibold">
                    {formatCurrency(t.value)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
              </div>
            }
            cards={
              totals.map((t) => {
                  const low = t.available > 0 && t.available < 50;
                  const empty = t.available <= 0;
                  return (
                    <MobileRecordCard
                      key={t.code}
                      title={t.name}
                      subtitle={`SKU ${t.code}`}
                      badge={
                        <Badge variant={empty ? 'danger' : low ? 'warning' : 'success'}>
                          {empty ? tx('ناموجود', 'Out of stock') : low ? tx('کم‌موجود', 'Low stock') : tx('موجود', 'In stock')}
                        </Badge>
                      }
                      metrics={[
                        { label: tx('موجودی فعلی', 'Current stock'), value: formatNumber(t.qty, 0) },
                        { label: tx('ارزش موجودی', 'Inventory value'), value: formatCurrency(t.value) },
                        { label: tx('قابل فروش', 'Available'), value: formatNumber(t.available, 0) },
                        { label: tx('رزرو', 'Reserved'), value: formatNumber(t.reserved, 0) },
                      ]}
                      preview={
                        <div className="mt-3 px-0.5">
                          <div className="mb-1 flex justify-between text-[10px] text-slate-400">
                            <span>{tx('نسبت آزاد', 'Available ratio')}</span>
                            <span className="num">
                              {t.qty ? Math.round((t.available / t.qty) * 100) : 0}%
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-secondary)]">
                            <div
                              className={empty ? 'h-full bg-red-400' : low ? 'h-full bg-amber-400' : 'h-full bg-teal-500'}
                              style={{ width: `${t.qty ? Math.min(100, (t.available / t.qty) * 100) : 0}%` }}
                            />
                          </div>
                        </div>
                      }
                    />
                  );
                })
            }
          />
      </SectionCard>
    </PageShell>
  );
}
