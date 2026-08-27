'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useOpsStore } from '@/lib/ops-store';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { buildSmartAlerts } from '@/lib/smart-alerts';
import { useI18n } from '@/lib/i18n/store';

export function SmartAlertsPanel() {
  const { locale, tx } = useI18n();
  const { company } = useCompanyStore();
  const contracts = useOpsStore((s) => s.contracts);
  const wagons = useOpsStore((s) => s.wagons);
  const invoices = useOpsStore((s) => s.purchaseInvoices);
  const customers = useOpsStore((s) => s.customers);
  const lots = useOpsStore((s) => s.stockLots);
  const warehouses = useOpsStore((s) => s.warehouseEntities);

  const alerts = useMemo(
    () =>
      buildSmartAlerts({
        contracts: contracts.filter((c) => matchesCompany(c.company, company)),
        wagons: wagons.filter((w) => matchesCompany(w.company, company)),
        invoices: invoices.filter((i) => matchesCompany(i.company, company)),
        customers,
        lots: lots.filter((l) => matchesCompany(l.company, company)),
        warehouses: warehouses.filter((w) => matchesCompany(w.company, company)),
      }),
    [contracts, wagons, invoices, customers, lots, warehouses, company]
  );

  if (alerts.length === 0) return null;

  return (
    <Card className="rounded-2xl border-[var(--warning)]/25 bg-[var(--warning-soft)] shadow-none">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <TriangleAlert className="h-4 w-4 text-[var(--warning)]" />
          {tx('هشدارهای عملیاتی', 'Operational alerts')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 pb-4">
        {alerts.slice(0, 20).map((a) => (
          <div
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--warning)]/20 bg-[var(--card-bg)] px-3 py-2"
          >
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  a.severity === 'critical' ? 'danger' : a.severity === 'warning' ? 'warning' : 'info'
                }
              >
                {a.severity === 'critical'
                  ? tx('بحرانی', 'Critical')
                  : a.severity === 'warning'
                    ? tx('هشدار', 'Warning')
                    : tx('اطلاعات', 'Info')}
              </Badge>
              <span className="text-sm text-[var(--text-primary)]">
                {locale === 'en' ? a.en : a.fa}
              </span>
            </div>
            {a.href ? (
              <Link href={a.href} className="text-xs font-semibold text-[var(--accent)] hover:underline">
                {tx('باز کردن', 'Open')}
              </Link>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
