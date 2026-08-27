'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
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
import { useCompanyFormOptions } from '@/lib/use-company-form';
import { useI18n } from '@/lib/i18n/store';
import { useOpsStore } from '@/lib/ops-store';
import { lotAvailable } from '@/lib/sales-flow';
import type { TransferStatus } from '@/lib/warehouse-transfer';
import { todayIso } from '@/lib/purchase-flow';
import { formatNumber } from '@/lib/utils';

const NEXT: Partial<Record<TransferStatus, TransferStatus>> = {
  draft: 'dispatched',
  dispatched: 'in_transit',
  in_transit: 'received',
};

export default function WarehouseTransfersPage() {
  const { t, tx } = useI18n();
  const { company } = useCompanyStore();
  const { options: companyOptions, defaultCompany, showCompanyField } = useCompanyFormOptions();
  const warehouses = useOpsStore((s) => s.warehouseEntities);
  const lots = useOpsStore((s) => s.stockLots);
  const transfers = useOpsStore((s) => s.warehouseTransfers);
  const addTransfer = useOpsStore((s) => s.addWarehouseTransfer);
  const setStatus = useOpsStore((s) => s.setWarehouseTransferStatus);
  const [open, setOpen] = useState(false);

  const rows = useMemo(
    () => transfers.filter((x) => matchesCompany(x.company, company)),
    [transfers, company]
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
        key: 'stockLotId',
        label: tx('لات موجودی', 'Stock lot'),
        type: 'select' as const,
        required: true,
        options: activeLots.map((l) => ({
          value: String(l.id),
          label: `${l.productName} · ${l.warehouseName} · avail ${lotAvailable(l.qty, l.reserved)}`,
        })),
      },
      {
        key: 'destWarehouseId',
        label: tx('ذخیره مقصد', 'Destination'),
        type: 'select' as const,
        required: true,
        options: warehouses
          .filter((w) => matchesCompany(w.company, company))
          .map((w) => ({ value: String(w.id), label: w.name })),
      },
      { key: 'qty', label: t('colQty'), type: 'number' as const, required: true },
      { key: 'vehicle', label: tx('وسیله/واگن', 'Vehicle/Wagon'), type: 'text' as const },
      { key: 'date', label: t('colDate'), type: 'date' as const, required: true },
      ...(showCompanyField
        ? [{ key: 'company', label: t('colCompany'), type: 'select' as const, options: companyOptions }]
        : []),
      { key: 'notes', label: t('colNotes'), type: 'text' as const },
    ],
    [activeLots, warehouses, company, t, tx, showCompanyField, companyOptions]
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={tx('انتقال بین ذخایر', 'Warehouse transfers')}
        description={tx(
          'سند مستقل: Draft → Dispatched → In Transit → Received. تا دریافت مقصد تکمیل نمی‌شود.',
          'Standalone document: Draft → Dispatched → In Transit → Received.'
        )}
        actions={
          <Button onClick={() => setOpen(true)} disabled={activeLots.length === 0}>
            <Plus className="ms-2 h-4 w-4" />
            {tx('انتقال جدید', 'New transfer')}
          </Button>
        }
      />

      <Card className="rounded-xl border-[var(--border)] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{tx('اسناد انتقال', 'Transfer documents')}</CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-4 lg:pb-0">
          <ResponsiveData
            table={
              <div className="table-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>{tx('مبدأ', 'Source')}</TableHead>
                      <TableHead>{tx('مقصد', 'Dest')}</TableHead>
                      <TableHead>{t('colProduct')}</TableHead>
                      <TableHead>{t('colQty')}</TableHead>
                      <TableHead>{t('colDate')}</TableHead>
                      <TableHead>{t('colStatus')}</TableHead>
                      <TableHead className="text-center">{t('colActions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableEmpty colSpan={8} message={tx('انتقالی نیست', 'No transfers')} />
                    ) : null}
                    {rows.map((r) => {
                      const next = NEXT[r.status];
                      return (
                        <TableRow key={r.id}>
                          <TableCell className="font-semibold num">{r.code}</TableCell>
                          <TableCell>{r.sourceWarehouseName}</TableCell>
                          <TableCell>{r.destWarehouseName}</TableCell>
                          <TableCell>{r.productName}</TableCell>
                          <TableCell className="num">
                            {formatNumber(r.qty, 1)} {r.unit}
                          </TableCell>
                          <TableCell className="num">{r.date}</TableCell>
                          <TableCell>
                            <StatusBadge domain="transfer" value={r.status} />
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1">
                              {next ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setStatus(r.id, next)}
                                >
                                  → {next}
                                </Button>
                              ) : null}
                              {r.status !== 'cancelled' && r.status !== 'received' ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setStatus(r.id, 'cancelled')}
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
            cards={rows.map((r) => (
              <MobileRecordCard
                key={r.id}
                title={r.code}
                subtitle={`${r.sourceWarehouseName} → ${r.destWarehouseName}`}
                badge={<StatusBadge domain="transfer" value={r.status} />}
                metrics={[
                  { label: t('colProduct'), value: r.productName },
                  { label: t('colQty'), value: `${formatNumber(r.qty, 1)} ${r.unit}` },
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
        title={tx('انتقال جدید', 'New transfer')}
        fields={fields}
        initial={{ date: todayIso(), company: defaultCompany, qty: '' }}
        onSubmit={(values) => {
          const lotId = Number(values.stockLotId);
          const lot = lots.find((l) => l.id === lotId);
          const destId = Number(values.destWarehouseId);
          const dest = warehouses.find((w) => w.id === destId);
          if (!lot || !dest) return;
          addTransfer({
            date: String(values.date || todayIso()),
            sourceWarehouseId: lot.warehouseId,
            sourceWarehouseName: lot.warehouseName,
            destWarehouseId: dest.id,
            destWarehouseName: dest.name,
            productCode: lot.productCode,
            productName: lot.productName,
            unit: lot.unit,
            qty: Number(values.qty || 0),
            stockLotId: lot.id,
            vehicle: String(values.vehicle || ''),
            company: (values.company as 'arya' | 'turkmen') || lot.company,
            notes: String(values.notes || ''),
          });
          setOpen(false);
        }}
      />
    </div>
  );
}

