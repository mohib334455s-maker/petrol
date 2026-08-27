'use client';

import { useMemo, type ComponentType } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ClipboardList,
  FileText,
  Package,
  Train,
  Truck,
  Wallet,
} from 'lucide-react';
import { MarketOverviewPanel } from '@/components/dashboard/market-overview';
import { PageShell, QuickAccessGrid, SectionCard } from '@/components/design-system';
import { resolveQuickAccess } from '@/lib/quick-access/catalog';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { summarizeExchangeBalances, type ContractRecord, type CustomerRecord, type ExchangeHouse } from '@/lib/demo-data';
import { useOpsStore, type OpsRow } from '@/lib/ops-store';
import { buildSmartAlerts } from '@/lib/smart-alerts';
import { useI18n, useUiStore } from '@/lib/i18n/store';
import { cn, formatCurrency, formatNumber } from '@/lib/utils';
import type { PurchaseInvoice } from '@/lib/purchase-flow';
import type { StockLot, WarehouseEntity } from '@/lib/stock-lots';
import type { WagonEntity } from '@/lib/wagons';

const EMPTY: OpsRow[] = [];

type BankRow = {
  id: number;
  name: string;
  bankName: string;
  balance: number;
  company: string;
};

function StatusCard({
  icon: Icon,
  title,
  value,
  helper,
  tone,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  value: string;
  helper: string;
  tone: 'blue' | 'teal' | 'amber';
}) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    teal: 'bg-teal-50 text-teal-700',
    amber: 'bg-amber-50 text-amber-700',
  };
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
      <div className="flex items-center gap-3">
        <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg', tones[tone])}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--text-muted)]">{title}</p>
          <p className="mt-0.5 text-xl font-bold num text-[var(--text-primary)]">{value}</p>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-[var(--text-muted)]">{helper}</p>
    </div>
  );
}

