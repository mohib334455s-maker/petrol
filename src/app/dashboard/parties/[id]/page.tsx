'use client';

import { use, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, PackagePlus, Pencil, TrainFront } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { FlowLinks, PURCHASE_FLOW_STEPS } from '@/components/shared/flow-links';
import { DetailPageShell } from '@/components/design-system';
import { MetricStrip, StatusPill, contractStatusTone } from '@/components/ops/ops-ui';
import { useOpsStore, type OpsRow } from '@/lib/ops-store';
import { calcSellable, normalizeParty, type PartyStageMetrics } from '@/lib/stock-lots';
import { computePartyMetrics } from '@/lib/contract-metrics';
import { summarizePartyWagons } from '@/lib/wagons';
import {
  partyStatusLabel,
  wagonStatusLabel,
} from '@/lib/ops-lifecycle';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';
import { RelatedJournal } from '@/components/journal/related-journal';
import { todayIso } from '@/lib/purchase-flow';
import { isPartyOpenForExpenses } from '@/lib/permissions';
import { exportToPdf } from '@/lib/export';
import { PartyFinancePanel } from '@/components/parties/party-finance-panel';

const EMPTY: OpsRow[] = [];

const STAGES: Array<{ key: keyof typeof STAGE_KEYS; fa: string; en: string }> = [
  { key: 'arrived', fa: 'آمد واگون / موتر', en: 'Arrived wagons/trucks' },
  { key: 'unloaded', fa: 'تخلیه', en: 'Unloaded' },
  { key: 'sold', fa: 'فروش', en: 'Sold' },
  { key: 'shortage', fa: 'کسرات', en: 'Shortage' },
  { key: 'waste', fa: 'ضایعات', en: 'Waste' },
  { key: 'sellable', fa: 'قابل فروش', en: 'Sellable' },
  { key: 'transit', fa: 'ترانزیت', en: 'Transit' },
];

const STAGE_KEYS = {
  arrived: true,
  unloaded: true,
  sold: true,
  shortage: true,
  waste: true,
  sellable: true,
  transit: true,
} as const;

