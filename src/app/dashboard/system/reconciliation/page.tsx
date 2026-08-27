'use client';

import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useOpsStore, type OpsRow } from '@/lib/ops-store';
import { runIntegrityChecks } from '@/lib/transactions/balances';
import { BiLabel } from '@/components/shared/bi-label';
import { useCompanyStore } from '@/lib/company-store';
import { useI18n } from '@/lib/i18n/store';

const EMPTY_JOURNAL: OpsRow[] = [];

type ServerCheck = {
  id: string;
  category: string;
  label: string;
  status: 'pass' | 'fail' | 'warn';
  detail: string;
};

export default function ReconciliationPage() {
  const { tx } = useI18n();
  const { company } = useCompanyStore();
  const customers = useOpsStore((s) => s.customers);
  const customerLedgers = useOpsStore((s) => s.customerLedgers);
  const suppliers = useOpsStore((s) => s.suppliers);
  const supplierLedgers = useOpsStore((s) => s.supplierLedgers);
  const businessTransactions = useOpsStore((s) => s.businessTransactions);
  const journal = useOpsStore((s) => s.lists.journal ?? EMPTY_JOURNAL);
  const saleOrders = useOpsStore((s) => s.saleOrders);
  const saleDeliveries = useOpsStore((s) => s.saleDeliveries);
  const stockLots = useOpsStore((s) => s.stockLots);
  const expenseEntries = useOpsStore((s) => s.expenseEntries);
  const rebuild = useOpsStore((s) => s.rebuildBalancesFromLedgers);
  const [serverChecks, setServerChecks] = useState<ServerCheck[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch(`/api/admin/reconciliation?companyKey=${company}`, {
          credentials: 'include',
        });
        if (!res.ok) return;
        const json = await res.json();
        setServerChecks(json.checks || []);
      } catch {
        /* offline */
      }
    })();
  }, [company]);

  const issues = useMemo(
    () =>
      runIntegrityChecks({
        customers,
        customerLedgers,
        suppliers,
        supplierLedgers,
        businessTransactions,
        journal,
        saleOrders,
        saleDeliveries,
        stockLots,
        expenseEntries,
      }),
    [
      customers,
      customerLedgers,
      suppliers,
      supplierLedgers,
      businessTransactions,
      journal,
      saleOrders,
      saleDeliveries,
      stockLots,
      expenseEntries,
    ]
  );

  const errors = issues.filter((i) => i.severity === 'error');
  const warns = issues.filter((i) => i.severity === 'warn');

  return (
    <div className="space-y-4">
      <PageHeader
        title={tx('یکپارچگی سیستم / تطبیق', 'System integrity / reconciliation')}
        description={tx(
          'دفتر کل منبع حقیقت است — مانده‌های اشخاص تصویر محاسبه‌شده‌اند',
          'Ledger is the source of truth — entity balances are projections'
        )}
        actions={
          <Button type="button" variant="outline" onClick={() => rebuild()}>
            {tx('بازسازی مانده‌ها از دفاتر', 'Rebuild balances from ledgers')}
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="p-4">
            <p className="text-xs text-[var(--text-muted)]">{tx('موارد', 'Issues')}</p>
            <p className="text-2xl font-semibold">{issues.length}</p>
          </CardContent>
        </Card>
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="p-4">
            <p className="text-xs text-[var(--text-muted)]">{tx('خطاها', 'Errors')}</p>
            <p className="text-2xl font-semibold text-red-700">{errors.length}</p>
          </CardContent>
        </Card>
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="p-4">
            <p className="text-xs text-[var(--text-muted)]">{tx('هشدارها', 'Warnings')}</p>
            <p className="text-2xl font-semibold text-amber-700">{warns.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="space-y-3 p-4">
          <BiLabel fa="PostgreSQL Reconciliation" en="PostgreSQL reconciliation" />
          {serverChecks.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">
              {tx('بررسی‌های سرور در دسترس نیست (PostgreSQL لازم است).', 'Server checks unavailable (PostgreSQL required).')}
            </p>
          ) : (
            <ul className="space-y-2">
              {serverChecks.map((c) => (
                <li
                  key={c.id}
                  className={
                    c.status === 'fail'
                      ? 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm'
                      : c.status === 'warn'
                        ? 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm'
                        : 'rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm'
                  }
                >
                  <strong>{c.label}</strong> — {c.detail}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="space-y-3 p-4">
          <BiLabel fa="اختلاف‌ها و Health Check" en="Mismatches & health checks" />
          {issues.length === 0 ? (
            <p className="text-sm text-[var(--success)]">{tx('همه بررسی‌ها موفق بود.', 'All checks passed.')}</p>
          ) : (
            <ul className="space-y-2">
              {issues.map((i, idx) => (
                <li
                  key={`${i.code}-${idx}`}
                  className={
                    i.severity === 'error'
                      ? 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm'
                      : 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm'
                  }
                >
                  <span className="font-mono text-xs">{i.code}</span>
                  <p>{i.message}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
