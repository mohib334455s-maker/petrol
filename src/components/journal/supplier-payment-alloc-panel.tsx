'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useOpsStore } from '@/lib/ops-store';
import {
  allocationTotals,
  autoAllocateOldestInvoices,
  autoAllocateSelectedContractFirst,
  computeContractFinance,
} from '@/lib/purchase-architecture';
import type { TransactionAllocationLine } from '@/lib/transactions/types';
import { formatCurrency, cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';
import { LiveSummary } from '@/components/journal/form-kit';

type RowDraft = {
  key: string;
  checked: boolean;
  kind: 'contract' | 'invoice' | 'advance';
  amount: string;
  outstanding: number;
  label: string;
  description?: string;
  contractId?: number;
  contractNumber?: string;
  invoiceId?: number;
  invoiceNumber?: string;
  dueDate?: string;
};

export function SupplierPaymentAllocPanel({
  supplierId,
  paymentAmount,
  preferredContractId,
  currency = 'USD',
  contractMode = false,
  onAllocationsChange,
}: {
  supplierId: number | null;
  paymentAmount: number;
  preferredContractId?: number | null;
  currency?: string;
  /** When true, only show invoices / advance for the preferred contract. */
  contractMode?: boolean;
  onAllocationsChange: (
    lines: Array<Omit<TransactionAllocationLine, 'id'>>,
    meta: {
      overAllocated: boolean;
      remaining: number;
      keepOnAccount: boolean;
      advanceAmount: number;
      allocatedToInvoices: number;
    }
  ) => void;
}) {
  const { tx } = useI18n();
  const contracts = useOpsStore((s) => s.contracts);
  const invoices = useOpsStore((s) => s.purchaseInvoices);
  const payments = useOpsStore((s) => s.contractPayments);
  const txns = useOpsStore((s) => s.businessTransactions);

  const [rows, setRows] = useState<RowDraft[]>([]);
  const [keepAsAdvance, setKeepAsAdvance] = useState(false);
  const onChangeRef = useRef(onAllocationsChange);

  useEffect(() => {
    onChangeRef.current = onAllocationsChange;
  }, [onAllocationsChange]);

  const scopeSupplierId = supplierId;
  const scopeContractId = preferredContractId || null;

  const openInvoices = useMemo(() => {
    if (!scopeSupplierId) return [];
    return invoices
      .filter(
        (i) =>
          i.supplierId === scopeSupplierId &&
          i.status !== 'cancelled' &&
          (Number(i.amount) || 0) - (Number(i.paid) || 0) > 0.01 &&
          (!contractMode || !scopeContractId || i.contractId === scopeContractId)
      )
      .sort((a, b) => String(a.dueDate || a.date).localeCompare(String(b.dueDate || b.date)));
  }, [scopeSupplierId, invoices, contractMode, scopeContractId]);

  const openContracts = useMemo(() => {
    if (!scopeSupplierId || contractMode) return [];
    return contracts
      .filter((c) => c.supplierId === scopeSupplierId)
      .map((c) => {
        const fin = computeContractFinance({
          contract: c,
          invoices,
          payments,
          businessTransactions: txns,
        });
        return { contract: c, fin };
      })
      .filter(
        ({ fin }) =>
          fin.currentDebt > 0.01 || fin.notYetInvoiced > 0.01 || fin.outstandingInvoices > 0.01
      );
  }, [scopeSupplierId, contracts, invoices, payments, txns, contractMode]);

  useEffect(() => {
    const next: RowDraft[] = [];
    for (const i of openInvoices) {
      const outstanding = Math.max(0, (Number(i.amount) || 0) - (Number(i.paid) || 0));
      next.push({
        key: `i-${i.id}`,
        checked: false,
        kind: 'invoice',
        amount: '',
        outstanding,
        label: i.code,
        description: i.contractNumber || i.product || '',
        contractId: i.contractId,
        contractNumber: i.contractNumber,
        invoiceId: i.id,
        invoiceNumber: i.code,
        dueDate: i.dueDate,
      });
    }
    for (const { contract: c, fin } of openContracts) {
      const outstanding = fin.outstandingInvoices || fin.currentDebt || 0;
      if (outstanding <= 0.01) continue;
      if (next.some((r) => r.contractId === c.id && r.kind === 'invoice')) continue;
      next.push({
        key: `c-${c.id}`,
        checked: false,
        kind: 'contract',
        amount: '',
        outstanding,
        label: c.number,
        description: c.supplierName,
        contractId: c.id,
        contractNumber: c.number,
      });
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Allocation drafts must reset when their supplier/contract source changes.
    setRows(next);
    setKeepAsAdvance(false);
  }, [scopeSupplierId, openInvoices, openContracts, scopeContractId]);

  const activeLines = useMemo(
    () =>
      rows
        .filter((r) => r.checked && (Number(r.amount) || 0) > 0)
        .map((r) => ({ amount: Number(r.amount) || 0, kind: r.kind })),
    [rows]
  );

  const totals = useMemo(() => {
    const base = allocationTotals(paymentAmount, activeLines);
    const allocatedToInvoices = rows
      .filter((r) => r.checked && r.kind === 'invoice')
      .reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const lineOverOutstanding = rows.some(
      (r) => r.checked && (Number(r.amount) || 0) > r.outstanding + 0.01
    );
    const advanceAmount =
      keepAsAdvance && base.remaining > 0.01 ? base.remaining : 0;
    return {
      ...base,
      allocatedToInvoices,
      advanceAmount,
      overAllocated: base.overAllocated || lineOverOutstanding,
      lineOverOutstanding,
    };
  }, [activeLines, paymentAmount, rows, keepAsAdvance]);

  useEffect(() => {
    const allocs: Array<Omit<TransactionAllocationLine, 'id'>> = rows
      .filter((r) => r.checked && (Number(r.amount) || 0) > 0)
      .map((r) => ({
        kind: r.kind,
        amount: Number(r.amount) || 0,
        isOnAccount: false,
        contractId: r.contractId,
        contractNumber: r.contractNumber,
        invoiceId: r.invoiceId,
        invoiceNumber: r.invoiceNumber,
      }));
    if (totals.advanceAmount > 0.01) {
      allocs.push({
        kind: 'advance',
        amount: totals.advanceAmount,
        isOnAccount: false,
        contractId: scopeContractId || undefined,
        contractNumber: rows.find((r) => r.contractId === scopeContractId)?.contractNumber,
      });
    }
    onChangeRef.current(allocs, {
      overAllocated: totals.overAllocated,
      remaining: keepAsAdvance ? 0 : Math.max(0, totals.remaining),
      keepOnAccount: keepAsAdvance,
      advanceAmount: totals.advanceAmount,
      allocatedToInvoices: totals.allocatedToInvoices,
    });
  }, [rows, totals, keepAsAdvance, scopeContractId]);

  const applyAuto = (built: Array<Omit<TransactionAllocationLine, 'id'>>) => {
    setRows((prev) =>
      prev.map((r) => {
        const hit = built.find(
          (a) =>
            (r.invoiceId && a.invoiceId === r.invoiceId) ||
            (r.kind === 'contract' && a.contractId === r.contractId && a.kind === 'contract')
        );
        if (!hit) {
          return { ...r, checked: false, amount: '' };
        }
        return {
          ...r,
          checked: true,
          amount: String(hit.amount),
        };
      })
    );
    const leftover = allocationTotals(
      paymentAmount,
      built.map((b) => ({ amount: b.amount }))
    ).remaining;
    setKeepAsAdvance(leftover > 0.01);
  };

  const autoOldest = () => {
    applyAuto(autoAllocateOldestInvoices(paymentAmount, openInvoices).filter((a) => a.kind === 'invoice'));
  };

  const autoContractFirst = () => {
    if (!scopeContractId) {
      autoOldest();
      return;
    }
    applyAuto(
      autoAllocateSelectedContractFirst(paymentAmount, scopeContractId, openInvoices).filter(
        (a) => a.kind === 'invoice'
      )
    );
  };

  const toggleRow = (key: string, checked: boolean) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r;
        if (!checked) return { ...r, checked: false, amount: '' };
        const used = prev
          .filter((x) => x.checked && x.key !== key)
          .reduce((s, x) => s + (Number(x.amount) || 0), 0);
        const left = Math.max(0, paymentAmount - used);
        const take = Math.min(r.outstanding, left);
        return { ...r, checked: true, amount: take > 0 ? String(Math.round(take * 100) / 100) : '' };
      })
    );
  };

  if (!scopeSupplierId) {
    return (
      <p className="text-sm text-[var(--text-muted)]">
        {tx('ابتدا تأمین‌کننده را انتخاب کنید', 'Select a supplier first')}
      </p>
    );
  }

  return (
    <section className="w-full space-y-4 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {tx('تخصیص پرداخت', 'Payment allocation')}
          </h3>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {tx(
              'بل‌های باز را انتخاب کنید و مبلغ تخصیص را وارد کنید.',
              'Select open invoices and enter amounts to allocate.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={autoOldest}>
            {tx('تخصیص خودکار قدیمی‌ترین', 'Auto-allocate oldest')}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={autoContractFirst}>
            {tx('تخصیص خودکار قرارداد انتخابی', 'Auto-allocate selected contract')}
          </Button>
        </div>
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-lg border border-[var(--border)] md:block">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-[var(--surface-secondary)] text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
            <tr>
              <th className="w-10 px-3 py-2 text-start" />
              <th className="px-3 py-2 text-start">{tx('مرجع', 'Reference')}</th>
              <th className="px-3 py-2 text-start">{tx('شرح', 'Description')}</th>
              <th className="px-3 py-2 text-end">{tx('مانده', 'Outstanding')}</th>
              <th className="w-40 px-3 py-2 text-end">{tx('تخصیص', 'Allocate')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-[var(--text-muted)]">
                  {tx('بل باز برای این قرارداد/تأمین‌کننده نیست', 'No open invoices')}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.key} className="border-t border-[var(--border)]">
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--accent)]"
                      checked={r.checked}
                      onChange={(e) => toggleRow(r.key, e.target.checked)}
                    />
                  </td>
                  <td className="px-3 py-2 font-mono text-xs font-semibold text-[var(--text-primary)]">
                    {r.label}
                  </td>
                  <td className="px-3 py-2 text-xs text-[var(--text-secondary)]">
                    {r.description || '—'}
                    {r.dueDate ? (
                      <span className="ms-2 text-[var(--text-muted)]">
                        {tx('سررسید', 'Due')}: {r.dueDate}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 text-end tabular-nums text-[var(--text-primary)]">
                    {formatCurrency(r.outstanding, currency)}
                  </td>
                  <td className="px-3 py-2 text-end">
                    <Input
                      className="ms-auto h-9 w-36 text-end"
                      inputMode="decimal"
                      disabled={!r.checked}
                      value={r.amount}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((x) => (x.key === r.key ? { ...x, amount: e.target.value } : x))
                        )
                      }
                      placeholder="0"
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-2 md:hidden">
        {rows.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[var(--border)] px-3 py-6 text-center text-sm text-[var(--text-muted)]">
            {tx('بل باز نیست', 'No open invoices')}
          </p>
        ) : (
          rows.map((r) => (
            <div
              key={r.key}
              className={cn(
                'rounded-lg border bg-[var(--card-bg)] p-3',
                r.checked ? 'border-[var(--accent)]' : 'border-[var(--border)]'
              )}
            >
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-[var(--accent)]"
                  checked={r.checked}
                  onChange={(e) => toggleRow(r.key, e.target.checked)}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs font-bold text-[var(--text-primary)]">{r.label}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{r.description || '—'}</p>
                  <p className="mt-1 text-xs font-semibold tabular-nums">
                    {tx('مانده', 'Outstanding')}: {formatCurrency(r.outstanding, currency)}
                  </p>
                  <div className="mt-2">
                    <Input
                      className="h-9"
                      inputMode="decimal"
                      disabled={!r.checked}
                      value={r.amount}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((x) => (x.key === r.key ? { ...x, amount: e.target.value } : x))
                        )
                      }
                      placeholder={tx('مبلغ تخصیص', 'Amount to allocate')}
                    />
                  </div>
                </div>
              </label>
            </div>
          ))
        )}
      </div>

      <label className="flex items-start gap-2.5 rounded-lg border border-[var(--warning)]/25 bg-[var(--warning-soft)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
        <input
          type="checkbox"
          className="mt-0.5 accent-[var(--warning)]"
          checked={keepAsAdvance}
          onChange={(e) => setKeepAsAdvance(e.target.checked)}
        />
        <span>
          <strong className="block font-bold">
            {tx(
              'ثبت مبلغ باقی‌مانده به‌عنوان پیش‌پرداخت',
              'Record remaining amount as advance'
            )}
          </strong>
          <span className="mt-0.5 block text-[var(--text-muted)]">
            {tx(
              'اگر مبلغ پرداخت بیشتر از بل‌های انتخاب‌شده است، فقط با این گزینه مجاز است.',
              'Required when payment exceeds selected invoice outstanding.'
            )}
          </span>
        </span>
      </label>

      <LiveSummary
        rows={[
          {
            label: tx('مبلغ پرداخت', 'Payment'),
            value: formatCurrency(totals.paymentTotal, currency),
          },
          {
            label: tx('تخصیص به بل‌ها', 'To invoices'),
            value: formatCurrency(totals.allocatedToInvoices, currency),
          },
          {
            label: tx('پیش‌پرداخت', 'Advance'),
            value: formatCurrency(totals.advanceAmount, currency),
          },
          {
            label: tx('تخصیص‌نیافته', 'Unallocated'),
            value: formatCurrency(keepAsAdvance ? 0 : Math.max(0, totals.remaining), currency),
            tone:
              !keepAsAdvance && totals.remaining > 0.01
                ? 'text-[var(--warning)]'
                : totals.overAllocated
                  ? 'text-[var(--danger)]'
                  : undefined,
          },
        ]}
      />
      {totals.overAllocated ? (
        <p className="text-xs font-semibold text-[var(--danger)]">
          {totals.lineOverOutstanding
            ? tx(
                'تخصیص یک ردیف از مانده آن بیشتر است — ذخیره ممنوع',
                'A line exceeds its outstanding — save blocked'
              )
            : tx('بیش از مبلغ پرداخت — ذخیره ممنوع', 'Over-allocated — save blocked')}
        </p>
      ) : null}
      {!keepAsAdvance && totals.remaining > 0.01 ? (
        <p className="text-xs text-[var(--warning)]">
          {tx(
            'مانده تخصیص‌نشده دارید — یا تخصیص دهید یا «ثبت به‌عنوان پیش‌پرداخت» را فعال کنید.',
            'Unallocated remainder — allocate more or enable advance.'
          )}
        </p>
      ) : null}
    </section>
  );
}
