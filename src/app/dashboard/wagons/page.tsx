'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Plus, TrainFront } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { CompactFormDialog } from '@/components/shared/compact-form-dialog';
import { MetricStrip, StatusPill, contractStatusTone } from '@/components/ops/ops-ui';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { useOpsStore, type OpsRow } from '@/lib/ops-store';
import { useI18n } from '@/lib/i18n/store';
import {
  WAGON_STATUSES,
  wagonStatusLabel,
  normalizeWagonStatus,
} from '@/lib/ops-lifecycle';
import { computeWagonDashboard } from '@/lib/wagons';
import { formatNumber } from '@/lib/utils';
import { todayIso } from '@/lib/purchase-flow';
import {
  countrySelectOptions,
  portSelectOptions,
  vehicleTypeOptions,
} from '@/lib/catalog-master';
import { notifyAdminChange } from '@/lib/activity-store';
import { PageShell, SectionCard, TableToolbar } from '@/components/design-system';

const EMPTY: OpsRow[] = [];

export default function WagonsPage() {
  const { locale, tx, tn } = useI18n();
  const { company } = useCompanyStore();
  const searchParams = useSearchParams();
  const wagons = useOpsStore((s) => s.wagons);
  const addWagon = useOpsStore((s) => s.addWagon);
  const contracts = useOpsStore((s) => s.contracts);
  const parties = useOpsStore((s) => (s.lists.parties ?? EMPTY) as OpsRow[]);
  const [createOpen, setCreateOpen] = useState(false);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(() => searchParams.get('status') ?? '');
  const [contractId, setContractId] = useState(() => searchParams.get('contractId') ?? '');
  const [partyId, setPartyId] = useState('');
  const [border, setBorder] = useState('');
  const [warehouse, setWarehouse] = useState('');

  const scoped = useMemo(
    () => wagons.filter((w) => matchesCompany(w.company, company)).map((w) => w),
    [wagons, company]
  );

  const filtered = useMemo(() => {
    return scoped.filter((w) => {
      if (status && normalizeWagonStatus(w.status) !== status) return false;
      if (contractId && String(w.contractId) !== contractId) return false;
      if (partyId && String(w.partyId) !== partyId) return false;
      if (border && !w.border.toLowerCase().includes(border.toLowerCase())) return false;
      if (
        warehouse &&
        !w.warehouseName.toLowerCase().includes(warehouse.toLowerCase())
      )
        return false;
      if (q) {
        const hay = `${w.wagonNumber} ${w.supplierName} ${w.product} ${w.contractNumber} ${w.partyNumber}`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    });
  }, [scoped, status, contractId, partyId, border, warehouse, q]);

  const stats = computeWagonDashboard(scoped);

  const contractOptions = contracts
    .filter((c) => matchesCompany(c.company, company))
    .map((c) => ({ value: String(c.id), label: c.number }));

  const partyOptions = parties
    .filter((p) => matchesCompany(String(p.company || ''), company) || !p.company)
    .map((p) => ({
      value: String(p.id),
      label: String(p.number),
    }));

  return (
    <PageShell>
      <PageHeader
        title={tn('wagons')}
        description={tn('wagonsDesc')}
        actions={
          <>
            <Link href="/dashboard/wagons/unload">
              <Button variant="outline">{tx('تخلیه واگن', 'Unload')}</Button>
            </Link>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              {tx('واگن جدید', 'New wagon')}
            </Button>
          </>
        }
      />

      <MetricStrip
        items={[
          { label: tx('در راه', 'In transit'), value: stats.inTransit },
          { label: tx('مرز', 'At border'), value: stats.atBorder },
          { label: tx('گمرک', 'Customs'), value: stats.atCustoms },
          { label: tx('آزادشده', 'Released'), value: stats.released },
          { label: tx('منتظر تخلیه', 'Waiting unload'), value: stats.waitingUnload },
          { label: tx('در حال تخلیه', 'Unloading'), value: stats.unloading },
          { label: tx('تخلیه امروز', 'Unloaded today'), value: stats.unloadedToday, tone: 'ok' },
          { label: tx('تأخیر', 'Delayed'), value: stats.delayed, tone: 'danger' },
          {
            label: tx('وزن در راه', 'Weight in transit'),
            value: formatNumber(stats.weightInTransit, 2),
            tone: 'gold',
          },
        ]}
      />

      <SectionCard>
      <TableToolbar
        title={tx('فیلتر واگن‌ها', 'Wagon filters')}
        count={filtered.length}
        filters={<div className="grid w-full gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tx('شماره واگن / جستجو', 'Wagon no. / search')}
        />
        <Select value={contractId} onChange={(e) => setContractId(e.target.value)}>
          <option value="">{tx('همه قراردادها', 'All contracts')}</option>
          {contractOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
        <Select value={partyId} onChange={(e) => setPartyId(e.target.value)}>
          <option value="">{tx('همه پارتی‌ها', 'All parties')}</option>
          {partyOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{tx('همه وضعیت‌ها', 'All statuses')}</option>
          {WAGON_STATUSES.map((s) => (
            <option key={s} value={s}>
              {wagonStatusLabel(s, locale)}
            </option>
          ))}
        </Select>
        <Input
          value={border}
          onChange={(e) => setBorder(e.target.value)}
          placeholder={tx('مرز', 'Border')}
        />
        <Input
          value={warehouse}
          onChange={(e) => setWarehouse(e.target.value)}
          placeholder={tx('گدام مقصد', 'Dest warehouse')}
        />
        <Button
          variant="outline"
          onClick={() => {
            setQ('');
            setStatus('');
            setContractId('');
            setPartyId('');
            setBorder('');
            setWarehouse('');
          }}
        >
          {tx('پاک کردن فیلتر', 'Clear')}
        </Button>
      </div>}
      />
      </SectionCard>

      <SectionCard padding="none" className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tx('شماره واگن', 'Wagon')}</TableHead>
              <TableHead>{tx('قرارداد', 'Contract')}</TableHead>
              <TableHead>{tx('پارتی', 'Party')}</TableHead>
              <TableHead>{tx('محصول', 'Product')}</TableHead>
              <TableHead>{tx('وزن مبدأ', 'Origin wt')}</TableHead>
              <TableHead>{tx('تخلیه', 'Unloaded')}</TableHead>
              <TableHead>ETA</TableHead>
              <TableHead>{tx('وضعیت', 'Status')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-slate-500">
                  <TrainFront className="mx-auto mb-2 h-8 w-8 opacity-40" />
                  {tx('واگنی یافت نشد', 'No wagons found')}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((w) => (
                <TableRow key={w.id}>
                  <TableCell>
                    <Link
                      href={`/dashboard/wagons/${w.id}`}
                      className="font-bold text-teal-700 hover:underline num"
                    >
                      {w.wagonNumber}
                    </Link>
                  </TableCell>
                  <TableCell className="num">{w.contractNumber || '—'}</TableCell>
                  <TableCell className="num">{w.partyNumber || '—'}</TableCell>
                  <TableCell>{w.product || '—'}</TableCell>
                  <TableCell className="num">{formatNumber(w.originWeight, 2)}</TableCell>
                  <TableCell className="num">{formatNumber(w.unloadedWeight, 2)}</TableCell>
                  <TableCell className="num">{w.eta || '—'}</TableCell>
                  <TableCell>
                    <StatusPill
                      label={wagonStatusLabel(w.status, locale)}
                      tone={contractStatusTone(w.status)}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </SectionCard>

      <CompactFormDialog
        companyPicker={false}
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={tx('ثبت واگن', 'Register wagon')}
        fields={[
          { key: 'wagonNumber', label: tx('شماره واگن', 'Wagon number'), required: true, dir: 'ltr' },
          {
            key: 'contractId',
            label: tx('قرارداد', 'Contract'),
            type: 'select',
            options: contractOptions,
            required: true,
          },
          {
            key: 'partyId',
            label: tx('پارتی', 'Party'),
            type: 'select',
            options: partyOptions,
            required: true,
          },
          { key: 'originWeight', label: tx('وزن اسناد مبدأ', 'Origin weight'), type: 'number', min: 0, step: '0.01', suffix: 'تن' },
          {
            key: 'originCountry',
            label: tx('کشور مبدأ', 'Origin country'),
            type: 'select',
            options: countrySelectOptions(locale === 'en' ? 'en' : 'fa'),
          },
          {
            key: 'vehicleType',
            label: tx('نوع وسیله', 'Vehicle type'),
            type: 'select',
            options: vehicleTypeOptions(locale === 'en' ? 'en' : 'fa'),
          },
          { key: 'originStation', label: tx('ایستگاه مبدأ', 'Origin station') },
          {
            key: 'border',
            label: tx('مرز ورود', 'Entry border'),
            type: 'select',
            options: portSelectOptions(locale === 'en' ? 'en' : 'fa'),
          },
          { key: 'eta', label: 'ETA', type: 'date' },
          { key: 'notes', label: tx('توضیحات', 'Notes') },
        ]}
        onSubmit={(values) => {
          const c = contracts.find((x) => String(x.id) === String(values.contractId));
          const p = parties.find((x) => String(x.id) === String(values.partyId));
          if (!c || !p) return;
          const row = addWagon({
            wagonNumber: String(values.wagonNumber),
            contractId: c.id,
            contractNumber: c.number,
            partyId: Number(p.id),
            partyNumber: String(p.number),
            supplierName: c.supplierName,
            product: c.product,
            productCode: c.productCode || '',
            unit: c.unit || 'تن',
            company: c.company,
            originCountry: String(values.originCountry || ''),
            originStation: String(values.originStation || ''),
            border: String(values.border || ''),
            loadedAt: '',
            departedAt: '',
            eta: String(values.eta || ''),
            arrivedAt: '',
            unloadedAt: '',
            originWeight: Number(values.originWeight) || 0,
            borderWeight: 0,
            unloadedWeight: 0,
            wasteWeight: 0,
            currentLocation: String(values.originStation || values.originCountry || ''),
            status: 'planned',
            warehouseName: '',
            freightCost: 0,
            demurrageCost: 0,
            extraFreight: 0,
            documents: String(values.vehicleType || ''),
            notes: String(values.notes || ''),
          });
          if (!row) {
            window.alert(tx('شماره واگن تکراری یا نامعتبر', 'Duplicate or invalid wagon number'));
            return;
          }
          notifyAdminChange({
            action: 'create',
            module: 'wagons',
            moduleFa: 'واگن‌ها',
            moduleEn: 'Wagons',
            entityLabelFa: 'واگن',
            entityLabelEn: 'Wagon',
            entityName: row.wagonNumber,
          });
          setCreateOpen(false);
        }}
        initial={{ eta: todayIso() }}
      />
    </PageShell>
  );
}