export default function DashboardPage() {
  const { company } = useCompanyStore();
  const { tx, locale } = useI18n();
  const showAlerts = useUiStore((s) => s.dashShowAlerts);
  const quickAccessOrder = useUiStore((s) => s.quickAccessOrder);
  const quickItems = useMemo(() => resolveQuickAccess(quickAccessOrder), [quickAccessOrder]);

  const houses = useOpsStore((s) => (s.lists.exchangeHouses ?? EMPTY) as unknown as ExchangeHouse[]);
  const banks = useOpsStore((s) => (s.lists.banks ?? EMPTY) as unknown as BankRow[]);
  const wagons = useOpsStore((s) => s.wagons);
  const stockLots = useOpsStore((s) => s.stockLots);
  const warehouses = useOpsStore((s) => s.warehouseEntities);
  const customers = useOpsStore((s) => s.customers);
  const contracts = useOpsStore((s) => s.lists.contracts ?? EMPTY);
  const invoices = useOpsStore(
    (s) => (s.lists.purchaseInvoices ?? EMPTY) as unknown as PurchaseInvoice[]
  );
  const saleOrders = useOpsStore((s) => s.saleOrders);
  const saleDeliveries = useOpsStore((s) => s.saleDeliveries);
  const businessTransactions = useOpsStore((s) => s.businessTransactions);
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const scopedBanks = useMemo(
    () => banks.filter((item) => matchesCompany(item.company, company)),
    [banks, company]
  );
  const scopedHouses = useMemo(
    () => houses.filter((item) => matchesCompany(item.company, company)),
    [houses, company]
  );
  const scopedWagons = useMemo(
    () => wagons.filter((item) => matchesCompany(item.company, company)),
    [wagons, company]
  );
  const scopedLots = useMemo(
    () => stockLots.filter((item) => matchesCompany(item.company, company) && item.status === 'active'),
    [stockLots, company]
  );
  const scopedContracts = useMemo(
    () => (contracts as unknown as ContractRecord[]).filter((item) => matchesCompany(item.company, company)),
    [contracts, company]
  );
  const scopedInvoices = useMemo(
    () => invoices.filter((item) => matchesCompany(String((item as { company?: string }).company || company), company)),
    [invoices, company]
  );
  const scopedSales = useMemo(
    () => saleOrders.filter((item) => matchesCompany(item.company, company) && item.status !== 'cancelled'),
    [saleOrders, company]
  );
  const scopedDeliveries = useMemo(
    () => saleDeliveries.filter((item) => matchesCompany(item.company, company)),
    [saleDeliveries, company]
  );
  const scopedCustomers = useMemo(() => customers as CustomerRecord[], [customers]);

  const alerts = useMemo(
    () =>
      showAlerts
        ? buildSmartAlerts({
            contracts: scopedContracts,
            wagons: scopedWagons as WagonEntity[],
            invoices: scopedInvoices,
            customers: scopedCustomers,
            lots: scopedLots as StockLot[],
            warehouses: warehouses as WarehouseEntity[],
            today,
          }).slice(0, 4)
        : [],
    [showAlerts, scopedContracts, scopedWagons, scopedInvoices, scopedCustomers, scopedLots, warehouses, today]
  );

  const exchangeSummary = summarizeExchangeBalances(scopedHouses);
  const cashAvailable =
    exchangeSummary.claimsOnExchangers +
    scopedBanks.reduce((sum, bank) => sum + (Number(bank.balance) || 0), 0);
  const stockValue = scopedLots.reduce(
    (sum, lot) => sum + (Number(lot.qty) || 0) * (Number(lot.landedCostPerUnit ?? lot.unitPrice) || 0),
    0
  );
  const lowRows = scopedLots
    .filter((lot) => Number(lot.qty) > 0 && Number(lot.qty) < 10)
    .slice(0, 3);
  const zeroRows = scopedLots.filter((lot) => Number(lot.qty) <= 0).slice(0, 3);
  const warningRows = [...zeroRows, ...lowRows].slice(0, 5);
  const wagonsTransit = scopedWagons.filter((wagon) =>
    ['in_transit', 'loaded', 'departed', 'border', 'transit'].includes(String(wagon.status || '').toLowerCase())
  ).length;
  const wagonsUnload = scopedWagons.filter((wagon) =>
    ['arrived', 'at_port', 'ready_unload', 'unloading'].includes(String(wagon.status || '').toLowerCase())
  ).length;
  const openSales = scopedSales.filter((order) => order.status !== 'delivered').length;
  const deliveredToday = scopedDeliveries.filter((delivery) => String(delivery.date || '').startsWith(today)).length;
  const todayTxns = businessTransactions.filter(
    (transaction) => transaction.transactionDate === today && matchesCompany(transaction.company, company)
  );
  const todayTxnAmount = todayTxns.reduce((sum, transaction) => sum + (Number(transaction.amount) || 0), 0);

  return (
    <PageShell className="space-y-4">
      <MarketOverviewPanel />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatusCard
          icon={Wallet}
          title={tx('نقدینگی در دسترس', 'Available cash')}
          value={cashAvailable ? formatCurrency(cashAvailable) : '—'}
          helper={tx('بانک و مطالبات صرافی', 'Banks and exchange claims')}
          tone="blue"
        />
        <StatusCard
          icon={Package}
          title={tx('ارزش موجودی', 'Inventory value')}
          value={stockValue ? formatCurrency(stockValue) : '—'}
          helper={`${scopedLots.length} ${tx('Lot فعال', 'active lots')}`}
          tone="teal"
        />
        <StatusCard
          icon={Train}
          title={tx('واگن در مسیر', 'Wagons in transit')}
          value={String(wagonsTransit)}
          helper={`${wagonsUnload} ${tx('نیاز به تخلیه', 'awaiting unload')}`}
          tone="amber"
        />
        <StatusCard
          icon={Banknote}
          title={tx('تراکنش امروز', "Today's transactions")}
          value={String(todayTxns.length)}
          helper={todayTxnAmount ? formatCurrency(todayTxnAmount) : tx('تراکنشی ثبت نشده', 'No transactions recorded')}
          tone="blue"
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <SectionCard title={tx('دسترسی سریع عملیات', 'Quick operations')}>
          <QuickAccessGrid items={quickItems} columns={8} />
        </SectionCard>
        <SectionCard title={tx('هشدار موجودی', 'Inventory warning')}>
          {warningRows.length ? (
            <ul className="divide-y divide-[var(--border)]">
              {warningRows.map((lot) => {
                const empty = Number(lot.qty) <= 0;
                return (
                  <li key={lot.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {lot.productName || lot.productCode || '—'}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">{lot.productCode || '—'}</p>
                    </div>
                    <span className={cn('text-xs font-semibold num', empty ? 'text-rose-600' : 'text-amber-700')}>
                      {formatNumber(Number(lot.qty) || 0, 2)} {lot.unit || tx('تن', 'ton')}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex items-center gap-3 py-5 text-sm text-emerald-700">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              {tx('موجودی همه اقلام عادی است', 'All inventory levels are normal')}
            </div>
          )}
        </SectionCard>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <SectionCard title={tx('وضعیت امروز', "Today's status")}>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatusCard
              icon={Truck}
              title={tx('تحویل امروز', 'Delivered today')}
              value={String(deliveredToday)}
              helper={tx('از فروش و تحویل', 'From sales deliveries')}
              tone="teal"
            />
            <StatusCard
              icon={ClipboardList}
              title={tx('فروش باز', 'Open sales')}
              value={String(openSales)}
              helper={tx('سفارش در جریان', 'Orders in progress')}
              tone="blue"
            />
            <StatusCard
              icon={FileText}
              title={tx('قراردادها', 'Contracts')}
              value={String(scopedContracts.length)}
              helper={tx('در دفتر جاری', 'In the current book')}
              tone="amber"
            />
          </div>
        </SectionCard>

        <SectionCard
          title={tx('اعلان‌ها و هشدارها', 'Notifications & alerts')}
          action={
            <Link href="/dashboard/notifications" className="text-xs font-semibold text-[var(--accent)]">
              {tx('مشاهده همه', 'View all')}
            </Link>
          }
        >
          {alerts.length ? (
            <ul className="divide-y divide-[var(--border)]">
              {alerts.map((alert) => (
                <li key={alert.id} className="py-2.5 first:pt-0 last:pb-0">
                  <Link href={alert.href || '/dashboard/notifications'} className="flex items-start gap-2.5">
                    <AlertTriangle
                      className={cn(
                        'mt-0.5 h-4 w-4 shrink-0',
                        alert.severity === 'critical' ? 'text-rose-500' : 'text-amber-500'
                      )}
                    />
                    <span className="text-xs leading-5 text-[var(--text-secondary)]">
                      {locale === 'en' ? alert.en : alert.fa}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 py-5 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              {tx('هشدار فعالی نیست', 'No active alerts')}
            </p>
          )}
        </SectionCard>
      </section>
    </PageShell>
  );
}
