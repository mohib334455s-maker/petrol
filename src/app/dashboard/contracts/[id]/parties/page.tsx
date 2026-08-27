'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { PageHeader } from '@/components/shared/page-header';
import { ExtraRow, MobileRecordCard, ResponsiveData } from '@/components/shared/mobile-record-card';
import { contracts, parties } from '@/lib/demo-data';
import { formatNumber } from '@/lib/utils';
import { ExportButtons } from '@/components/shared/export-buttons';
import { useI18n } from '@/lib/i18n/store';

export default function ContractPartiesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { tx } = useI18n();
  const { id } = use(params);
  const contractId = Number(id);
  const contract = contracts.find((c) => c.id === contractId);
  const rows = parties.filter((p) => p.contractId === contractId);

  const totals = rows.reduce(
    (acc, p) => ({
      wagons: acc.wagons + p.wagons,
      qty: acc.qty + p.qty,
      arrived: acc.arrived + p.arrived,
      unloaded: acc.unloaded + p.unloaded,
      sold: acc.sold + p.sold,
      shortage: acc.shortage + p.shortage,
      waste: acc.waste + p.waste,
      sellable: acc.sellable + p.sellable,
      transit: acc.transit + p.transit,
    }),
    {
      wagons: 0,
      qty: 0,
      arrived: 0,
      unloaded: 0,
      sold: 0,
      shortage: 0,
      waste: 0,
      sellable: 0,
      transit: 0,
    }
  );

  const locations = [...new Set(rows.map((r) => r.location))];

  if (!contract) {
    return (
      <div className="space-y-4">
        <p>{tx('قرارداد یافت نشد.', 'Contract not found.')}</p>
        <Link href="/dashboard/contracts">
          <Button variant="outline">{tx('بازگشت', 'Back')}</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={tx(`پارتی‌های قرارداد ${contract.number}`, `Contract ${contract.number} parties`)}
        description={tx('تفکیک محل‌ها (آقینه / هرات / ...) و جمع کل', 'Location breakdown and grand total')}
        actions={
          <>
            <ExportButtons
              filename={`contract-${contract.number}-parties`}
              title={tx(`پارتی‌های ${contract.number}`, `${contract.number} parties`)}
              columns={[
                { key: 'number', label: tx('شماره پارتی', 'Party no.') },
                { key: 'location', label: tx('محل', 'Location') },
                { key: 'wagons', label: tx('واگن', 'Wagons') },
                { key: 'qty', label: tx('مقدار', 'Quantity') },
                { key: 'arrived', label: tx('آمد', 'Arrived') },
                { key: 'unloaded', label: tx('تخلیه', 'Unloaded') },
                { key: 'sold', label: tx('فروش', 'Sold') },
                { key: 'sellable', label: tx('قابل فروش', 'Sellable') },
                { key: 'transit', label: tx('ترانزیت', 'Transit') },
                { key: 'status', label: tx('وضعیت', 'Status') },
              ]}
              rows={rows}
            />
            <Link href={`/dashboard/contracts/${contract.id}`}>
            <Button variant="outline" size="sm">
              <ArrowRight className="me-2 h-4 w-4" />
              {tx('بازگشت به قرارداد', 'Back to contract')}
            </Button>
          </Link>
          </>
        }
      />

      {locations.map((location) => {
        const list = rows.filter((r) => r.location === location);
        return (
          <Card key={location}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                {tx(`محل: ${location}`, `Location: ${location}`)}
                <Badge variant="muted">{tx(`${list.length} پارتی`, `${list.length} parties`)}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-4 lg:pb-0">
              <ResponsiveData
                table={
                  <div className="table-scroll">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tx('شماره پارتی', 'Party no.')}</TableHead>
                    <TableHead>{tx('واگن/موتر', 'Wagon/vehicle')}</TableHead>
                    <TableHead>{tx('تعداد', 'Count')}</TableHead>
                    <TableHead>{tx('تن/لیتر', 'Ton/liter')}</TableHead>
                    <TableHead>{tx('آمد', 'Arrived')}</TableHead>
                    <TableHead>{tx('تخلیه', 'Unloaded')}</TableHead>
                    <TableHead>{tx('فروش', 'Sold')}</TableHead>
                    <TableHead>{tx('کسری', 'Shortage')}</TableHead>
                    <TableHead>{tx('ضایعات', 'Waste')}</TableHead>
                    <TableHead>{tx('قابل فروش', 'Sellable')}</TableHead>
                    <TableHead>{tx('ترانزیت', 'Transit')}</TableHead>
                    <TableHead>{tx('وضعیت', 'Status')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-semibold num">{p.number}</TableCell>
                      <TableCell className="num">{p.wagons}</TableCell>
                      <TableCell className="num">{p.wagons}</TableCell>
                      <TableCell className="num">{formatNumber(p.qty, 0)}</TableCell>
                      <TableCell className="num">{formatNumber(p.arrived, 0)}</TableCell>
                      <TableCell className="num">{formatNumber(p.unloaded, 0)}</TableCell>
                      <TableCell className="num">{formatNumber(p.sold, 0)}</TableCell>
                      <TableCell className="num">{formatNumber(p.shortage, 0)}</TableCell>
                      <TableCell className="num">{formatNumber(p.waste, 0)}</TableCell>
                      <TableCell className="num text-emerald-700">
                        {formatNumber(p.sellable, 0)}
                      </TableCell>
                      <TableCell className="num">{formatNumber(p.transit, 0)}</TableCell>
                      <TableCell>
                        <Badge variant="info">{p.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
                  </div>
                }
                cards={list.map((p) => (
                  <MobileRecordCard
                    key={p.id}
                    title={p.number}
                    subtitle={tx(`${p.wagons} واگن/موتر`, `${p.wagons} wagons/vehicles`)}
                    badge={<Badge variant="info">{p.status}</Badge>}
                    metrics={[
                      { label: tx('مقدار', 'Quantity'), value: formatNumber(p.qty, 0) },
                      { label: tx('قابل فروش', 'Sellable'), value: formatNumber(p.sellable, 0) },
                      { label: tx('آمد', 'Arrived'), value: formatNumber(p.arrived, 0) },
                      { label: tx('تخلیه', 'Unloaded'), value: formatNumber(p.unloaded, 0) },
                    ]}
                    extra={
                      <>
                        <ExtraRow label={tx('فروش', 'Sold')} value={formatNumber(p.sold, 0)} />
                        <ExtraRow label={tx('کسری', 'Shortage')} value={formatNumber(p.shortage, 0)} />
                        <ExtraRow label={tx('ضایعات', 'Waste')} value={formatNumber(p.waste, 0)} />
                        <ExtraRow label={tx('ترانزیت', 'Transit')} value={formatNumber(p.transit, 0)} />
                      </>
                    }
                  />
                ))}
              />
            </CardContent>
          </Card>
        );
      })}

      <Card className="border-[var(--brand)]/30 bg-[var(--surface-secondary)]">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{tx('جمع کل قرارداد', 'Contract totals')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              [tx('واگن', 'Wagons'), totals.wagons],
              [tx('مقدار', 'Quantity'), totals.qty],
              [tx('آمد', 'Arrived'), totals.arrived],
              [tx('تخلیه', 'Unloaded'), totals.unloaded],
              [tx('فروش', 'Sold'), totals.sold],
              [tx('کسری', 'Shortage'), totals.shortage],
              [tx('ضایعات', 'Waste'), totals.waste],
              [tx('قابل فروش', 'Sellable'), totals.sellable],
              [tx('ترانزیت', 'Transit'), totals.transit],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border bg-[var(--card-bg)] px-3 py-2">
                <p className="text-xs text-[var(--text-muted)]">{label}</p>
                <p className="font-bold num">{formatNumber(Number(value), 0)}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
