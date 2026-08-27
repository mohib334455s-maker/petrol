'use client';

import { use, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  FileText,
  Plus,
  TrainFront,
  Wallet,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DetailPageShell } from '@/components/design-system';
import { CompactFormDialog } from '@/components/shared/compact-form-dialog';
import {
  MetricStrip,
  StatusPill,
  contractStatusTone,
} from '@/components/ops/ops-ui';
import { ProgressBars } from '@/components/ops/progress-bars';
import { useOpsStore, type OpsRow } from '@/lib/ops-store';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { RelatedJournal } from '@/components/journal/related-journal';
import {
  canAddPartyToContract,
  contractStatusLabel,
  CONTRACT_STATUSES,
  normalizeContractStatus,
  partyStatusLabel,
  wagonStatusLabel,
} from '@/lib/ops-lifecycle';
import { computeContractMetrics } from '@/lib/contract-metrics';
import { summarizePartyWagons } from '@/lib/wagons';
import { contractValue, paymentProgress } from '@/lib/contract-payments';
import { notifyAdminChange } from '@/lib/activity-store';
import { todayIso } from '@/lib/purchase-flow';
import { useI18n } from '@/lib/i18n/store';
import { useActivityStore } from '@/lib/activity-store';
import { ContractFinancePanel } from '@/components/contracts/contract-finance-panel';

const EMPTY: OpsRow[] = [];

