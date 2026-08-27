'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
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
import { ExtraRow, MobileRecordCard, ResponsiveData } from '@/components/shared/mobile-record-card';
import { TableEmpty } from '@/components/shared/table-empty';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { cmrShipments } from '@/lib/demo-data';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

const statusVariant: Record<string, 'success' | 'warning' | 'info' | 'muted' | 'danger'> = {
  تخلیه: 'success',
  در_راه: 'warning',
  ترانزیت: 'info',
  فروش: 'muted',
  بسته: 'danger',
};

export default function DieselGydroPage() {
  const { t, tx } = useI18n();
  const { company } = useCompanyStore();
  const [year, setYear] = useState('all');
  const [location, setLocation] = useState('all');
  const [product, setProduct] = useState('all');
  const [contract, setContract] = useState('all');
  const [status, setStatus] = useState('all');

  const base = useMemo(
    () => cmrShipments.filter((s) => s.isGydro && matchesCompany(s.company, company)),
    [company]
  );

  const years = useMemo(() => [...new Set(base.map((s) => s.year))].sort((a, b) => b - a), [base]);
  const locations = useMemo(() => [...new Set(base.map((s) => s.location))], [base]);
  const products = useMemo(() => [...new Set(base.map((s) => s.product))], [base]);
  const contracts = useMemo(() => [...new Set(base.map((s) => s.contractNumber))], [base]);
  const statuses = useMemo(() => [...new Set(base.map((s) => s.status))], [base]);

  const rows = base.filter((s) => {
    if (year !== 'all' && String(s.year) !== year) return false;
    if (location !== 'all' && s.location !== location) return false;
    if (product !== 'all' && s.product !== product) return false;
    if (contract !== 'all' && s.contractNumber !== contract) return false;
    if (status !== 'all' && s.status !== status) return false;
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={t('pageGydro')}
        description={tx(
          'محموله‌های CMR دیزل گیدرو — فیلتر سال، محل، کالا، قرارداد و وضعیت',
          'Diesel Gydro CMR shipments — filter by year, location, product, contract, and status'
        )}
        actions={
          <>
            <ExportButtons
              filename="diesel-gydro"
              title={t('pageGydro')}
              columns={[
                { key: 'number', label: tx('شماره', 'No.') },
                { key: 'dateJalali', label: tx('تاریخ', 'Date') },
                { key: 'loaderCompany', label: tx('شرکت بارکننده', 'Loader') },
                { key: 'wagonNumber', label: tx('شماره واگن', 'Wagon no.') },
                { key: 'location', label: tx('محل', 'Location') },
                { key: 'railwayCarriageNo', label: tx('شماره واگن ریل', 'Railway carriage no.') },
                { key: 'description', label: tx('توضیحات', 'Description') },
                { key: 'cmrWeight', label: tx('وزن CMR', 'CMR weight') },
                { key: 'netWeight', label: tx('وزن خالص', 'Net weight') },
                { key: 'weightDiff', label: 'CMR-NW' },
                { key: 'balance', label: tx('بیلانس', 'Balance') },
                { key: 'pricePerTon', label: tx('قیمت فی تن', 'Price/ton') },
                { key: 'totalPrice', label: tx('قیمت مجموع', 'Total price') },
                { key: 'status', label: tx('وضعیت', 'Status') },
                { key: 'contractNumber', label: tx('قرارداد', 'Contract') },
              ]}
              rows={rows}
            />
          </>
        }
      />

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Select value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="all">{tx('همه سال‌ها', 'All years')}</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
          <Select value={location} onChange={(e) => setLocation(e.target.value)}>
            <option value="all">{tx('همه محل‌ها', 'All locations')}</option>
            {locations.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </Select>
          <Select value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="all">{tx('همه کالاها', 'All products')}</option>
            {products.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
          <Select value={contract} onChange={(e) => setContract(e.target.value)}>
            <option value="all">{tx('همه قراردادها', 'All contracts')}</option>
            {contracts.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">{tx('همه وضعیت‌ها', 'All statuses')}</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{tx('محموله‌های دیزل گیدرو', 'Diesel Gydro shipments')}</CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-4 lg:pb-0">
          <ResponsiveData
            table={
              <div className="table-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tx('شماره', 'No.')}</TableHead>
                      <TableHead>{tx('تاریخ', 'Date')}</TableHead>
                      <TableHead>{tx('شرکت بارکننده', 'Loader')}</TableHead>
                      <TableHead>{tx('شماره واگن', 'Wagon no.')}</TableHead>
                      <TableHead>{tx('محل', 'Location')}</TableHead>
                      <TableHead>{tx('شماره واگن ریل', 'Railway carriage')}</TableHead>
                      <TableHead>{tx('توضیحات', 'Description')}</TableHead>
                      <TableHead>{tx('وزن CMR', 'CMR weight')}</TableHead>
                      <TableHead>{tx('وزن خالص', 'Net weight')}</TableHead>
                      <TableHead>{tx('تفاوت CMR و خالص', 'CMR − NW')}</TableHead>
                      <TableHead>{tx('بیلانس', 'Balance')}</TableHead>
                      <TableHead>{tx('قیمت فی تن', 'Price / ton')}</TableHead>
                      <TableHead>{tx('قیمت مجموع', 'Total price')}</TableHead>
                      <TableHead>{tx('وضعیت محموله', 'Status')}</TableHead>
                      <TableHead>{tx('قرارداد', 'Contract')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableEmpty colSpan={15} message={tx('محموله گیدرو یافت نشد', 'No Gydro shipments found')} />
                    ) : null}
                    {rows.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-semibold num">{s.number}</TableCell>
                        <TableCell className="num">{s.dateJalali}</TableCell>
                        <TableCell>{s.loaderCompany}</TableCell>
                        <TableCell className="num">{s.wagonNumber}</TableCell>
                        <TableCell>{s.location}</TableCell>
                        <TableCell className="num">{s.railwayCarriageNo}</TableCell>
                        <TableCell className="max-w-[180px] whitespace-normal">{s.description}</TableCell>
                        <TableCell className="num">{formatNumber(s.cmrWeight, 2)}</TableCell>
                        <TableCell className="num">{formatNumber(s.netWeight, 2)}</TableCell>
                        <TableCell className="num text-amber-700">{formatNumber(s.weightDiff, 2)}</TableCell>
                        <TableCell className="num">{formatNumber(s.balance, 2)}</TableCell>
                        <TableCell className="num">{formatCurrency(s.pricePerTon, s.currency)}</TableCell>
                        <TableCell className="num font-semibold">
                          {formatCurrency(s.totalPrice, s.currency)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusVariant[s.status] ?? 'muted'}>{s.status}</Badge>
                        </TableCell>
                        <TableCell>
                          {s.contractId ? (
                            <Link
                              href={`/dashboard/contracts/${s.contractId}`}
                              className="text-[var(--brand)] hover:underline num"
                            >
                              {s.contractNumber}
                            </Link>
                          ) : (
                            <span className="num">{s.contractNumber}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            }
            cards={
              rows.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  {tx('محموله گیدرو یافت نشد', 'No Gydro shipments found')}
                </p>
              ) : (
                rows.map((s) => (
                  <MobileRecordCard
                    key={s.id}
                    title={s.number}
                    subtitle={`${s.loaderCompany} · ${s.dateJalali}`}
                    badge={<Badge variant={statusVariant[s.status] ?? 'muted'}>{s.status}</Badge>}
                    metrics={[
                      { label: tx('محل', 'Location'), value: s.location },
                      { label: tx('وزن خالص', 'Net weight'), value: formatNumber(s.netWeight, 2) },
                      { label: tx('قیمت مجموع', 'Total price'), value: formatCurrency(s.totalPrice, s.currency) },
                      {
                        label: tx('قرارداد', 'Contract'),
                        value: s.contractId ? (
                          <Link
                            href={`/dashboard/contracts/${s.contractId}`}
                            className="text-[var(--brand)] hover:underline"
                          >
                            {s.contractNumber}
                          </Link>
                        ) : (
                          s.contractNumber
                        ),
                      },
                    ]}
                    extra={
                      <>
                        <ExtraRow label={tx('واگن', 'Wagon')} value={s.wagonNumber} />
                        <ExtraRow label={tx('واگن ریل', 'Railway carriage')} value={s.railwayCarriageNo} />
                        <ExtraRow label={tx('توضیحات', 'Description')} value={s.description} />
                        <ExtraRow label={tx('وزن CMR', 'CMR weight')} value={formatNumber(s.cmrWeight, 2)} />
                        <ExtraRow label="CMR-NW" value={formatNumber(s.weightDiff, 2)} />
                        <ExtraRow label={tx('بیلانس', 'Balance')} value={formatNumber(s.balance, 2)} />
                        <ExtraRow label={tx('قیمت فی تن', 'Price/ton')} value={formatCurrency(s.pricePerTon, s.currency)} />
                      </>
                    }
                  />
                ))
              )
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}
