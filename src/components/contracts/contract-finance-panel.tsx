'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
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
import { CompactFormDialog } from '@/components/shared/compact-form-dialog';
import { useOpsStore } from '@/lib/ops-store';
import type { ContractRecord } from '@/lib/demo-data';
import {
  computeContractFinance,
  financialStatusLabel,
  invoicePayStatus,
} from '@/lib/purchase-architecture';
import { todayIso } from '@/lib/purchase-flow';
import { useI18n } from '@/lib/i18n/store';
import { PAYMENT_METHODS } from '@/lib/catalog-master';
import { statusLabel } from '@/lib/status-system';
import { txnTypeMeta } from '@/lib/transactions/types';
import { formatCurrency, formatNumber } from '@/lib/utils';

export function ContractFinancePanel({ contract }: { contract: ContractRecord }) {
  const { tx, locale } = useI18n();
  const invoicesAll = useOpsStore((s) => s.purchaseInvoices);
  const paymentsAll = useOpsStore((s) => s.contractPayments);
  const expensesAll = useOpsStore((s) => s.expenseEntries);
  const txnsAll = useOpsStore((s) => s.businessTransactions);
  const createSupplierInvoice = useOpsStore((s) => s.createSupplierInvoice);
  const createTxn = useOpsStore((s) => s.createBusinessTransaction);
  const addExpenseEntry = useOpsStore((s) => s.addExpenseEntry);

  const [invOpen, setInvOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [advOpen, setAdvOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);
  const invoiceStatus = (status: ReturnType<typeof invoicePayStatus>) => {
    const labels = {
      unpaid: tx('پرداخت‌نشده', 'Unpaid'),
      partially_paid: tx('نیمه‌پرداخت', 'Partially paid'),
      paid: tx('پرداخت‌شده', 'Paid'),
      overdue: tx('سررسید گذشته', 'Overdue'),
    };
    return labels[status];
  };
  const paymentMethodLabel = (method?: string) => {
    const meta = PAYMENT_METHODS.find((item) => item.code === method);
    return meta ? (locale === 'en' ? meta.en : meta.fa) : method || '—';
  };

  const invoices = useMemo(
    () => invoicesAll.filter((i) => i.contractId === contract.id && i.status !== 'cancelled'),
    [invoicesAll, contract.id]
  );
  const payments = useMemo(
    () => paymentsAll.filter((p) => p.contractId === contract.id),
    [paymentsAll, contract.id]
  );
  const expenses = useMemo(
    () => expensesAll.filter((e) => e.contractId === contract.id),
    [expensesAll, contract.id]
  );
  const relatedTxns = useMemo(
    () =>
      txnsAll.filter(
        (t) =>
          t.status === 'posted' &&
          (t.contractId === contract.id ||
            (t.allocations || []).some(
              (a) =>
                a.contractId === contract.id ||
                invoices.some((i) => i.id === a.invoiceId)
            ))
      ),
    [txnsAll, contract.id, invoices]
  );

  const finance = useMemo(
    () =>
      computeContractFinance({
        contract,
        invoices,
        payments,
        businessTransactions: txnsAll,
        expenses,
        unloadedQty: contract.unloaded,
      }),
    [contract, invoices, payments, expenses, txnsAll]
  );

  const cards = [
    { fa: 'ارزش قرارداد', en: 'Contract value', v: finance.contractValue },
    { fa: 'بل‌شده', en: 'Invoiced', v: finance.totalInvoiced },
    { fa: 'پرداخت‌شده', en: 'Paid', v: finance.totalPaid },
    { fa: 'پیش‌پرداخت', en: 'Advance', v: finance.advance },
    { fa: 'بدهی فعلی', en: 'Current debt', v: finance.currentDebt },
    { fa: 'هنوز بل‌نشده', en: 'Not yet invoiced', v: finance.notYetInvoiced },
    { fa: 'مصارف', en: 'Expenses', v: finance.expenses },
    { fa: 'بهای تمام‌شده', en: 'Landed cost', v: finance.landedCost },
    { fa: 'عواید فروش', en: 'Sales revenue', v: finance.salesRevenue },
    { fa: 'مفاد/ضرر', en: 'Profit/Loss', v: finance.profit },
    { fa: 'مفاد فی تن', en: 'Profit/ton', v: finance.profitPerTon },
  ];

  const paySupplier = (amount: number, dateIso: string, method: string, notes: string, kind: 'contract' | 'advance') => {
    return createTxn({
      type: 'SUPPLIER_PAYMENT',
      company: contract.company,
      date: dateIso,
      amount,
      currency: 'USD',
      supplierId: contract.supplierId,
      supplierName: contract.supplierName,
      contractId: contract.id,
      contractNumber: contract.number,
      description: notes || `${kind === 'advance' ? 'Advance' : 'Payment'} · ${contract.number}`,
      cashAccountLabel: 'صندوق اصلی',
      paymentLines: [
        {
          method: (method as 'cash' | 'bank' | 'exchange') || 'cash',
          accountLabel: 'صندوق اصلی',
          currency: 'USD',
          amount,
        },
      ],
      allocations: [
        {
          contractId: contract.id,
          contractNumber: contract.number,
          amount,
          isOnAccount: false,
          kind,
        },
      ],
      sourceModule: 'contracts',
      idempotencyKey: `ct-pay:${contract.id}:${dateIso}:${amount}:${kind}:${Date.now()}`,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-[var(--text-muted)]">{tx('وضعیت مالی', 'Financial status')}</p>
          <p className="text-sm font-bold text-[var(--accent)]">
            {financialStatusLabel(finance.financialStatus, locale)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {tx('وضعیت عملیاتی', 'Operational')}: {statusLabel('contract', contract.status, locale)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setInvOpen(true)}>
            {tx('ثبت بل Supplier', 'Supplier invoice')}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setPayOpen(true)}>
            {tx('ثبت پرداخت', 'Record payment')}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setAdvOpen(true)}>
            {tx('ثبت پیش‌پرداخت', 'Advance')}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setExpOpen(true)}>
            {tx('ثبت مصرف', 'Expense')}
          </Button>
          <Link href="/dashboard/journal">
            <Button type="button" size="sm">
              {tx('تخصیص پرداخت (روزنامچه)', 'Allocate in journal')}
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.en} className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-3">
            <p className="text-[11px] text-[var(--text-muted)]">{locale === 'en' ? c.en : c.fa}</p>
            <p className="mt-1 text-sm font-bold tabular-nums">
              {c.en === 'Profit/ton' ? formatNumber(c.v, 2) : formatCurrency(c.v)}
            </p>
          </div>
        ))}
      </div>

      <section>
        <h3 className="mb-2 text-sm font-bold">{tx('بل‌ها', 'Invoices')}</h3>
        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card-bg)]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('شماره بل', 'Invoice no.')}</TableHead>
                <TableHead>{tx('تاریخ', 'Date')}</TableHead>
                <TableHead>{tx('Supplier', 'Supplier')}</TableHead>
                <TableHead className="text-end">{tx('مبلغ', 'Amount')}</TableHead>
                <TableHead className="text-end">{tx('پرداخت‌شده', 'Paid')}</TableHead>
                <TableHead className="text-end">{tx('باقی‌مانده', 'Balance')}</TableHead>
                <TableHead>{tx('سررسید', 'Due')}</TableHead>
                <TableHead>{tx('Status', 'Status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-sm text-[var(--text-muted)]">
                    —
                  </TableCell>
                </TableRow>
              ) : (
                invoices.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell className="font-mono text-xs">{i.code}</TableCell>
                    <TableCell>{i.date}</TableCell>
                    <TableCell className="text-xs">{i.supplier}</TableCell>
                    <TableCell className="text-end tabular-nums">{formatCurrency(i.amount)}</TableCell>
                    <TableCell className="text-end tabular-nums">{formatCurrency(i.paid)}</TableCell>
                    <TableCell className="text-end tabular-nums">
                      {formatCurrency(Math.max(0, i.amount - i.paid))}
                    </TableCell>
                    <TableCell className="text-xs">{i.dueDate || '—'}</TableCell>
                    <TableCell className="text-xs">{invoiceStatus(invoicePayStatus(i))}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-bold">{tx('پرداخت‌ها', 'Payments')}</h3>
        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card-bg)]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx('شماره Transaction', 'Txn')}</TableHead>
                <TableHead>{tx('تاریخ', 'Date')}</TableHead>
                <TableHead className="text-end">{tx('مبلغ', 'Amount')}</TableHead>
                <TableHead>{tx('روش', 'Method')}</TableHead>
                <TableHead className="text-end">{tx('به Contract', 'To contract')}</TableHead>
                <TableHead className="text-end">{tx('به Invoice', 'To invoice')}</TableHead>
                <TableHead className="text-end">{tx('On Account', 'On account')}</TableHead>
                <TableHead>{tx('Status', 'Status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {relatedTxns.filter((t) =>
                ['SUPPLIER_PAYMENT', 'CONTRACT_PAYMENT'].includes(t.transactionType)
              ).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-sm text-[var(--text-muted)]">
                    —
                  </TableCell>
                </TableRow>
              ) : (
                relatedTxns
                  .filter((t) =>
                    ['SUPPLIER_PAYMENT', 'CONTRACT_PAYMENT'].includes(t.transactionType)
                  )
                  .map((t) => {
                    const toContract = (t.allocations || [])
                      .filter((a) => a.kind === 'contract' || a.kind === 'advance')
                      .filter((a) => a.contractId === contract.id)
                      .reduce((s, a) => s + a.amount, 0);
                    const toInv = (t.allocations || [])
                      .filter((a) => a.kind === 'invoice' || a.invoiceId)
                      .filter((a) => invoices.some((i) => i.id === a.invoiceId))
                      .reduce((s, a) => s + a.amount, 0);
                    const onAcc = (t.allocations || [])
                      .filter((a) => a.kind === 'on_account' || a.isOnAccount)
                      .reduce((s, a) => s + a.amount, 0);
                    return (
                      <TableRow key={t.id}>
                        <TableCell className="font-mono text-xs">{t.transactionNumber}</TableCell>
                        <TableCell>{t.transactionDate}</TableCell>
                        <TableCell className="text-end tabular-nums">
                          {formatCurrency(t.amount)}
                        </TableCell>
                        <TableCell className="text-xs">
                          {paymentMethodLabel(t.paymentLines[0]?.method)}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {formatCurrency(toContract)}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">{formatCurrency(toInv)}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatCurrency(onAcc)}</TableCell>
                        <TableCell className="text-xs">
                          {t.status === 'posted' ? tx('ثبت‌شده', 'Posted') : t.status}
                        </TableCell>
                      </TableRow>
                    );
                  })
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-bold">{tx('تخصیص‌ها', 'Allocations')}</h3>
        <ul className="space-y-2 text-sm">
          {relatedTxns.flatMap((t) =>
            (t.allocations || [])
              .filter(
                (a) =>
                  a.contractId === contract.id ||
                  invoices.some((i) => i.id === a.invoiceId)
              )
              .map((a) => (
                <li key={`${t.id}-${a.id}`} className="rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2">
                  <span className="font-mono text-xs text-[var(--accent)]">{t.transactionNumber}</span>
                  <span className="mx-2 text-[var(--text-muted)]">→</span>
                  <span>
                    {a.invoiceNumber ||
                      a.contractNumber ||
                      (a.kind === 'advance'
                        ? tx('پیش‌پرداخت', 'Advance')
                        : a.kind === 'invoice'
                          ? tx('بل', 'Invoice')
                          : a.kind === 'contract'
                            ? tx('قرارداد', 'Contract')
                            : tx('علی‌الحساب', 'On account'))}{' '}
                    ={' '}
                    {formatCurrency(a.amount)}
                  </span>
                </li>
              ))
          )}
          {relatedTxns.every((t) => !(t.allocations || []).length) ? (
            <li className="text-[var(--text-muted)]">—</li>
          ) : null}
        </ul>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-bold">{tx('مصارف', 'Expenses')}</h3>
        <ul className="space-y-1 text-sm">
          {expenses.length === 0 ? (
            <li className="text-[var(--text-muted)]">—</li>
          ) : (
            expenses.map((e) => (
              <li key={e.id} className="flex justify-between gap-2 border-b border-[var(--border-subtle)] py-1">
                <span>
                  {e.details || e.expenseType}
                  {e.partyId ? ` · party#${e.partyId}` : ''}
                  {e.wagonId ? ` · ${tx('واگن', 'Wagon')}` : ''}
                </span>
                <span className="tabular-nums">
                  {formatCurrency(Number(e.taken || 0) + Number(e.given || 0))}
                </span>
              </li>
            ))
          )}
        </ul>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-bold">{tx('Accounting', 'Accounting')}</h3>
        <ul className="space-y-1 text-xs">
          {relatedTxns.map((t) => (
            <li key={t.id} className="flex justify-between gap-2 border-b border-[var(--border-subtle)] py-1">
              <span className="font-mono">{t.transactionNumber}</span>
              <span>
                {locale === 'en'
                  ? txnTypeMeta(t.transactionType).en
                  : txnTypeMeta(t.transactionType).fa}
              </span>
              <span className="tabular-nums">{formatCurrency(t.amount)}</span>
            </li>
          ))}
          {relatedTxns.length === 0 ? <li className="text-[var(--text-muted)]">—</li> : null}
        </ul>
      </section>

      <CompactFormDialog
        companyPicker={false}
        open={invOpen}
        onClose={() => setInvOpen(false)}
        title={tx('بل تأمین‌کننده روی قرارداد', 'Supplier invoice on contract')}
        fields={[
          { key: 'code', label: tx('شماره بل', 'Invoice no.'), type: 'text' },
          { key: 'amount', label: tx('مبلغ', 'Amount'), type: 'number', required: true },
          { key: 'qty', label: tx('مقدار', 'Qty'), type: 'number' },
          { key: 'date', label: tx('تاریخ', 'Date'), type: 'date', required: true },
          { key: 'dueDate', label: tx('سررسید', 'Due'), type: 'date' },
          { key: 'notes', label: tx('یادداشت', 'Notes'), type: 'text' },
        ]}
        initial={{
          code: '',
          amount: '',
          qty: '',
          date: todayIso(),
          dueDate: '',
          notes: '',
        }}
        onSubmit={(vals) => {
          const inv = createSupplierInvoice({
            supplierId: contract.supplierId,
            supplierName: contract.supplierName,
            company: contract.company,
            amount: Number(vals.amount),
            qty: Number(vals.qty) || undefined,
            product: contract.product,
            date: String(vals.date || todayIso()),
            dueDate: String(vals.dueDate || ''),
            code: String(vals.code || '') || undefined,
            notes: String(vals.notes || ''),
            contractId: contract.id,
            contractNumber: contract.number,
            currency: 'USD',
          });
          if (inv) setInvOpen(false);
        }}
      />

      <CompactFormDialog
        companyPicker={false}
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={tx('پرداخت تأمین‌کننده (تخصیص به قرارداد)', 'Supplier payment → contract')}
        fields={[
          { key: 'amount', label: tx('مبلغ', 'Amount'), type: 'number', required: true },
          { key: 'dateIso', label: tx('تاریخ', 'Date'), type: 'date', required: true },
          { key: 'method', label: tx('روش', 'Method'), type: 'text' },
          { key: 'notes', label: tx('یادداشت', 'Notes'), type: 'text' },
        ]}
        initial={{ amount: '', dateIso: todayIso(), method: 'cash', notes: '' }}
        onSubmit={(vals) => {
          const t = paySupplier(
            Number(vals.amount),
            String(vals.dateIso || todayIso()),
            String(vals.method || 'cash'),
            String(vals.notes || ''),
            'contract'
          );
          if (t) setPayOpen(false);
        }}
      />

      <CompactFormDialog
        companyPicker={false}
        open={advOpen}
        onClose={() => setAdvOpen(false)}
        title={tx('پیش‌پرداخت به تأمین‌کننده', 'Supplier advance')}
        fields={[
          { key: 'amount', label: tx('مبلغ', 'Amount'), type: 'number', required: true },
          { key: 'dateIso', label: tx('تاریخ', 'Date'), type: 'date', required: true },
          { key: 'notes', label: tx('یادداشت', 'Notes'), type: 'text' },
        ]}
        initial={{ amount: '', dateIso: todayIso(), notes: '' }}
        onSubmit={(vals) => {
          const t = paySupplier(
            Number(vals.amount),
            String(vals.dateIso || todayIso()),
            'cash',
            String(vals.notes || ''),
            'advance'
          );
          if (t) setAdvOpen(false);
        }}
      />

      <CompactFormDialog
        companyPicker={false}
        open={expOpen}
        onClose={() => setExpOpen(false)}
        title={tx('مصرف قرارداد', 'Contract expense')}
        fields={[
          { key: 'expenseType', label: tx('نوع', 'Type'), type: 'text', required: true },
          { key: 'amount', label: tx('مبلغ', 'Amount'), type: 'number', required: true },
          { key: 'date', label: tx('تاریخ', 'Date'), type: 'date', required: true },
          { key: 'details', label: tx('شرح', 'Details'), type: 'text' },
        ]}
        initial={{ expenseType: 'Freight', amount: '', date: todayIso(), details: '' }}
        onSubmit={(vals) => {
          addExpenseEntry({
            book: 'goods',
            date: String(vals.date || todayIso()),
            counterparty: contract.supplierName,
            details: String(vals.details || vals.expenseType || ''),
            productType: '',
            productName: contract.product || '',
            litersPerBottle: 0,
            bottlesPerCarton: 0,
            partyLabel: '',
            contractId: contract.id,
            expenseType: String(vals.expenseType || 'Other'),
            taken: Number(vals.amount) || 0,
            given: 0,
            location: '',
            status: 'ok',
            notes: '',
            company: contract.company,
            allocateTo: 'contract',
          });
          setExpOpen(false);
        }}
      />
    </div>
  );
}