export default function PartyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const partyId = Number(id);
  const { locale, t } = useI18n();
  const contracts = useOpsStore((s) => s.contracts);
  const warehouses = useOpsStore((s) => s.warehouseEntities);
  const receiveToWarehouse = useOpsStore((s) => s.receiveToWarehouse);
  const addStorageGoodsMove = useOpsStore((s) => s.addStorageGoodsMove);
  const setPartyStatus = useOpsStore((s) => s.setPartyStatus);
  const setList = useOpsStore((s) => s.setList);
  const raw = useOpsStore((s) =>
    ((s.lists.parties ?? EMPTY) as unknown as Record<string, unknown>[]).find(
      (p) => Number(p.id) === partyId
    )
  );
  const [editOpen, setEditOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [warehouseId, setWarehouseId] = useState('');
  const [draft, setDraft] = useState<Record<string, string>>({});

  const party = useMemo(() => (raw ? normalizeParty(raw) : null), [raw]);
  const contract = contracts.find((c) => c.id === party?.contractId);
  const wagonsAll = useOpsStore((s) => s.wagons);
  const lotsAll = useOpsStore((s) => s.stockLots);
  const [tab, setTab] = useState('overview');

  const partyWagons = useMemo(
    () => (party ? wagonsAll.filter((w) => w.partyId === party.id) : []),
    [wagonsAll, party]
  );
  const partyLots = useMemo(
    () => (party ? lotsAll.filter((l) => l.partyId === party.id) : []),
    [lotsAll, party]
  );
  const live = useMemo(() => {
    if (!party) return null;
    return computePartyMetrics({ party, wagons: partyWagons, lots: partyLots });
  }, [party, partyWagons, partyLots]);
  const wagonSummary = useMemo(() => summarizePartyWagons(partyWagons), [partyWagons]);

  if (!party) {
    return (
      <div className="space-y-4">
        <p>{locale === 'en' ? 'Party not found.' : 'پارتی یافت نشد.'}</p>
        <Link href="/dashboard/parties">
          <Button variant="outline">{t('back')}</Button>
        </Link>
      </div>
    );
  }

  const titleProduct = party.product || contract?.product || '—';
  const titleSupplier = party.supplierName || contract?.supplierName || '—';
  const unit = party.unit || contract?.unit || 'تن';

  const tabs = [
    { id: 'overview', label: locale === 'en' ? 'Overview' : 'نمای کلی' },
    { id: 'finance', label: locale === 'en' ? 'Finance' : 'مالی' },
    { id: 'wagons', label: locale === 'en' ? 'Wagons' : 'واگن‌ها' },
    { id: 'arrival', label: locale === 'en' ? 'Arrival' : 'رسیدن' },
    { id: 'unloading', label: locale === 'en' ? 'Unloading' : 'تخلیه' },
    { id: 'expenses', label: locale === 'en' ? 'Expenses' : 'مصارف' },
    { id: 'stock', label: locale === 'en' ? 'Stock' : 'موجودی' },
    { id: 'sales', label: locale === 'en' ? 'Sales' : 'فروش' },
    { id: 'documents', label: locale === 'en' ? 'Documents' : 'اسناد' },
    { id: 'timeline', label: locale === 'en' ? 'Timeline' : 'تایم‌لاین' },
  ];

  const openEdit = () => {
    const next: Record<string, string> = {
      plannedWagons: String(party.plannedWagons),
      plannedQty: String(party.plannedQty),
      location: party.location,
      notes: party.notes,
    };
    for (const s of STAGES) {
      const m = party[s.key] as PartyStageMetrics;
      next[`${s.key}Wagons`] = String(m.wagons);
      next[`${s.key}Count`] = String(m.count);
      next[`${s.key}Qty`] = String(m.qty);
    }
    setDraft(next);
    setEditOpen(true);
  };

  const saveEdit = () => {
    const rows = (useOpsStore.getState().lists.parties ?? []) as OpsRow[];
    const stage = (key: string): PartyStageMetrics => ({
      wagons: Number(draft[`${key}Wagons`] || 0),
      count: Number(draft[`${key}Count`] || 0),
      qty: Number(draft[`${key}Qty`] || 0),
    });
    const unloaded = stage('unloaded');
    const sold = stage('sold');
    const shortage = stage('shortage');
    const waste = stage('waste');
    const sellable = calcSellable({ unloaded, sold, shortage, waste });
    setList(
      'parties',
      rows.map((r) => {
        if (Number(r.id) !== party.id) return r;
        return {
          ...r,
          location: draft.location ?? party.location,
          notes: draft.notes ?? party.notes,
          plannedWagons: Number(draft.plannedWagons || 0),
          plannedQty: Number(draft.plannedQty || 0),
          wagons: Number(draft.plannedWagons || 0),
          qty: Number(draft.plannedQty || 0),
          arrivedWagons: stage('arrived').wagons,
          arrivedCount: stage('arrived').count,
          arrived: stage('arrived').qty,
          unloadedWagons: unloaded.wagons,
          unloadedCount: unloaded.count,
          unloaded: unloaded.qty,
          soldWagons: sold.wagons,
          soldCount: sold.count,
          sold: sold.qty,
          shortageWagons: shortage.wagons,
          shortageCount: shortage.count,
          shortage: shortage.qty,
          wasteWagons: waste.wagons,
          wasteCount: waste.count,
          waste: waste.qty,
          sellableWagons: sellable.wagons,
          sellableCount: sellable.count,
          sellable: sellable.qty,
          transitWagons: stage('transit').wagons,
          transitCount: stage('transit').count,
          transit: stage('transit').qty,
        };
      })
    );
    setEditOpen(false);
  };

  const receiveGoods = () => {
    const whId = Number(warehouseId);
    if (!whId || party.unloaded.qty <= 0) return;
    receiveToWarehouse({
      warehouseId: whId,
      productCode: party.productCode || contract?.productCode || 'DIESEL',
      productName: titleProduct,
      unit,
      qty: party.unloaded.qty,
      unitPrice: contract?.pricePerUnit || 0,
      contractId: party.contractId,
      contractNumber: party.contractNumber,
      partyId: party.id,
      partyNumber: party.number,
      supplierName: titleSupplier,
      company: party.company || contract?.company || 'arya',
      notes: `از پارتی ${party.number}`,
    });
    addStorageGoodsMove({
      warehouseId: whId,
      date: todayIso(),
      kind: 'unload',
      counterparty: titleSupplier,
      details: `تخلیه پارتی ${party.number} — ${formatNumber(party.unloaded.qty, 3)} ${unit} ${titleProduct}`,
      productName: titleProduct,
      productCode: party.productCode || contract?.productCode || 'DIESEL',
      qty: party.unloaded.qty,
      unit,
      partyLabel: party.number,
      partyId: party.id,
      contractId: party.contractId,
      notes: '',
      company: party.company || contract?.company || 'arya',
    });
    setReceiveOpen(false);
  };

  const partyCompany = party.company || contract?.company || 'arya';

  return (
    <>
      <div className="mb-4">
      <FlowLinks
        steps={PURCHASE_FLOW_STEPS.map((s) => ({
          ...s,
          active: s.href === '/dashboard/parties',
        }))}
      />
      </div>

      <DetailPageShell
        hero={{
          title: `${locale === 'en' ? 'Party' : 'پارتی'} ${party.number || party.id}`,
          subtitle: `${titleSupplier} · ${titleProduct}`,
          badges: [
            {
              label: partyStatusLabel(party.status, locale),
              tone: contractStatusTone(party.status),
            },
          ],
          meta: [
            {
              label: locale === 'en' ? 'Contract' : 'قرارداد',
              value: party.contractNumber || '—',
            },
            { label: locale === 'en' ? 'Location' : 'محل', value: party.location || '—' },
            { label: locale === 'en' ? 'Unit' : 'واحد', value: unit },
          ],
          metrics: live
            ? [
                {
                  label: locale === 'en' ? 'Planned' : 'برنامه',
                  value: `${formatNumber(live.plannedQty, 2)} ${unit}`,
                },
                {
                  label: locale === 'en' ? 'Unloaded' : 'تخلیه',
                  value: `${formatNumber(live.unloaded, 2)} ${unit}`,
                },
                {
                  label: locale === 'en' ? 'Sellable' : 'قابل‌فروش',
                  value: `${formatNumber(live.sellable, 2)} ${unit}`,
                  tone: 'success',
                },
                {
                  label: locale === 'en' ? 'Shortage' : 'کسری',
                  value: `${formatNumber(live.shortage, 2)} ${unit}`,
                  tone: live.shortage > 0 ? 'danger' : 'default',
                },
              ]
            : undefined,
          actions: (
            <div className="flex flex-wrap gap-2 max-sm:sticky max-sm:bottom-2 max-sm:z-10">
          <Button
            size="sm"
            onClick={() =>
              void exportToPdf(
                `${locale === 'en' ? 'Party' : 'پارتی'} ${party.number}`,
                [
                  { key: 'field', label: locale === 'en' ? 'Field' : 'فیلد' },
                  { key: 'value', label: locale === 'en' ? 'Value' : 'مقدار' },
                ],
                [
                  { field: locale === 'en' ? 'Party' : 'پارتی', value: party.number },
                  { field: locale === 'en' ? 'Contract' : 'قرارداد', value: party.contractNumber },
                  { field: locale === 'en' ? 'Vendor' : 'طرف قرارداد', value: titleSupplier },
                  { field: locale === 'en' ? 'Product' : 'کالا', value: titleProduct },
                  { field: locale === 'en' ? 'Unloaded' : 'تخلیه', value: party.unloaded.qty },
                  { field: locale === 'en' ? 'Sold' : 'فروش', value: party.sold.qty },
                  { field: locale === 'en' ? 'Shortage' : 'کسرات', value: party.shortage.qty },
                  { field: locale === 'en' ? 'Waste' : 'ضایعات', value: party.waste.qty },
                  { field: locale === 'en' ? 'Sellable' : 'قابل فروش', value: party.sellable.qty },
                ],
                { company: partyCompany, subtitle: titleSupplier }
              )
            }
          >
            {locale === 'en' ? 'Print / PDF' : 'خروجی پارتی'}
          </Button>
              <Button size="sm" variant="outline" onClick={openEdit}>
                <Pencil className="h-3.5 w-3.5" />
                {t('edit')}
              </Button>
              <Button size="sm" onClick={() => setReceiveOpen(true)}>
                <PackagePlus className="h-3.5 w-3.5" />
                {locale === 'en' ? 'Send to warehouse' : 'ورود به انبار'}
              </Button>
            </div>
          ),
        }}
        tabs={tabs}
        activeTab={tab}
        onTabChange={setTab}
      >

      <div className="flex flex-wrap items-center gap-2">
        <StatusPill
          label={partyStatusLabel(party.status, locale)}
          tone={contractStatusTone(party.status)}
        />
        <Link href={`/dashboard/wagons?partyId=${party.id}`}>
          <Button size="sm" variant="outline">
            <TrainFront className="h-4 w-4" />
            {locale === 'en' ? 'Wagons' : 'واگن‌ها'}
          </Button>
        </Link>
        <Link href={`/dashboard/wagons/unload`}>
          <Button size="sm" variant="outline">
            {locale === 'en' ? 'Unload wagon' : 'تخلیه واگن'}
          </Button>
        </Link>
      </div>

      {live ? (
        <MetricStrip
          items={[
            {
              label: locale === 'en' ? 'Planned' : 'برنامه',
              value: `${formatNumber(live.plannedQty, 2)} ${unit}`,
            },
            {
              label: locale === 'en' ? 'Loaded at origin' : 'بارگیری مبدأ',
              value: `${formatNumber(live.originLoaded, 2)} ${unit}`,
            },
            {
              label: locale === 'en' ? 'Arrived' : 'رسیده',
              value: `${formatNumber(live.arrived, 2)} ${unit}`,
            },
            {
              label: locale === 'en' ? 'Unloaded' : 'تخلیه',
              value: `${formatNumber(live.unloaded, 2)} ${unit}`,
            },
            {
              label: locale === 'en' ? 'Shortage' : 'کسری',
              value: `${formatNumber(live.shortage, 2)} ${unit}`,
              tone: 'danger',
            },
            {
              label: locale === 'en' ? 'Waste' : 'ضایعات',
              value: `${formatNumber(live.waste, 2)} ${unit}`,
            },
            {
              label: locale === 'en' ? 'Sellable' : 'قابل‌فروش',
              value: `${formatNumber(live.sellable, 2)} ${unit}`,
              tone: 'ok',
            },
            {
              label: locale === 'en' ? 'Sold' : 'فروخته',
              value: `${formatNumber(live.sold, 2)} ${unit}`,
            },
            {
              label: locale === 'en' ? 'Current stock' : 'موجودی فعلی',
              value: `${formatNumber(live.stockQty, 2)} ${unit}`,
              tone: 'gold',
            },
          ]}
        />
      ) : null}

      {tab === 'finance' && raw ? (
        <Card>
          <CardContent className="p-5">
            <PartyFinancePanel partyId={party.id} partyRaw={raw} />
          </CardContent>
        </Card>
      ) : null}

      {tab === 'wagons' ? (
        <Card>
          <CardContent className="space-y-3 p-5">
            <p className="text-sm text-[var(--text-secondary)]">
              {wagonSummary.planned} planned · {wagonSummary.arrived} arrived ·{' '}
              {wagonSummary.unloaded} unloaded · {wagonSummary.inTransit} in transit ·{' '}
              {wagonSummary.atBorder} at border
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{locale === 'en' ? 'Wagon' : 'واگن'}</TableHead>
                  <TableHead>{locale === 'en' ? 'Origin wt' : 'وزن مبدأ'}</TableHead>
                  <TableHead>{locale === 'en' ? 'Unloaded' : 'تخلیه'}</TableHead>
                  <TableHead>{locale === 'en' ? 'Status' : 'وضعیت'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {partyWagons.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell>
                      <Link
                        href={`/dashboard/wagons/${w.id}`}
                        className="font-bold text-[var(--accent)] num"
                      >
                        {w.wagonNumber}
                      </Link>
                    </TableCell>
                    <TableCell className="num">{formatNumber(w.originWeight, 2)}</TableCell>
                    <TableCell className="num">{formatNumber(w.unloadedWeight, 2)}</TableCell>
                    <TableCell>
                      <StatusPill
                        label={wagonStatusLabel(w.status, locale)}
                        tone={contractStatusTone(w.status)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'stock' ? (
        <Card>
          <CardContent className="p-5">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{locale === 'en' ? 'Warehouse' : 'گدام'}</TableHead>
                  <TableHead>{locale === 'en' ? 'Wagon' : 'واگن'}</TableHead>
                  <TableHead>{locale === 'en' ? 'Qty' : 'موجود'}</TableHead>
                  <TableHead>{locale === 'en' ? 'Sold' : 'فروش'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {partyLots.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{l.warehouseName}</TableCell>
                    <TableCell className="num">{l.wagonNumber || '—'}</TableCell>
                    <TableCell className="num">{formatNumber(l.qty, 2)}</TableCell>
                    <TableCell className="num">{formatNumber(l.soldQty || 0, 2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'timeline' ? (
        <ol className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-primary)] p-5">
          {partyWagons.flatMap((w) =>
            w.timeline.map((ev) => (
              <li key={`${w.id}-${ev.id}`} className="text-sm">
                <span className="font-bold num">{ev.at}</span> — {w.wagonNumber}:{' '}
                {wagonStatusLabel(ev.status, locale)}
                {ev.note ? ` (${ev.note})` : ''}
              </li>
            ))
          )}
        </ol>
      ) : null}

      {(tab === 'overview' ||
        tab === 'arrival' ||
        tab === 'unloading' ||
        tab === 'expenses' ||
        tab === 'sales' ||
        tab === 'documents') && (
        <>
      <section className="overflow-hidden rounded-[var(--card-radius)] border border-[var(--border)] bg-[var(--card-bg)]">
        <div className="grid gap-0 border-b border-[var(--border)] md:grid-cols-[auto_1fr_auto_auto]">
          <div className="flex items-center justify-center bg-[var(--surface-secondary)] px-5 py-4 text-2xl font-extrabold text-[var(--text-primary)] num">
            {party.number || party.id}
          </div>
          <div className="flex flex-col justify-center gap-1 bg-[var(--card-bg)] px-5 py-4 text-center">
            <p className="text-base font-extrabold text-[var(--text-primary)] sm:text-lg">{titleSupplier}</p>
            <p className="text-sm font-semibold text-[var(--text-secondary)]">
              {locale === 'en' ? 'Party' : 'پارتی'} {party.plannedQty || party.number}{' '}
              {unit} {titleProduct} — {locale === 'en' ? 'Contract' : 'قرارداد'}{' '}
              <Link
                href={`/dashboard/contracts/${party.contractId}`}
                className="text-[var(--accent)] hover:underline num"
              >
                {party.contractNumber}
              </Link>
            </p>
          </div>
          <div className="flex items-center justify-center bg-[var(--surface-secondary)] px-5 py-4 text-sm font-bold text-[var(--text-primary)]">
            {party.location || '—'}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant="info">{titleProduct}</Badge>
            <Badge variant="muted">{unit}</Badge>
            <Badge variant={isPartyOpenForExpenses(party.status) ? 'success' : 'warning'}>
              {isPartyOpenForExpenses(party.status)
                ? locale === 'en'
                  ? 'Active'
                  : 'فعال'
                : locale === 'en'
                  ? 'Inactive — expenses closed'
                  : 'غیرفعال — مصرف بسته'}
            </Badge>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setPartyStatus(
                  party.id,
                  isPartyOpenForExpenses(party.status) ? 'inactive' : 'active'
                )
              }
            >
              {isPartyOpenForExpenses(party.status)
                ? locale === 'en'
                  ? 'Deactivate party'
                  : 'غیرفعال کردن پارتی'
                : locale === 'en'
                  ? 'Reactivate party'
                  : 'فعال کردن پارتی'}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/parties">
              <Button size="sm" variant="outline">
                <ArrowRight className="ms-2 h-3.5 w-3.5" />
                {t('back')}
              </Button>
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-[var(--surface-secondary)]">
                <TableHead className="min-w-[160px]">
                  {locale === 'en' ? 'Status' : 'وضعیت'}
                </TableHead>
                <TableHead className="text-center">
                  {locale === 'en' ? 'Wagons / trucks' : 'تعداد واگون / موتر'}
                </TableHead>
                <TableHead className="text-center">
                  {locale === 'en' ? 'Count' : 'تعداد'}
                </TableHead>
                <TableHead className="text-center">
                  {locale === 'en' ? `Qty (${unit})` : `تناژ / لیتر (${unit})`}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {STAGES.map((s) => {
                const m = party[s.key] as PartyStageMetrics;
                return (
                  <TableRow key={s.key} className={s.key === 'sellable' ? 'bg-[var(--success-soft)]' : undefined}>
                    <TableCell className="font-semibold text-[var(--text-primary)]">
                      {locale === 'en' ? s.en : s.fa}
                    </TableCell>
                    <TableCell className="text-center num font-medium">
                      {formatNumber(m.wagons, 0)}
                    </TableCell>
                    <TableCell className="text-center num font-medium">
                      {formatNumber(m.count, 0)}
                    </TableCell>
                    <TableCell className="text-center num font-bold">
                      {formatNumber(m.qty, 3)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--text-muted)]">
              {locale === 'en' ? 'Planned qty' : 'مقدار برنامه‌ریزی'}
            </p>
            <p className="mt-1 text-xl font-bold num">
              {formatNumber(party.plannedQty, 0)} {unit}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--text-muted)]">
              {locale === 'en' ? 'Sellable' : 'قابل فروش'}
            </p>
            <p className="mt-1 text-xl font-bold num text-[var(--success)]">
              {formatNumber(party.sellable.qty, 0)} {unit}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--text-muted)]">
              {locale === 'en' ? 'Linked contract' : 'قرارداد مرتبط'}
            </p>
            <Link
              href={`/dashboard/contracts/${party.contractId}`}
              className="mt-1 block text-xl font-bold text-[var(--accent)] hover:underline num"
            >
              {party.contractNumber}
            </Link>
          </CardContent>
        </Card>
      </div>
      </>
      )}
      </DetailPageShell>

      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={locale === 'en' ? 'Edit party metrics' : 'ویرایش ارقام پارتی'}
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              {t('cancel')}
            </Button>
            <Button onClick={saveEdit}>{t('save')}</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>{locale === 'en' ? 'Location' : 'محل'}</Label>
            <Input
              value={draft.location ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, location: e.target.value }))}
            />
          </div>
          <div>
            <Label>{locale === 'en' ? 'Planned qty' : 'مقدار برنامه'}</Label>
            <Input
              type="number"
              dir="ltr"
              className="text-left"
              value={draft.plannedQty ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, plannedQty: e.target.value }))}
            />
          </div>
        </div>
        <div className="mt-4 space-y-3">
          {STAGES.filter((s) => s.key !== 'sellable').map((s) => (
            <div key={s.key} className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-3">
              <p className="mb-2 text-sm font-semibold text-[var(--text-secondary)]">
                {locale === 'en' ? s.en : s.fa}
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {(['Wagons', 'Count', 'Qty'] as const).map((suf) => (
                  <div key={suf}>
                    <Label className="text-xs">
                      {suf === 'Wagons'
                        ? locale === 'en'
                          ? 'Wagons'
                          : 'واگون'
                        : suf === 'Count'
                          ? locale === 'en'
                            ? 'Count'
                            : 'تعداد'
                          : unit}
                    </Label>
                    <Input
                      type="number"
                      dir="ltr"
                      className="text-left"
                      value={draft[`${s.key}${suf}`] ?? ''}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, [`${s.key}${suf}`]: e.target.value }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
          <p className="text-xs text-[var(--text-muted)]">
            {locale === 'en'
              ? 'Sellable is calculated automatically: unloaded − sold − shortage − waste.'
              : 'قابل فروش به‌صورت خودکار محاسبه می‌شود: تخلیه − فروش − کسرات − ضایعات.'}
          </p>
        </div>
      </Dialog>

      <RelatedJournal filter={{ partyId: party.id }} />

      <Dialog
        open={receiveOpen}
        onClose={() => setReceiveOpen(false)}
        title={locale === 'en' ? 'Receive into warehouse' : 'ورود تخلیه‌شده به انبار'}
        description={
          locale === 'en'
            ? `Creates a stock lot linked to contract ${party.contractNumber}.`
            : `یک موجودی قراردادمحور برای قرارداد ${party.contractNumber} ساخته می‌شود.`
        }
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setReceiveOpen(false)}>
              {t('cancel')}
            </Button>
            <Button onClick={receiveGoods} disabled={!warehouseId || party.unloaded.qty <= 0}>
              {t('save')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-[var(--text-secondary)]">
            {locale === 'en' ? 'Unloaded qty' : 'مقدار تخلیه'}:{' '}
            <strong className="num">
              {formatNumber(party.unloaded.qty, 3)} {unit}
            </strong>
          </p>
          <div>
            <Label>{locale === 'en' ? 'Warehouse' : 'انبار'}</Label>
            <Select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
              <option value="">—</option>
              {warehouses.map((w) => (
                <option key={w.id} value={String(w.id)}>
                  {w.name} — {w.location}
                </option>
              ))}
            </Select>
          </div>
          {warehouses.length === 0 ? (
            <Link href="/dashboard/warehouses" className="text-sm text-[var(--accent)] underline">
              {locale === 'en' ? 'Create a warehouse first' : 'ابتدا یک انبار بسازید'}
            </Link>
          ) : null}
        </div>
      </Dialog>
    </>
  );
}
