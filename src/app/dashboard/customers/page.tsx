'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/shared/page-header';
import { ModuleSettingsButton } from '@/components/settings/module-settings-button';
import { ColumnConfigurator } from '@/components/settings/column-configurator';
import { ExportButtons } from '@/components/shared/export-buttons';
import { ExtraRow, MobileRecordCard, ResponsiveData } from '@/components/shared/mobile-record-card';
import { TableEmpty } from '@/components/shared/table-empty';
import { useCompanyStore } from '@/lib/company-store';
import { useOpsStore } from '@/lib/ops-store';
import { useBusinessRulesStore } from '@/lib/business-rules';
import { buildCustomerList, type CreditStatus } from '@/lib/customer-360';
import { useI18n } from '@/lib/i18n/store';
import { balanceClass, cn, formatCurrency, formatNumber } from '@/lib/utils';
import {
  createCustomer,
  fetchCustomers,
} from '@/lib/api/master-data-client';
import { emptyGoods, type CustomerRecord } from '@/lib/demo-data';
import { SERVER_UNAVAILABLE_MSG, canFallbackToLocalStore } from '@/lib/runtime-flags';
import { PageShell, SectionCard, TableToolbar } from '@/components/design-system';
import { CompanyCreatePicker, resolveCreateTargets, type CreateCompanyTarget } from '@/components/shared/company-create-picker';
import { Dialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

function statusBadge(s: CreditStatus, tx: (fa: string, en: string) => string) {
  const map: Record<CreditStatus, { label: string; className: string }> = {
    good: { label: tx('عادی', 'Good'), className: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
    attention: {
      label: tx('توجه', 'Attention'),
      className: 'border-amber-200 bg-amber-50 text-amber-900',
    },
    overdue: {
      label: tx('سررسید گذشته', 'Overdue'),
      className: 'border-orange-200 bg-orange-50 text-orange-900',
    },
    blocked: {
      label: tx('مسدود', 'Blocked'),
      className: 'border-rose-200 bg-rose-50 text-rose-900',
    },
  };
  const m = map[s];
  return (
    <span className={cn('rounded-lg border px-2 py-0.5 text-[11px] font-semibold', m.className)}>
      {m.label}
    </span>
  );
}

export default function CustomersPage() {
  const { t, tx } = useI18n();
  const { company } = useCompanyStore();
  const recognition = useBusinessRulesStore((s) => s.receivableRecognition);
  const searchParams = useSearchParams();
  const storedCustomers = useOpsStore((s) => s.customers);
  const cacheCustomersFromApi = useOpsStore((s) => s.cacheCustomersFromApi);
  const setCustomers = useOpsStore((s) => s.setCustomers);
  const saleOrders = useOpsStore((s) => s.saleOrders);
  const saleDeliveries = useOpsStore((s) => s.saleDeliveries);
  const salesInvoices = useOpsStore((s) => s.salesInvoices);
  const customerGoodsLots = useOpsStore((s) => s.customerGoodsLots);
  const goodsResales = useOpsStore((s) => s.goodsResales);
  const businessTransactions = useOpsStore((s) => s.businessTransactions);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CreditStatus>('all');
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');
  const [createTarget, setCreateTarget] = useState<CreateCompanyTarget>(company);
  const [busy, setBusy] = useState(false);
  const [listError, setListError] = useState('');
  const [draft, setDraft] = useState({
    name: '',
    code: '',
    phone: '',
    address: '',
    creditLimit: '0',
  });

  const reloadCustomers = useCallback(async (search?: string) => {
    const res = await fetchCustomers({
      companyKey: company,
      pageSize: 100,
      search: search || undefined,
    });
    if (res.ok) {
      cacheCustomersFromApi(res.data.items);
      setListError('');
    } else if (res.offline) {
      setListError(SERVER_UNAVAILABLE_MSG);
    }
  }, [company, cacheCustomersFromApi]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void reloadCustomers(query.trim() || undefined);
    }, 300);
    return () => window.clearTimeout(t);
  }, [query, reloadCustomers]);

  const rows = useMemo(() => {
    const all = buildCustomerList({
      customers: storedCustomers,
      saleOrders,
      saleDeliveries,
      salesInvoices,
      customerGoodsLots,
      goodsResales,
      businessTransactions,
      company,
      recognition,
    });
    const q = query.trim().toLowerCase();
    return all.filter((c) => {
      if (statusFilter !== 'all' && c.creditStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.address || '').toLowerCase().includes(q)
      );
    });
  }, [
    storedCustomers,
    saleOrders,
    saleDeliveries,
    salesInvoices,
    customerGoodsLots,
    goodsResales,
    businessTransactions,
    company,
    recognition,
    query,
    statusFilter,
  ]);

  const kpi = {
    total: rows.length,
    withRecv: rows.filter((r) => r.receivable > 0.01).length,
    overdue: rows.filter((r) => r.creditStatus === 'overdue' || r.creditStatus === 'blocked').length,
    withGoods: rows.filter((r) => r.goodsRemainingQty > 0.0001).length,
  };

  const saveCustomer = async () => {
    if (!draft.name.trim()) return;
    setBusy(true);
    const targets = resolveCreateTargets(createTarget);
    let lastError = '';
    let usedLocal = false;
    for (const companyKey of targets) {
      const res = await createCustomer({
        companyKey,
        name: draft.name.trim(),
        code: draft.code.trim() || undefined,
        phone: draft.phone.trim(),
        address: draft.address.trim(),
        creditLimit: Number(draft.creditLimit) || 0,
      });
      if (res.ok) continue;
      if (canFallbackToLocalStore()) {
        const nextId =
          (Array.isArray(storedCustomers) ? storedCustomers : []).reduce(
            (m, c) => Math.max(m, Number(c.id) || 0),
            0
          ) + 1;
        const row: CustomerRecord = {
          id: nextId,
          code: draft.code.trim() || `C-${nextId}`,
          name: draft.name.trim(),
          phone: draft.phone.trim(),
          address: draft.address.trim(),
          creditLimit: Number(draft.creditLimit) || 0,
          status: 'active',
          lastTxn: '—',
          companies: {
            arya: { cashBalance: 0, goods: emptyGoods() },
            turkmen: { cashBalance: 0, goods: emptyGoods() },
          },
        };
        // Stamp active company books via cashBalance key presence only; company filter uses list scope.
        void companyKey;
        setCustomers([row, ...(Array.isArray(storedCustomers) ? storedCustomers : [])]);
        usedLocal = true;
        lastError = '';
        continue;
      }
      lastError = res.error || SERVER_UNAVAILABLE_MSG;
      break;
    }
    setBusy(false);
    if (lastError) {
      window.alert(lastError);
      return;
    }
    setCreateOpen(false);
    setDraft({ name: '', code: '', phone: '', address: '', creditLimit: '0' });
    setCreateTarget(company);
    if (!usedLocal) void reloadCustomers();
  };

  return (
    <PageShell>
      <PageHeader
        title={t('pageCustomers')}
        description={tx(
          'فهرست اصلی مشتریان — وضعیت کلی نقدی و جنسی',
          'Master customer list — cash & goods position at a glance'
        )}
        actions={
          <>
            <Button className="rounded-xl" onClick={() => setCreateOpen(true)}>
              <Plus className="ms-1 h-4 w-4" />
              {tx('مشتری جدید', 'Add customer')}
            </Button>
            <ModuleSettingsButton module="customers" />
            <ColumnConfigurator
              module="customers"
              defaults={[
                { key: 'name', label: tx('نام', 'Name'), visible: true },
                { key: 'code', label: tx('کد', 'Code'), visible: true },
                { key: 'phone', label: tx('تماس', 'Phone'), visible: true },
                { key: 'receivable', label: tx('طلب نقدی', 'Receivable'), visible: true },
                { key: 'goodsVal', label: tx('ارزش جنس', 'Goods value'), visible: true },
                { key: 'status', label: tx('وضعیت', 'Status'), visible: true },
              ]}
            />
            <ExportButtons
              filename="customers"
              title={tx('لیست مشتریان', 'Customers')}
              columns={[
                { key: 'name', label: tx('نام', 'Name') },
                { key: 'code', label: tx('کد', 'Code') },
                { key: 'phone', label: tx('تماس', 'Phone') },
                { key: 'receivable', label: tx('طلب نقدی', 'Receivable') },
                { key: 'goodsVal', label: tx('ارزش جنس', 'Goods value') },
                { key: 'status', label: tx('وضعیت', 'Status') },
              ]}
              rows={rows.map((c) => ({
                name: c.name,
                code: c.code,
                phone: c.phone,
                receivable: c.receivable,
                goodsVal: c.goodsRemainingValue,
                status: c.creditStatus,
              }))}
            />
          </>
        }
      />

      <div className="grid gap-2 sm:grid-cols-4">
        {[
          { label: tx('کل مشتریان', 'Customers'), value: kpi.total },
          { label: tx('با طلب نقدی', 'With receivable'), value: kpi.withRecv },
          { label: tx('سررسید / ریسک', 'Overdue / risk'), value: kpi.overdue },
          { label: tx('با جنس نزد شرکت', 'With goods'), value: kpi.withGoods },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5"
          >
            <p className="text-[11px] text-[var(--text-muted)]">{k.label}</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      <TableToolbar
        title={tx('فهرست مشتریان', 'Customer list')}
        count={rows.length}
        search={<div className="relative min-w-[200px] flex-1 sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input
            className="rounded-xl ps-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tx('نام، کد، تلفن…', 'Name, code, phone…')}
          />
        </div>}
        filters={<select
          className="h-10 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-xs"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
        >
          <option value="all">{tx('همه وضعیت‌ها', 'All statuses')}</option>
          <option value="good">{tx('عادی', 'Good')}</option>
          <option value="attention">{tx('توجه', 'Attention')}</option>
          <option value="overdue">{tx('سررسید گذشته', 'Overdue')}</option>
          <option value="blocked">{tx('مسدود', 'Blocked')}</option>
        </select>}
      />

      <SectionCard padding="none" className="overflow-hidden">
        <ResponsiveData
          table={
            <div className="table-scroll">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tx('نام', 'Name')}</TableHead>
                    <TableHead>{tx('کد', 'Code')}</TableHead>
                    <TableHead>{tx('تلفن', 'Phone')}</TableHead>
                    <TableHead className="text-end">{tx('مانده نقدی / طلب', 'Cash / receivable')}</TableHead>
                    <TableHead className="text-end">{tx('ارزش جنس باقی', 'Goods value')}</TableHead>
                    <TableHead>{tx('آخرین پرداخت', 'Last payment')}</TableHead>
                    <TableHead>{tx('وضعیت', 'Status')}</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableEmpty
                      colSpan={8}
                      message={tx('مشتری‌ای یافت نشد', 'No customers found')}
                    />
                  ) : (
                    rows.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-semibold">
                          <Link
                            href={`/dashboard/customers/${c.id}`}
                            className="text-[var(--accent)] hover:underline"
                          >
                            {c.name}
                          </Link>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{c.code}</TableCell>
                        <TableCell className="text-sm">{c.phone || '—'}</TableCell>
                        <TableCell
                          className={cn('text-end tabular-nums font-semibold', balanceClass(-c.receivable || c.cashPosition))}
                        >
                          {c.receivable > 0.01
                            ? formatCurrency(c.receivable)
                            : formatCurrency(Math.abs(c.cashPosition))}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {formatCurrency(c.goodsRemainingValue)}
                          <span className="ms-1 text-[10px] text-[var(--text-muted)]">
                            ({formatNumber(c.goodsRemainingQty, 1)})
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-[var(--text-muted)]">
                          {c.lastPayment || '—'}
                        </TableCell>
                        <TableCell>{statusBadge(c.creditStatus, tx)}</TableCell>
                        <TableCell>
                          <Link href={`/dashboard/customers/${c.id}`}>
                            <Button size="sm" variant="outline" className="rounded-lg">
                              {tx('پروفایل', 'Profile')}
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          }
          cards={
            <div className="space-y-2 p-3">
              {rows.length === 0 ? (
                <p className="py-8 text-center text-sm text-[var(--text-muted)]">
                  {tx('مشتری‌ای یافت نشد', 'No customers found')}
                </p>
              ) : (
                rows.map((c) => (
                  <MobileRecordCard
                    key={c.id}
                    title={
                      <Link href={`/dashboard/customers/${c.id}`} className="hover:underline">
                        {c.name}
                      </Link>
                    }
                    subtitle={c.code}
                    metrics={[
                      { label: tx('طلب', 'Receivable'), value: formatCurrency(c.receivable) },
                      { label: tx('جنس', 'Goods'), value: formatCurrency(c.goodsRemainingValue) },
                    ]}
                    extra={<div>{statusBadge(c.creditStatus, tx)}</div>}
                    footer={
                      <Link href={`/dashboard/customers/${c.id}`}>
                        <Button size="sm" variant="outline" className="rounded-lg">
                          {tx('پروفایل', 'Profile')}
                        </Button>
                      </Link>
                    }
                  />
                ))
              )}
            </div>
          }
        />
      </SectionCard>

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={tx('مشتری جدید', 'New customer')}
      >
        <div className="space-y-3">
          <CompanyCreatePicker value={createTarget} onChange={setCreateTarget} />
          <div>
            <Label>{tx('نام', 'Name')}</Label>
            <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div>
            <Label>{tx('کد', 'Code')}</Label>
            <Input value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
          </div>
          <div>
            <Label>{tx('تلفن', 'Phone')}</Label>
            <Input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
          </div>
          <div>
            <Label>{tx('آدرس', 'Address')}</Label>
            <Input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
          </div>
          <div>
            <Label>{tx('سقف اعتبار', 'Credit limit')}</Label>
            <Input
              inputMode="decimal"
              value={draft.creditLimit}
              onChange={(e) => setDraft({ ...draft, creditLimit: e.target.value })}
            />
          </div>
          <Button className="w-full rounded-xl" disabled={busy} onClick={saveCustomer}>
            {tx('ثبت', 'Save')}
          </Button>
        </div>
      </Dialog>
    </PageShell>
  );
}
