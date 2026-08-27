'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/shared/page-header';
import { ExpenseBalanceLink } from '@/components/expenses/expense-page-bar';
import { ExpenseAccountDialog, ExpenseEntryDialog } from '@/components/expenses/expense-dialogs';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { EXPENSE_BOOKS, entryNet } from '@/lib/expense-ledger';
import { useOpsStore } from '@/lib/ops-store';
import { useI18n } from '@/lib/i18n/store';
import { formatCurrency } from '@/lib/utils';
import { PageShell, SectionCard, TableToolbar } from '@/components/design-system';

export default function ExpensesHubPage() {
  const { t, tx } = useI18n();
  const { company } = useCompanyStore();
  const entries = useOpsStore((s) => s.expenseEntries);
  const [entryOpen, setEntryOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const filtered = useMemo(
    () => entries.filter((e) => matchesCompany(e.company, company)),
    [entries, company]
  );

  const rows = EXPENSE_BOOKS.map((book, i) => {
    const bookRows = filtered.filter((e) => e.book === book.code);
    const net = bookRows.reduce((s, e) => s + entryNet(e), 0);
    const href =
      book.code === 'goods'
        ? '/dashboard/finance/expenses/goods'
        : `/dashboard/finance/expenses/book/${book.code}`;
    return { ...book, no: i + 1, net, count: bookRows.length, href };
  });

  const total = rows.reduce((s, r) => s + r.net, 0);

  return (
    <PageShell>
      <PageHeader
        title={t('pageExpenses')}
        description={tx(
          'دو نوع اصلی: مصارف متفرقه شرکت، و مصارف بالای اجناس. جمع هر ردیف قابل کلیک است تا جزئیات پرداخت‌ها بیاید.',
          'Two main kinds: company miscellaneous, and landed costs on goods. Click a total to see the payment lines.'
        )}
        actions={
          <>
            <Button type="button" variant="outline" onClick={() => setAccountOpen(true)}>
              {tx('حساب مصرف جنس', 'Goods account')}
            </Button>
            <Button type="button" onClick={() => setEntryOpen(true)}>
              <Plus className="me-2 h-4 w-4" />
              {tx('ثبت مصرف', 'Record expense')}
            </Button>
          </>
        }
      />

      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{tx('کل مصارف', 'Total expenses')}</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums">{formatCurrency(total)}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{tx('دفترهای فعال', 'Active books')}</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums">{rows.filter((r) => r.count > 0).length}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{tx('تعداد ثبت‌ها', 'Entries')}</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums">{filtered.length}</p>
        </div>
      </div>

      <SectionCard padding="none" className="overflow-hidden">
        <div className="p-4">
          <TableToolbar title={tx('مصارف به تفکیک دفتر', 'Expenses by book')} count={rows.length} />
        </div>
        <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">{tx('شماره', 'No.')}</TableHead>
                <TableHead>{tx('نوعیت', 'Type')}</TableHead>
                <TableHead>{tx('بیلانس', 'Balance')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.code}>
                  <TableCell className="py-2 num">{r.no}</TableCell>
                  <TableCell className="py-2">
                    <Link href={r.href} className="font-medium hover:text-[var(--brand)]">
                      {tx(r.fa, r.en)}
                    </Link>
                  </TableCell>
                  <TableCell className="py-2">
                    <ExpenseBalanceLink href={r.href} amount={r.net} empty={r.count === 0} />
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-[var(--surface-secondary)] font-bold">
                <TableCell />
                <TableCell>{tx('جمله شد', 'Total')}</TableCell>
                <TableCell className="num">{formatCurrency(total)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
      </SectionCard>

      <p className="text-sm leading-relaxed text-slate-500">
        {tx(
          'مصارف متفرقه هزینه‌های خود شرکت است. مصارف بالای اجناس به پارتی / قرارداد / جنس وصل می‌شود تا بهای تمام‌شده همان محموله درست شود.',
          'Miscellaneous is company overhead. Expenses on goods attach to a party, contract, or product so landed cost of that shipment is correct.'
        )}
      </p>

      <ExpenseEntryDialog open={entryOpen} onClose={() => setEntryOpen(false)} />
      <ExpenseAccountDialog open={accountOpen} onClose={() => setAccountOpen(false)} />
    </PageShell>
  );
}
