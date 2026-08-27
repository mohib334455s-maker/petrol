'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, TrainFront } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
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
import { CompactFormDialog } from '@/components/shared/compact-form-dialog';
import { TableEmpty } from '@/components/shared/table-empty';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { useOpsStore, type OpsRow } from '@/lib/ops-store';
import { useI18n } from '@/lib/i18n/store';
import { formatNumber } from '@/lib/utils';
import { todayIso } from '@/lib/purchase-flow';
import { notifyAdminChange } from '@/lib/activity-store';
import {
  canFallbackToLocalStore,
  SERVER_UNAVAILABLE_MSG,
} from '@/lib/runtime-flags';
import { PageShell, SectionCard, TableToolbar } from '@/components/design-system';

const EMPTY: OpsRow[] = [];

type ShipmentRow = {
  id: number;
  source: 'api' | 'goods' | 'foreign';
  cmrNumber: string;
  contractId?: number;
  productName: string;
  weight: number;
  date: string;
  status: string;
  wagonNumber: string;
  company?: string;
};

/**
 * Unified Shipments / CMR module (replaces parallel Foreign Arrivals + Goods Arrivals nav).
 */
export default function ShipmentsCmrPage() {
  const { tn, locale, tx } = useI18n();
  const { company } = useCompanyStore();
  const goods = useOpsStore((s) => (s.lists.goodsArrivals ?? EMPTY) as OpsRow[]);
  const foreign = useOpsStore((s) => (s.lists.foreignArrivals ?? EMPTY) as OpsRow[]);
  const contracts = useOpsStore((s) => s.contracts);
  const addToList = useOpsStore((s) => s.addToList);
  const [createOpen, setCreateOpen] = useState(false);
  const [apiRows, setApiRows] = useState<ShipmentRow[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/shipments?pageSize=100');
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && Array.isArray(json.data)) {
          setApiRows(
            json.data.map((r: Record<string, unknown>) => ({
              id: Number(r.id),
              source: 'api' as const,
              cmrNumber: String(r.cmrNumber || ''),
              contractId: r.contractId != null ? Number(r.contractId) : undefined,
              productName: String(r.productCode || ''),
              weight: 0,
              date: String(r.shipmentDate || ''),
              status: String(r.status || 'planned'),
              wagonNumber: '',
              company: String(r.companyKey || ''),
            }))
          );
        }
      } catch {
        /* Postgres not ready */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const legacyRows = useMemo((): ShipmentRow[] => {
    const fromGoods = goods
      .filter((g) => matchesCompany(g.company as string, company))
      .map((g) => ({
        id: g.id,
        source: 'goods' as const,
        cmrNumber: String(g.cmrNumber || g.arrivalNumber || g.id),
        contractId: g.contractId != null ? Number(g.contractId) : undefined,
        productName: String(g.productName || ''),
        weight: Number(g.netWeight || g.cmrWeight || 0),
        date: String(g.arrivalDate || ''),
        status: String(g.status || 'arrived'),
        wagonNumber: String(g.wagonNumber || ''),
      }));
    const fromForeign = foreign
      .filter((f) => matchesCompany(f.company as string, company))
      .map((f) => ({
        id: f.id + 100000,
        source: 'foreign' as const,
        cmrNumber: String(f.arrivalNumber || f.id),
        contractId: f.contractId != null ? Number(f.contractId) : undefined,
        productName: String(f.productName || ''),
        weight: Number(f.unloadedWeight || f.initialWeight || 0),
        date: String(f.arrivalDate || ''),
        status: String(f.status || 'arrived'),
        wagonNumber: '',
      }));
    return [...fromGoods, ...fromForeign];
  }, [goods, foreign, company]);

  const rows =
    apiRows && apiRows.length > 0
      ? apiRows.filter((r) => matchesCompany(String(r.company || company), company))
      : legacyRows;

  return (
    <PageShell>
      <PageHeader
        title={tn('shipmentsCmr')}
        description={
          locale === 'en'
            ? 'Central CMR / shipment entity — Contract → Party → Shipment → Wagons'
            : 'موجودیت مرکزی محموله / CMR — قرارداد ← پارتی ← محموله ← واگن'
        }
        actions={
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 ms-1" />
            {tx('محموله جدید', 'New CMR')}
          </Button>
        }
      />

      <div className="rounded-lg border border-amber-200/80 bg-amber-50/50 px-4 py-3 text-sm text-amber-950">
        {locale === 'en'
          ? 'Foreign Arrivals and Goods Arrivals are merged here. Transit is a Wagons filter. Gydro moved to Reports.'
          : 'صفحات وارده خارجی و وارده جنسی اینجا ادغام شده‌اند. ترانزیت فیلتر واگن است. گیدرو به گزارش‌ها منتقل شد.'}
      </div>

      <SectionCard padding="none" className="overflow-hidden">
        <div className="p-4">
          <TableToolbar title={tx('فهرست محموله‌ها', 'Shipment list')} count={rows.length} />
        </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>CMR</TableHead>
              <TableHead>{tx('قرارداد', 'Contract')}</TableHead>
              <TableHead>{tx('کالا / وزن', 'Product / Weight')}</TableHead>
              <TableHead>{tx('تاریخ', 'Date')}</TableHead>
              <TableHead>{tx('وضعیت', 'Status')}</TableHead>
              <TableHead>{tx('واگن‌ها', 'Wagons')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableEmpty
                colSpan={6}
                message={tx('هنوز محموله‌ای ثبت نشده', 'No shipments yet')}
              />
            ) : (
              rows.map((r) => {
                const c = contracts.find((x) => x.id === r.contractId);
                return (
                  <TableRow key={`${r.source}-${r.id}`}>
                    <TableCell className="font-medium">{r.cmrNumber}</TableCell>
                    <TableCell>
                      {c ? (
                        <Link
                          className="text-sky-700 underline-offset-2 hover:underline"
                          href={`/dashboard/contracts/${c.id}`}
                        >
                          {c.number}
                        </Link>
                      ) : (
                        r.contractId || '—'
                      )}
                    </TableCell>
                    <TableCell>
                      {r.productName || '—'}
                      {r.weight > 0 ? ` · ${formatNumber(r.weight)}` : ''}
                    </TableCell>
                    <TableCell>{r.date || '—'}</TableCell>
                    <TableCell>
                      <Badge variant="info">{r.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/dashboard/wagons?contractId=${r.contractId || ''}`}
                        className="inline-flex items-center gap-1 text-sm text-teal-700"
                      >
                        <TrainFront className="h-3.5 w-3.5" />
                        {r.wagonNumber || tx('مشاهده', 'Open')}
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
      </SectionCard>

      <CompactFormDialog
        companyPicker={false}
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={tx('محموله / CMR جدید', 'New shipment / CMR')}
        fields={[
          { key: 'cmrNumber', label: 'CMR', required: true, dir: 'ltr' },
          {
            key: 'contractId',
            label: tx('قرارداد', 'Contract'),
            type: 'select',
            required: true,
            options: contracts
              .filter((c) => matchesCompany(c.company, company))
              .map((c) => ({ value: String(c.id), label: c.number })),
          },
          { key: 'origin', label: tx('مبدأ', 'Origin') },
          { key: 'border', label: tx('مرز', 'Border') },
          {
            key: 'shipmentDate',
            label: tx('تاریخ', 'Date'),
            type: 'date',
          },
          { key: 'notes', label: tx('یادداشت', 'Notes'), fullWidth: true },
        ]}
        initial={{ shipmentDate: todayIso() }}
        onSubmit={(values) => {
          const contractId = Number(values.contractId);
          const contract = contracts.find((c) => c.id === contractId);
          if (!contract) return;

          void (async () => {
            try {
              const res = await fetch('/api/shipments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  cmrNumber: values.cmrNumber,
                  companyId: 1,
                  companyKey: company,
                  contractId,
                  supplierId: contract.supplierId || 1,
                  origin: values.origin,
                  border: values.border,
                  shipmentDate: values.shipmentDate || todayIso(),
                  notes: values.notes,
                }),
              });
              if (res.ok) {
                const json = await res.json();
                setApiRows((prev) => [
                  ...(prev || []),
                  {
                    id: json.data.id,
                    source: 'api',
                    cmrNumber: json.data.cmrNumber,
                    contractId: json.data.contractId,
                    productName: '',
                    weight: 0,
                    date: json.data.shipmentDate || '',
                    status: json.data.status || 'planned',
                    wagonNumber: '',
                    company: json.data.companyKey,
                  },
                ]);
                notifyAdminChange({
                  action: 'create',
                  module: 'shipments',
                  moduleFa: 'محموله‌ها',
                  moduleEn: 'Shipments',
                  entityLabelFa: 'CMR',
                  entityLabelEn: 'CMR',
                  entityName: values.cmrNumber,
                });
                return;
              }
              const errBody = await res.json().catch(() => ({}));
              const errMsg =
                (errBody as { error?: string }).error || SERVER_UNAVAILABLE_MSG;
              if (!canFallbackToLocalStore()) {
                window.alert(errMsg);
                return;
              }
            } catch {
              if (!canFallbackToLocalStore()) {
                window.alert(SERVER_UNAVAILABLE_MSG);
                return;
              }
            }

            addToList('goodsArrivals', {
              id: Date.now(),
              company,
              cmrNumber: values.cmrNumber,
              arrivalNumber: values.cmrNumber,
              contractId,
              supplierId: contract.supplierId,
              productName: contract.product,
              arrivalDate: values.shipmentDate || todayIso(),
              origin: values.origin,
              netWeight: 0,
              status: 'planned',
              notes: values.notes,
            });
            notifyAdminChange({
              action: 'create',
              module: 'shipments',
              moduleFa: 'محموله‌ها',
              moduleEn: 'Shipments',
              entityLabelFa: 'CMR',
              entityLabelEn: 'CMR',
              entityName: values.cmrNumber,
              detailsFa: 'ثبت محلی تا Cutover پستگرس',
              detailsEn: 'Local until Postgres cutover',
            });
          })();
        }}
      />
    </PageShell>
  );
}

