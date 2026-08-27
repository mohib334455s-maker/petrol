'use client';

import { useEffect, useState } from 'react';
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
import { PageShell, SectionCard } from '@/components/design-system';
import { COMPANY_LABELS, useCompanyStore } from '@/lib/company-store';
import { formatCurrency } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';
import type { BalanceSheetResult } from '@/lib/accounting/ledger';

type SheetResponse = BalanceSheetResult & { message?: string };

export default function BalanceSheetPage() {
  const { t, tx, locale } = useI18n();
  const { company } = useCompanyStore();
  const [sheet, setSheet] = useState<SheetResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const noPostingsMessage = tx('هنوز تراکنش حسابداری ثبت نشده است.', 'No accounting postings yet.');
  const runtimeMessage = tx(
    'هنوز تراکنش حسابداری ثبت نشده است. بیلانس از دفتر کل هنگام فعال بودن Runtime پستگرس ساخته می‌شود.',
    'No accounting postings yet. Balance sheet is built from the ledger when PostgreSQL runtime is active.',
  );
  const loadErrorMessage = tx('خطا در دریافت بیلانس', 'Failed to load balance sheet');
  const genericErrorMessage = tx('خطا', 'Error');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/accounting/balance-sheet?companyKey=${company}`);
        if (res.status === 503 || res.status === 401) {
          if (!cancelled) {
            setSheet({
              empty: true,
              balanced: true,
              difference: 0,
              totalAssets: 0,
              totalLiabilities: 0,
              totalEquity: 0,
              assets: [],
              liabilities: [],
              equity: [],
              message: runtimeMessage,
            });
          }
          return;
        }
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error || loadErrorMessage);
        }
        const json = (await res.json()) as SheetResponse;
        if (!cancelled) setSheet(json);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : genericErrorMessage);
          setSheet({
            empty: true,
            balanced: true,
            difference: 0,
            totalAssets: 0,
            totalLiabilities: 0,
            totalEquity: 0,
            assets: [],
            liabilities: [],
            equity: [],
            message: noPostingsMessage,
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [company, genericErrorMessage, loadErrorMessage, noPostingsMessage, runtimeMessage]);

  const empty = !sheet || sheet.empty;

  return (
    <PageShell>
      <PageHeader
        title={t('pageBalanceSheet')}
        description={tx(
          `بیلانس حسابداری از دفتر کل — ${COMPANY_LABELS[company]}`,
          `Accounting balance sheet from ledger — ${COMPANY_LABELS[company]}`,
        )}
      />

      {loading && (
        <p className="text-sm text-muted-foreground">
          {tx('در حال بارگذاری…', 'Loading…')}
        </p>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      {sheet && !sheet.balanced && !sheet.empty && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          System Integrity Error: Assets ≠ Liabilities + Equity (Δ{' '}
          {formatCurrency(sheet.difference)})
        </div>
      )}

      {empty && !loading && (
        <Card className="shadow-none">
          <CardContent className="py-10 text-center text-muted-foreground">
            {sheet?.message || tx('هنوز تراکنش حسابداری ثبت نشده است.', 'No accounting postings yet.')}
          </CardContent>
        </Card>
      )}

      {!empty && sheet && (
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              [tx('مجموع دارایی‌ها', 'Total assets'), sheet.totalAssets],
              [tx('مجموع بدهی‌ها', 'Total liabilities'), sheet.totalLiabilities],
              [tx('مجموع سرمایه', 'Total equity'), sheet.totalEquity],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5">
                <p className="text-[11px] text-[var(--text-muted)]">{label}</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums">{formatCurrency(Number(value))}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
          {(
            [
              ['Assets', sheet.assets, sheet.totalAssets],
              ['Liabilities', sheet.liabilities, sheet.totalLiabilities],
              ['Equity', sheet.equity, sheet.totalEquity],
            ] as const
          ).map(([title, rows, total]) => (
            <SectionCard
              key={title}
              padding="none"
              className="overflow-hidden"
              title={
                title === 'Assets'
                  ? tx('دارایی‌ها', 'Assets')
                  : title === 'Liabilities'
                    ? tx('بدهی‌ها', 'Liabilities')
                    : tx('سرمایه', 'Equity')
              }
            >
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tx('حساب', 'Account')}</TableHead>
                      <TableHead className="text-end">{tx('مانده', 'Balance')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => (
                      <TableRow key={r.accountCode}>
                        <TableCell className="py-2">
                          {r.accountCode} · {locale === 'en' ? r.nameEn : r.name}
                        </TableCell>
                        <TableCell className="py-2 text-end font-medium tabular-nums">{formatCurrency(r.balance)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell className="py-2 font-semibold">{tx('مجموع', 'Total')}</TableCell>
                      <TableCell className="py-2 text-end font-semibold tabular-nums">{formatCurrency(total)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
            </SectionCard>
          ))}
          </div>
        </div>
      )}
    </PageShell>
  );
}