export default function ContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const contractId = Number(id);
  const searchParams = useSearchParams();
  const { tx, locale } = useI18n();
  const contracts = useOpsStore((s) => s.contracts);
  const contractPaymentsAll = useOpsStore((s) => s.contractPayments);
  const partiesAll = useOpsStore((s) => (s.lists.parties ?? EMPTY) as OpsRow[]);
  const wagonsAll = useOpsStore((s) => s.wagons);
  const lotsAll = useOpsStore((s) => s.stockLots);
  const expensesAll = useOpsStore((s) => s.expenseEntries);
  const foreignArrivalsAll = useOpsStore(
    (s) => (s.lists.foreignArrivals ?? EMPTY) as OpsRow[]
  );
  const updateContract = useOpsStore((s) => s.updateContract);
  const addContractPayment = useOpsStore((s) => s.addContractPayment);
  const removeContractPayment = useOpsStore((s) => s.removeContractPayment);
  const activity = useActivityStore((s) => s.items);
  const [payOpen, setPayOpen] = useState(() => searchParams.get('pay') === '1');
  const [tab, setTab] = useState(() => searchParams.get('tab') || 'overview');

  const contract = useMemo(
    () => contracts.find((c) => c.id === contractId),
    [contracts, contractId]
  );
  const payments = useMemo(
    () => contractPaymentsAll.filter((p) => p.contractId === contractId),
    [contractPaymentsAll, contractId]
  );
  const contractParties = useMemo(
    () => partiesAll.filter((p) => Number(p.contractId) === contractId),
    [partiesAll, contractId]
  );
  const wagons = useMemo(
    () => wagonsAll.filter((w) => w.contractId === contractId),
    [wagonsAll, contractId]
  );
  const lots = useMemo(
    () => lotsAll.filter((l) => l.contractId === contractId),
    [lotsAll, contractId]
  );
  const expenses = useMemo(
    () => expensesAll.filter((e) => e.contractId === contractId),
    [expensesAll, contractId]
  );
  const arrivals = useMemo(
    () =>
      foreignArrivalsAll.filter(
        (a) =>
          Number(a.contractId) === contractId ||
          String(a.contractNumber) === contract?.number
      ),
    [foreignArrivalsAll, contractId, contract?.number]
  );

  const metrics = useMemo(() => {
    if (!contract) return null;
    return computeContractMetrics({
      contract,
      parties: contractParties,
      wagons,
      lots,
      payments,
      expenses,
    });
  }, [contract, contractParties, wagons, lots, payments, expenses]);

  if (!contract || !metrics) {
    return (
      <div className="space-y-4">
        <p>{tx('قرارداد یافت نشد.', 'Contract not found.')}</p>
        <Link href="/dashboard/contracts">
          <Button variant="outline">{tx('بازگشت', 'Back')}</Button>
        </Link>
      </div>
    );
  }

  const unit = contract.unit || 'T';
  const canParty = canAddPartyToContract(contract.status);
  const progress = paymentProgress(
    contractValue(contract.totalQty, contract.pricePerUnit),
    contract.paidAmount || 0
  );

  const tabs = [
    { id: 'overview', label: tx('نمای کلی', 'Overview') },
    { id: 'finance', label: tx('مالی', 'Finance') },
    { id: 'parties', label: tx('پارتی‌ها', 'Parties') },
    { id: 'wagons', label: tx('واگن‌ها', 'Wagons') },
    { id: 'arrivals', label: tx('وارده', 'Arrivals') },
    { id: 'payments', label: tx('پرداخت‌ها', 'Payments') },
    { id: 'expenses', label: tx('مصارف', 'Expenses') },
    { id: 'inventory', label: tx('موجودی', 'Inventory') },
    { id: 'sales', label: tx('فروش', 'Sales') },
    { id: 'pnl', label: tx('مفاد و ضرر', 'P&L') },
    { id: 'documents', label: tx('اسناد', 'Documents') },
    { id: 'activity', label: tx('فعالیت', 'Activity') },
  ];

  return (
    <>
      <DetailPageShell
        hero={{
          title: `${tx('قرارداد', 'Contract')} ${contract.number}`,
          subtitle: `${contract.supplierName} · ${contract.product}`,
          badges: [
            {
              label: contractStatusLabel(contract.status, locale),
              tone: contractStatusTone(contract.status),
            },
          ],
          meta: [
            { label: tx('واحد', 'Unit'), value: unit },
            { label: tx('پارتی‌ها', 'Parties'), value: String(metrics.partyCount) },
            { label: tx('واگن‌ها', 'Wagons'), value: String(metrics.wagonCount) },
          ],
          metrics: [
            {
              label: tx('ارزش قرارداد', 'Contract value'),
              value: formatCurrency(metrics.contractVal),
            },
            {
              label: tx('پرداخت‌شده', 'Paid'),
              value: formatCurrency(metrics.paidAmount),
              tone: 'success',
            },
            {
              label: tx('مانده پرداخت', 'Balance due'),
              value: formatCurrency(metrics.balance),
              tone: metrics.balance > 0 ? 'danger' : 'success',
            },
            {
              label: tx('موجودی قابل‌فروش', 'Available stock'),
              value: `${formatNumber(metrics.availableStock, 2)} ${unit}`,
              tone: 'success',
            },
          ],
          actions: (
          <>
            <SelectStatus
              value={normalizeContractStatus(contract.status)}
              onChange={(s) => updateContract(contract.id, { status: s })}
              locale={locale}
            />
            {canParty ? (
              <Link href={`/dashboard/parties?new=1&contractId=${contract.id}`}>
                <Button variant="outline">
                  <Plus className="h-4 w-4" />
                  {tx('پارتی جدید', 'New party')}
                </Button>
              </Link>
            ) : (
              <Button variant="outline" disabled>
                {tx('پارتی جدید مجاز نیست', 'New party blocked')}
              </Button>
            )}
            <Link href={`/dashboard/wagons?contractId=${contract.id}`}>
              <Button variant="outline">
                <TrainFront className="h-4 w-4" />
                {tx('واگن‌ها', 'Wagons')}
              </Button>
            </Link>
            <Link href="/dashboard/contracts">
              <Button variant="outline">
                <ArrowRight className="h-4 w-4" />
                {tx('لیست', 'List')}
              </Button>
            </Link>
          </>
          ),
        }}
        tabs={tabs}
        activeTab={tab}
        onTabChange={setTab}
      >

      <MetricStrip
        items={[
          {
            label: tx('قرارداد', 'Contract'),
            value: `${formatNumber(metrics.contractQty, 2)} ${unit}`,
          },
          {
            label: tx('تخصیص به پارتی', 'Allocated to parties'),
            value: `${formatNumber(metrics.allocatedToParties, 2)} ${unit}`,
          },
          {
            label: tx('رسیده', 'Arrived'),
            value: `${formatNumber(metrics.arrived, 2)} ${unit}`,
          },
          {
            label: tx('تخلیه‌شده', 'Unloaded'),
            value: `${formatNumber(metrics.unloaded, 2)} ${unit}`,
          },
          {
            label: tx('موجودی قابل‌فروش', 'Available stock'),
            value: `${formatNumber(metrics.availableStock, 2)} ${unit}`,
            tone: 'ok',
          },
          {
            label: tx('فروخته‌شده', 'Sold'),
            value: `${formatNumber(metrics.sold, 2)} ${unit}`,
          },
          {
            label: tx('باقی‌مانده قرارداد', 'Remaining contract'),
            value: `${formatNumber(metrics.remainingContract, 2)} ${unit}`,
            tone: 'gold',
          },
          {
            label: tx('مانده پرداخت', 'Balance due'),
            value: formatCurrency(metrics.balance),
            tone: metrics.balance > 0 ? 'danger' : 'ok',
          },
        ]}
      />

      {tab === 'finance' ? (
        <Card>
          <CardContent className="p-5">
            <ContractFinancePanel contract={contract} />
          </CardContent>
        </Card>
      ) : null}

      {tab === 'overview' ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardContent className="space-y-4 p-5">
              <h3 className="text-base font-extrabold">{tx('تصویر زنده قرارداد', 'Live contract picture')}</h3>
              <ProgressBars
                unit={unit}
                items={[
                  {
                    label: tx('تخصیص به پارتی', 'Allocated'),
                    value: metrics.allocatedToParties,
                    total: metrics.contractQty,
                    tone: 'bg-[var(--info)]',
                  },
                  {
                    label: tx('رسیده', 'Arrived'),
                    value: metrics.arrived,
                    total: metrics.contractQty,
                    tone: 'bg-[var(--accent)]',
                  },
                  {
                    label: tx('تخلیه', 'Unloaded'),
                    value: metrics.unloaded,
                    total: metrics.contractQty,
                    tone: 'bg-[var(--warning)]',
                  },
                  {
                    label: tx('فروش', 'Sold'),
                    value: metrics.sold,
                    total: metrics.contractQty,
                    tone: 'bg-[var(--success)]',
                  },
                ]}
              />
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  ['Contract', metrics.contractQty],
                  ['Allocated to Parties', metrics.allocatedToParties],
                  ['Arrived', metrics.arrived],
                  ['Unloaded', metrics.unloaded],
                  ['Available Stock', metrics.availableStock],
                  ['Sold', metrics.sold],
                  ['Remaining Contract', metrics.remainingContract],
                  ['Shortage', metrics.shortage],
                ].map(([k, v]) => (
                  <div
                    key={String(k)}
                    className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5"
                  >
                    <span className="text-xs font-semibold text-[var(--text-muted)]">{k}</span>
                    <span className="font-extrabold num text-[var(--text-primary)]">
                      {formatNumber(Number(v), 2)} {unit}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-sm text-[var(--text-muted)]">
                {tx(
                  'این اعداد از پارتی‌ها، واگن‌ها و لات‌های ذخیره به‌صورت زنده محاسبه می‌شوند — بدون Excel.',
                  'These figures are live from parties, wagons and stock lots — no Excel needed.'
                )}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-3 p-5">
              <StatusPill
                label={contractStatusLabel(contract.status, locale)}
                tone={contractStatusTone(contract.status)}
              />
              <p className="text-sm">
                <span className="text-[var(--text-muted)]">{tx('نرخ', 'Rate')}: </span>
                <strong className="num">{formatCurrency(contract.pricePerUnit)}</strong>
              </p>
              <p className="text-sm">
                <span className="text-[var(--text-muted)]">{tx('ارزش', 'Value')}: </span>
                <strong className="num">{formatCurrency(metrics.contractVal)}</strong>
              </p>
              <p className="text-sm">
                <span className="text-[var(--text-muted)]">{tx('پرداخت', 'Paid')}: </span>
                <strong className="num">
                  {formatCurrency(metrics.paidAmount)} ({progress.percent}%)
                </strong>
              </p>
              <p className="text-sm">
                <span className="text-[var(--text-muted)]">{tx('پارتی / واگن', 'Parties / wagons')}: </span>
                <strong className="num">
                  {metrics.partyCount} / {metrics.wagonCount}
                </strong>
              </p>
              <Button className="w-full" onClick={() => setPayOpen(true)}>
                <Wallet className="h-4 w-4" />
                {tx('ثبت پرداخت', 'Record payment')}
              </Button>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === 'parties' ? (
        <PartiesTab
          parties={contractParties}
          wagons={wagons}
          contractId={contractId}
          locale={locale}
          tx={tx}
        />
      ) : null}

      {tab === 'wagons' ? (
        <WagonsTab wagons={wagons} locale={locale} tx={tx} />
      ) : null}

      {tab === 'arrivals' ? (
        <div className="overflow-hidden rounded-2xl border bg-[var(--card-bg)]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('شماره', 'No.')}</TableHead>
                <TableHead>{tx('واگن', 'Wagons')}</TableHead>
                <TableHead>{tx('وزن', 'Weight')}</TableHead>
                <TableHead>{tx('وضعیت', 'Status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {arrivals.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-[var(--text-muted)]">
                    {tx('وارده‌ای نیست — از واگن‌های پارتی استفاده کنید', 'No arrivals — use party wagons')}
                  </TableCell>
                </TableRow>
              ) : (
                arrivals.map((a) => (
                  <TableRow key={Number(a.id)}>
                    <TableCell>{String(a.number)}</TableCell>
                    <TableCell className="num">{Number(a.wagons) || 0}</TableCell>
                    <TableCell className="num">{formatNumber(Number(a.seymirWeight) || 0, 2)}</TableCell>
                    <TableCell>{String(a.status)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <div className="border-t px-4 py-3 text-sm text-[var(--text-secondary)]">
            {tx(
              'خلاصه واگن‌های قرارداد: ',
              'Contract wagon summary: '
            )}
            {(() => {
              const s = summarizePartyWagons(wagons);
              return `${s.planned} planned · ${s.arrived} arrived · ${s.unloaded} unloaded · ${s.inTransit} in transit · ${s.atBorder} at border`;
            })()}
          </div>
        </div>
      ) : null}

      {tab === 'payments' ? (
        <div className="space-y-3">
          <Button onClick={() => setPayOpen(true)}>
            <Plus className="h-4 w-4" />
            {tx('پرداخت جدید', 'New payment')}
          </Button>
          <div className="overflow-hidden rounded-2xl border bg-[var(--card-bg)]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx('تاریخ', 'Date')}</TableHead>
                  <TableHead>{tx('مبلغ', 'Amount')}</TableHead>
                  <TableHead>%</TableHead>
                  <TableHead>{tx('روش', 'Method')}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="num">{p.dateIso}</TableCell>
                    <TableCell className="num">{formatCurrency(p.amount)}</TableCell>
                    <TableCell className="num">{p.percent ?? '—'}</TableCell>
                    <TableCell>{p.method || '—'}</TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => removeContractPayment(p.id)}
                      >
                        {tx('حذف', 'Delete')}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : null}

      {tab === 'expenses' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/dashboard/journal?type=CONTRACT_EXPENSE&contractId=${contractId}`}
            >
              <Button>
                <Plus className="h-4 w-4" />
                {tx('مصرف پارتی (روزنامچه)', 'Party expense (journal)')}
              </Button>
            </Link>
            <Link href="/dashboard/finance/expenses/goods">
              <Button variant="outline">{tx('مصرف کالا (قدیمی)', 'Goods expense (legacy)')}</Button>
            </Link>
          </div>
          <p className="text-xs leading-5 text-[var(--text-muted)]">
            {tx(
              'مصارف پارتی معمولاً روی هر محموله جدا ثبت می‌شود — از روزنامچه «مصرف پارتی» استفاده کنید.',
              'Party expenses are often recorded per shipment — use Journal → Party expense.'
            )}
          </p>
          <div className="overflow-hidden rounded-2xl border bg-[var(--card-bg)]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx('تاریخ', 'Date')}</TableHead>
                  <TableHead>{tx('نوع', 'Type')}</TableHead>
                  <TableHead>{tx('مبلغ', 'Amount')}</TableHead>
                  <TableHead>{tx('تخصیص', 'Allocate')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-[var(--text-muted)]">
                      {tx('مصرفی ثبت نشده', 'No expenses')}
                    </TableCell>
                  </TableRow>
                ) : (
                  expenses.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="num">{e.date}</TableCell>
                      <TableCell>{e.expenseType}</TableCell>
                      <TableCell className="num">
                        {formatCurrency((e.taken || 0) + (e.given || 0))}
                      </TableCell>
                      <TableCell>{e.allocateTo || 'contract'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            Landed cost:{' '}
            <strong className="num">{formatCurrency(metrics.landedCost)}</strong>
            {' · '}
            Cost/ton:{' '}
            <strong className="num">{formatCurrency(metrics.costPerTon)}</strong>
          </p>
        </div>
      ) : null}

      {tab === 'inventory' ? (
        <div className="overflow-hidden rounded-2xl border bg-[var(--card-bg)]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('گدام', 'Warehouse')}</TableHead>
                <TableHead>{tx('پارتی', 'Party')}</TableHead>
                <TableHead>{tx('واگن', 'Wagon')}</TableHead>
                <TableHead>{tx('موجود', 'Available')}</TableHead>
                <TableHead>{tx('فروش', 'Sold')}</TableHead>
                <TableHead>{tx('فی/Landed', 'Unit/Landed')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lots.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-[var(--text-muted)]">
                    {tx('لاتی نیست — از تخلیه واگن بسازید', 'No lots — create via wagon unload')}
                  </TableCell>
                </TableRow>
              ) : (
                lots.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{l.warehouseName}</TableCell>
                    <TableCell className="num">{l.partyNumber || '—'}</TableCell>
                    <TableCell className="num">{l.wagonNumber || '—'}</TableCell>
                    <TableCell className="num">{formatNumber(l.qty, 2)}</TableCell>
                    <TableCell className="num">{formatNumber(l.soldQty || 0, 2)}</TableCell>
                    <TableCell className="num">
                      {formatCurrency(l.unitPrice)} /{' '}
                      {formatCurrency(l.landedCostPerUnit ?? l.unitPrice)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {tab === 'sales' ? (
        <Card>
          <CardContent className="p-5 text-sm text-[var(--text-secondary)]">
            {tx('فروش تجمعی از لات‌ها:', 'Sold from lots:')}{' '}
            <strong className="num">{formatNumber(metrics.sold, 2)}</strong> {unit}
            <div className="mt-3">
              <Link href="/dashboard/sales" className="font-bold text-[var(--accent)] hover:underline">
                {tx('رفتن به فروش', 'Go to sales')}
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'pnl' ? (
        <Card>
          <CardContent className="grid gap-3 p-5 sm:grid-cols-2">
            {[
              [tx('بهای خرید', 'Purchase cost'), metrics.purchaseCost],
              [tx('مصارف تخصیص‌یافته', 'Allocated expenses'), metrics.allocatedExpenses],
              [tx('Landed cost', 'Landed cost'), metrics.landedCost],
              [tx('فی تمام‌شده / تن', 'Cost per ton'), metrics.costPerTon],
              [tx('کسری', 'Shortage qty'), metrics.shortage],
              [tx('ضایعات', 'Waste qty'), metrics.waste],
            ].map(([l, v]) => (
              <div key={String(l)} className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-3">
                <p className="text-xs text-[var(--text-muted)]">{l}</p>
                <p className="mt-1 text-lg font-extrabold num">
                  {typeof v === 'number' && String(l).includes('qty')
                    ? formatNumber(v, 2)
                    : formatCurrency(Number(v))}
                </p>
              </div>
            ))}
            <Link href="/dashboard/profit-loss" className="sm:col-span-2 text-sm font-bold text-[var(--accent)]">
              {tx('صفحه مفاد و ضرر ←', 'Full P&L page →')}
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'documents' ? (
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <FileText className="h-8 w-8 text-[var(--text-muted)]" />
            <p className="text-sm text-[var(--text-secondary)]">
              {tx(
                'اسناد قرارداد، CMR و وزن‌نامه‌ها را به واگن‌ها و پارتی‌ها وصل کنید.',
                'Attach contract docs, CMR and weight tickets on wagons and parties.'
              )}
            </p>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'activity' ? (
        <ul className="space-y-2 rounded-2xl border bg-[var(--card-bg)] p-4">
          {activity
            .filter(
              (a) =>
                a.entityName?.includes(contract.number) ||
                a.detailsFa?.includes(contract.number)
            )
            .slice(0, 20)
            .map((a) => (
              <li key={a.id} className="border-b border-[var(--border-subtle)] py-2 text-sm last:border-0">
                <p className="font-bold">{locale === 'en' ? a.moduleEn : a.moduleFa}</p>
                <p className="text-[var(--text-secondary)]">{a.entityName}</p>
              </li>
            ))}
          <RelatedJournal filter={{ contractId: contract.id }} />
        </ul>
      ) : null}
      </DetailPageShell>

      <CompactFormDialog
        companyPicker={false}
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={tx('ثبت پرداخت قرارداد', 'Record contract payment')}
        fields={[
          { key: 'dateIso', label: tx('تاریخ', 'Date'), type: 'date', required: true },
          { key: 'amount', label: tx('مبلغ', 'Amount'), type: 'number' },
          { key: 'percent', label: tx('درصد', 'Percent'), type: 'number' },
          { key: 'method', label: tx('روش', 'Method') },
          { key: 'notes', label: tx('یادداشت', 'Notes') },
        ]}
        initial={{ dateIso: todayIso() }}
        onSubmit={(values) => {
          const p = addContractPayment({
            contractId: contract.id,
            dateIso: values.dateIso,
            amount: Number(values.amount) || undefined,
            percent: Number(values.percent) || undefined,
            method: values.method,
            notes: values.notes,
          });
          if (p) {
            notifyAdminChange({
              action: 'create',
              module: 'contracts',
              moduleFa: 'پرداخت قرارداد',
              moduleEn: 'Contract payment',
              entityLabelFa: 'قرارداد',
              entityLabelEn: 'Contract',
              entityName: contract.number,
            });
          }
          setPayOpen(false);
        }}
      />
    </>
  );
}

function SelectStatus({
  value,
  onChange,
  locale,
}: {
  value: string;
  onChange: (s: string) => void;
  locale: 'fa' | 'en';
}) {
  return (
    <select
      className="h-10 rounded-md border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-sm"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {CONTRACT_STATUSES.map((s) => (
        <option key={s} value={s}>
          {contractStatusLabel(s, locale)}
        </option>
      ))}
    </select>
  );
}

function PartiesTab({
  parties,
  wagons,
  contractId,
  locale,
  tx,
}: {
  parties: OpsRow[];
  wagons: ReturnType<typeof useOpsStore.getState>['wagons'];
  contractId: number;
  locale: 'fa' | 'en';
  tx: (fa: string, en: string) => string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-[var(--card-bg)]">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tx('پارتی', 'Party')}</TableHead>
            <TableHead>{tx('مقدار', 'Qty')}</TableHead>
            <TableHead>{tx('واگن', 'Wagons')}</TableHead>
            <TableHead>{tx('وضعیت', 'Status')}</TableHead>
            <TableHead>{tx('مصرف', 'Expense')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {parties.map((p) => {
            const id = Number(p.id);
            const pw = wagons.filter((w) => w.partyId === id);
            const sum = summarizePartyWagons(pw);
            return (
              <TableRow key={id}>
                <TableCell>
                  <Link href={`/dashboard/parties/${id}`} className="font-bold text-[var(--accent)]">
                    {String(p.number)}
                  </Link>
                </TableCell>
                <TableCell className="num">
                  {formatNumber(Number(p.plannedQty) || Number(p.qty) || 0, 2)}
                </TableCell>
                <TableCell className="text-xs">
                  {sum.planned}P / {sum.arrived}A / {sum.unloaded}U / {sum.inTransit}T
                </TableCell>
                <TableCell>
                  <StatusPill
                    label={partyStatusLabel(String(p.status), locale)}
                    tone={contractStatusTone(String(p.status))}
                  />
                </TableCell>
                <TableCell>
                  <Link
                    href={`/dashboard/journal?type=CONTRACT_EXPENSE&contractId=${contractId}&partyId=${id}`}
                    className="text-xs font-bold text-[var(--accent)] hover:underline"
                  >
                    {tx('+ مصرف پارتی', '+ Party expense')}
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function WagonsTab({
  wagons,
  locale,
  tx,
}: {
  wagons: ReturnType<typeof useOpsStore.getState>['wagons'];
  locale: 'fa' | 'en';
  tx: (fa: string, en: string) => string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-[var(--card-bg)]">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tx('واگن', 'Wagon')}</TableHead>
            <TableHead>{tx('پارتی', 'Party')}</TableHead>
            <TableHead>{tx('وزن مبدأ', 'Origin')}</TableHead>
            <TableHead>{tx('تخلیه', 'Unloaded')}</TableHead>
            <TableHead>{tx('وضعیت', 'Status')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {wagons.map((w) => (
            <TableRow key={w.id}>
              <TableCell>
                <Link href={`/dashboard/wagons/${w.id}`} className="font-bold text-[var(--accent)] num">
                  {w.wagonNumber}
                </Link>
              </TableCell>
              <TableCell className="num">{w.partyNumber}</TableCell>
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
    </div>
  );
}

