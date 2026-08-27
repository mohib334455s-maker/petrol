'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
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
import { useI18n } from '@/lib/i18n/store';
import { useAuthStore } from '@/lib/auth-store';
import { canViewProfitLoss, usePermissionsStore } from '@/lib/permissions';
import { useOpsStore } from '@/lib/ops-store';
import { buildContractPnL } from '@/lib/pnl-engine';
import { balanceClass, formatCurrency, formatNumber } from '@/lib/utils';
import type { OpsRow } from '@/lib/ops-store';
import { PageShell, SectionCard, TableToolbar } from '@/components/design-system';

const EMPTY_PARTIES: OpsRow[] = [];

export default function ProfitLossPage() {
  const { t, tx } = useI18n();
  const role = useAuthStore((s) => s.role);
  const allowed = usePermissionsStore((s) => s.profitLossRoles);
  const { company } = useCompanyStore();
  const contracts = useOpsStore((s) => s.contracts);
  const parties = useOpsStore((s) => s.lists.parties ?? EMPTY_PARTIES);
  const wagons = useOpsStore((s) => s.wagons);
  const lots = useOpsStore((s) => s.stockLots);
  const payments = useOpsStore((s) => s.contractPayments);
  const expenses = useOpsStore((s) => s.expenseEntries);
  const sales = useOpsStore((s) => s.saleOrders);

  const rows = useMemo(() => {
    return contracts
      .filter((c) => matchesCompany(c.company, company))
      .map((contract) =>
        buildContractPnL({
          contract,
          parties,
          wagons,
          lots,
          payments,
          expenses,
          sales: sales ?? [],
        })
      );
  }, [contracts, company, parties, wagons, lots, payments, expenses, sales]);

  const totals = useMemo(
    () =>
      rows.reduce(
        (a, r) => ({
          purchaseValue: a.purchaseValue + r.purchaseValue,
          landed: a.landed + r.totalLandedCost,
          sales: a.sales + r.salesRevenue,
          realized: a.realized + r.realizedProfit,
          unrealized: a.unrealized + r.unrealizedInventoryValue,
          unsold: a.unsold + r.unsoldQty,
        }),
        { purchaseValue: 0, landed: 0, sales: 0, realized: 0, unrealized: 0, unsold: 0 }
      ),
    [rows]
  );

  if (!canViewProfitLoss(role, allowed)) {
    return (
      <PageShell>
        <PageHeader title={t('pageProfitLoss')} />
        <Card>
          <CardContent className="p-6 text-sm leading-7 text-slate-600">
            {tx(
              'صلاحیت مشاهده مفاد و ضرر برای حساب شما قید نشده است.',
              'Profit & loss access is not granted on your account.'
            )}
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageHeader
        title={t('pageProfitLoss')}
        description={tx(
          'موتور محاسبه واقعی: سود تحقق‌یافته از فروش جدا از ارزش موجودی فروخته‌نشده.',
          'Live P&L engine: realized profit stays separate from unrealized inventory value.'
        )}
        actions={
          <ExportButtons
            filename="profit-loss"
            title={t('pageProfitLoss')}
            columns={[
              { key: 'contractNumber', label: 'Contract' },
              { key: 'purchaseValue', label: 'Purchase' },
              { key: 'totalLandedCost', label: 'Landed' },
              { key: 'salesRevenue', label: 'Sales' },
              { key: 'realizedProfit', label: 'Realized' },
              { key: 'unrealizedInventoryValue', label: 'Unrealized' },
            ]}
            rows={rows}
          />
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: tx('ارزش خرید', 'Purchase value'), value: totals.purchaseValue },
          { label: tx('بهای تمام‌شده', 'Landed cost'), value: totals.landed },
          { label: tx('درآمد فروش', 'Sales revenue'), value: totals.sales },
          {
            label: tx('سود تحقق‌یافته', 'Realized Profit'),
            value: totals.realized,
            highlight: true,
          },
          {
            label: tx('ارزش موجودی تحقق‌نیافته', 'Unrealized Inventory'),
            value: totals.unrealized,
          },
        ].map((m) => (
          <Card key={m.label} className="rounded-xl border-[var(--border)] bg-[var(--surface-primary)] shadow-none">
            <CardContent className="px-3 py-2.5">
              <p className="text-xs font-semibold text-slate-500">{m.label}</p>
              <p
                className={`mt-1 num text-lg font-bold ${
                  m.highlight ? balanceClass(m.value) : 'text-slate-900'
                }`}
              >
                {formatCurrency(m.value)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <SectionCard padding="none" className="overflow-hidden">
        <div className="p-4">
          <TableToolbar title={tx('P&L به تفکیک قرارداد', 'P&L by contract')} count={rows.length} />
        </div>
          <ResponsiveData
            table={
              <div className="table-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tx('قرارداد', 'Contract')}</TableHead>
                      <TableHead>{tx('خرید', 'Purchase')}</TableHead>
                      <TableHead>{tx('مصارف خارجی', 'Foreign')}</TableHead>
                      <TableHead>{tx('مصارف داخلی', 'Local')}</TableHead>
                      <TableHead>{tx('کسری', 'Shortage')}</TableHead>
                      <TableHead>{tx('Landed', 'Landed')}</TableHead>
                      <TableHead>{tx('فی تمام‌شده', 'Cost/T')}</TableHead>
                      <TableHead>{tx('فروش', 'Sales')}</TableHead>
                      <TableHead>{tx('فی فروش', 'Avg sale')}</TableHead>
                      <TableHead>{tx('مانده', 'Unsold')}</TableHead>
                      <TableHead>{tx('سود تحقق‌یافته', 'Realized')}</TableHead>
                      <TableHead>{tx('موجودی تحقق‌نیافته', 'Unrealized')}</TableHead>
                      <TableHead>{tx('سود/تن', 'P/T')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableEmpty colSpan={13} message={tx('قراردادی نیست', 'No contracts')} />
                    ) : null}
                    {rows.map((r) => (
                      <TableRow key={r.contractId}>
                        <TableCell className="py-2">
                          <Link
                            href={`/dashboard/contracts/${r.contractId}`}
                            className="font-semibold text-teal-700 hover:underline"
                          >
                            {r.contractNumber}
                          </Link>
                          <p className="text-xs text-slate-500">{r.supplierName}</p>
                        </TableCell>
                        <TableCell className="py-2 num">{formatCurrency(r.purchaseValue)}</TableCell>
                        <TableCell className="py-2 num">{formatCurrency(r.foreignExpenses)}</TableCell>
                        <TableCell className="py-2 num">{formatCurrency(r.localExpenses)}</TableCell>
                        <TableCell className="py-2 num">{formatCurrency(r.shortageCost)}</TableCell>
                        <TableCell className="num font-semibold">
                          {formatCurrency(r.totalLandedCost)}
                        </TableCell>
                        <TableCell className="num">{formatCurrency(r.costPerTon)}</TableCell>
                        <TableCell className="num">{formatCurrency(r.salesRevenue)}</TableCell>
                        <TableCell className="num">{formatCurrency(r.avgSalePrice)}</TableCell>
                        <TableCell className="num">
                          {formatNumber(r.unsoldQty, 1)} {r.unit}
                        </TableCell>
                        <TableCell className={`num font-bold ${balanceClass(r.realizedProfit)}`}>
                          {formatCurrency(r.realizedProfit)}
                        </TableCell>
                        <TableCell className="num text-amber-800">
                          {formatCurrency(r.unrealizedInventoryValue)}
                        </TableCell>
                        <TableCell className="num">{formatCurrency(r.profitPerTon)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            }
            cards={
              rows.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  {tx('قراردادی نیست', 'No contracts')}
                </p>
              ) : (
                rows.map((r) => (
                  <MobileRecordCard
                    key={r.contractId}
                    title={r.contractNumber}
                    subtitle={r.supplierName}
                    metrics={[
                      {
                        label: tx('سود تحقق‌یافته', 'Realized'),
                        value: (
                          <span className={balanceClass(r.realizedProfit)}>
                            {formatCurrency(r.realizedProfit)}
                          </span>
                        ),
                      },
                      {
                        label: tx('موجودی تحقق‌نیافته', 'Unrealized'),
                        value: formatCurrency(r.unrealizedInventoryValue),
                      },
                      {
                        label: tx('مانده', 'Unsold'),
                        value: `${formatNumber(r.unsoldQty, 1)} ${r.unit}`,
                      },
                      { label: 'Landed', value: formatCurrency(r.totalLandedCost) },
                    ]}
                  />
                ))
              )
            }
          />
      </SectionCard>
    </PageShell>
  );
}
