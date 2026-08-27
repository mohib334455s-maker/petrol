'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCompanyStore } from '@/lib/company-store';
import { useI18n } from '@/lib/i18n/store';
import { formatCurrency } from '@/lib/utils';
import { STANDARD_CHART_OF_ACCOUNTS } from '@/lib/accounting/chart-of-accounts';
import { PageShell, SectionCard, TableToolbar } from '@/components/design-system';

type GlRow = {
  date: string;
  voucherNumber: string;
  debit: number;
  credit: number;
  runningBalance: number;
  memo?: string;
  reference?: string;
};

export default function GeneralLedgerPage() {
  const { locale, tx } = useI18n();
  const { company } = useCompanyStore();
  const [account, setAccount] = useState('1300');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [rows, setRows] = useState<GlRow[]>([]);
  const [opening, setOpening] = useState(0);
  const [closing, setClosing] = useState(0);
  const [empty, setEmpty] = useState(true);
  const [message, setMessage] = useState('');

  const load = async () => {
    try {
      const qs = new URLSearchParams({
        account,
        companyKey: company,
        pageSize: '200',
      });
      if (from) qs.set('from', from);
      if (to) qs.set('to', to);
      const res = await fetch(`/api/accounting/ledger?${qs}`);
      if (!res.ok) {
        setEmpty(true);
        setRows([]);
        setMessage(tx('هنوز تراکنش حسابداری ثبت نشده است.', 'No accounting postings yet.'));
        return;
      }
      const json = await res.json();
      setRows(json.data || []);
      setOpening(json.openingBalance || 0);
      setClosing(json.closingBalance || 0);
      setEmpty(!!json.empty || !(json.data || []).length);
      setMessage(json.message || '');
    } catch {
      setEmpty(true);
      setMessage(tx('هنوز تراکنش حسابداری ثبت نشده است.', 'No accounting postings yet.'));
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company]);

  return (
    <PageShell>
      <PageHeader
        title={tx('دفتر کل', 'General Ledger')}
        description={tx(
          'مستقیماً از accounting_voucher_lines — نه LocalizedCrud نمایشی',
          'Built from accounting_voucher_lines (not LocalizedCrud demo)',
        )}
      />

      <SectionCard>
      <TableToolbar
        title={tx('فیلتر دفتر کل', 'Ledger filters')}
        filters={<div className="flex flex-wrap items-end gap-2">
        <label className="text-sm space-y-1">
          <span>{tx('حساب', 'Account')}</span>
          <select
            className="block h-10 rounded-md border bg-background px-3 text-sm"
            value={account}
            onChange={(e) => setAccount(e.target.value)}
          >
            {STANDARD_CHART_OF_ACCOUNTS.filter((a) => a.parentCode).map((a) => (
              <option key={a.code} value={a.code}>
                {a.code} — {locale === 'en' ? a.nameEn : a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm space-y-1">
          <span>{tx('از', 'From')}</span>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="text-sm space-y-1">
          <span>{tx('تا', 'To')}</span>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <Button type="button" onClick={() => void load()} size="sm">
          {tx('اعمال', 'Apply')}
        </Button>
        </div>}
      />
      </SectionCard>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{tx('مانده افتتاحیه', 'Opening balance')}</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums">{formatCurrency(opening)}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{tx('مانده اختتامیه', 'Closing balance')}</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums">{formatCurrency(closing)}</p>
        </div>
      </div>

      {empty ? (
        <p className="rounded-lg border bg-muted/30 px-4 py-8 text-center text-muted-foreground">
          {message || tx('هنوز تراکنش حسابداری ثبت نشده است.', 'No accounting postings yet.')}
        </p>
      ) : (
        <SectionCard padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('تاریخ', 'Date')}</TableHead>
                <TableHead>{tx('سند', 'Voucher')}</TableHead>
                <TableHead>{tx('شرح', 'Memo')}</TableHead>
                <TableHead>{tx('بدهکار', 'Debit')}</TableHead>
                <TableHead>{tx('بستانکار', 'Credit')}</TableHead>
                <TableHead>{tx('مانده', 'Running')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={`${r.voucherNumber}-${i}`}>
                  <TableCell className="py-2 text-xs tabular-nums">{r.date}</TableCell>
                  <TableCell className="py-2 font-mono text-xs">{r.voucherNumber}</TableCell>
                  <TableCell className="max-w-[320px] truncate py-2 text-xs">{r.memo || r.reference || '—'}</TableCell>
                  <TableCell className="py-2 text-end tabular-nums">{formatCurrency(r.debit)}</TableCell>
                  <TableCell className="py-2 text-end tabular-nums">{formatCurrency(r.credit)}</TableCell>
                  <TableCell className="py-2 text-end font-semibold tabular-nums">{formatCurrency(r.runningBalance)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        </SectionCard>
      )}
    </PageShell>
  );
}
