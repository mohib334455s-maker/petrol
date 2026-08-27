'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LiveSummary } from '@/components/journal/form-kit';
import {
  autoAllocateCustomerReceivables,
  type OpenCustomerReceivable,
} from '@/lib/journal/customer-receipt';
import { allocationTotals } from '@/lib/purchase-architecture';
import type { TransactionAllocationLine } from '@/lib/transactions/types';
import { formatCurrency, cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

type RowDraft = OpenCustomerReceivable & {
  checked: boolean;
  allocAmount: string;
};

export function CustomerReceiptAllocPanel({
  receivables,
  paymentAmount,
  currency = 'USD',
  onAllocationsChange,
  embedded = false,
}: {
  receivables: OpenCustomerReceivable[];
  paymentAmount: number;
  currency?: string;
  embedded?: boolean;
  onAllocationsChange: (
    lines: Array<Omit<TransactionAllocationLine, 'id'>>,
    meta: {
      overAllocated: boolean;
      remaining: number;
      keepOnAccount: boolean;
      advanceAmount: number;
      allocatedToSales: number;
      currenciesOk: boolean;
    }
  ) => void;
}) {
  const { tx } = useI18n();
  const [rows, setRows] = useState<RowDraft[]>([]);
  const [asAdvance, setAsAdvance] = useState(false);
  const onChangeRef = useRef(onAllocationsChange);

  useEffect(() => {
    onChangeRef.current = onAllocationsChange;
  }, [onAllocationsChange]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Draft selections must reset when the source receivables change.
    setRows(
      receivables.map((r) => ({
        ...r,
        checked: false,
        allocAmount: '',
      }))
    );
    setAsAdvance(false);
  }, [receivables]);

  const selectedCurrencies = useMemo(() => {
    const set = new Set(
      rows.filter((r) => r.checked).map((r) => r.currency || 'USD')
    );
    return [...set];
  }, [rows]);

  const currenciesOk = selectedCurrencies.length <= 1;

  const totals = useMemo(() => {
    const active = rows
      .filter((r) => r.checked && (Number(r.allocAmount) || 0) > 0)
      .map((r) => ({ amount: Number(r.allocAmount) || 0 }));
    const base = allocationTotals(paymentAmount, active);
    const allocatedToSales = active.reduce((s, a) => s + a.amount, 0);
    const lineOverOutstanding = rows.some(
      (r) => r.checked && (Number(r.allocAmount) || 0) > r.outstanding + 0.01
    );
    const advanceAmount = asAdvance && base.remaining > 0.01 ? base.remaining : 0;
    return {
      ...base,
      allocatedToSales,
      advanceAmount,
      overAllocated: base.overAllocated || lineOverOutstanding,
      lineOverOutstanding,
    };
  }, [rows, paymentAmount, asAdvance]);

  useEffect(() => {
    if (!currenciesOk) {
      onChangeRef.current([], {
        overAllocated: true,
        remaining: paymentAmount,
        keepOnAccount: false,
        advanceAmount: 0,
        allocatedToSales: 0,
        currenciesOk: false,
      });
      return;
    }
    const allocs: Array<Omit<TransactionAllocationLine, 'id'>> = rows
      .filter((r) => r.checked && (Number(r.allocAmount) || 0) > 0)
      .map((r) => ({
        kind: 'sale' as const,
        saleOrderId: r.saleOrderId,
        saleOrderCode: r.code,
        amount: Number(r.allocAmount) || 0,
        isOnAccount: false,
        notes: r.description,
      }));
    if (totals.advanceAmount > 0.01) {
      allocs.push({
        kind: 'advance',
        amount: totals.advanceAmount,
        isOnAccount: true,
      });
    }
    onChangeRef.current(allocs, {
      overAllocated: totals.overAllocated,
      remaining: asAdvance ? 0 : Math.max(0, totals.remaining),
      keepOnAccount: asAdvance,
      advanceAmount: totals.advanceAmount,
      allocatedToSales: totals.allocatedToSales,
      currenciesOk: true,
    });
  }, [rows, totals, asAdvance, currenciesOk, paymentAmount]);

  const toggle = (key: string, checked: boolean) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r;
        if (!checked) return { ...r, checked: false, allocAmount: '' };
        const used = prev
          .filter((x) => x.checked && x.key !== key)
          .reduce((s, x) => s + (Number(x.allocAmount) || 0), 0);
        const left = Math.max(0, paymentAmount - used);
        const take = Math.min(r.outstanding, left);
        return {
          ...r,
          checked: true,
          allocAmount: take > 0 ? String(Math.round(take * 100) / 100) : '',
        };
      })
    );
  };

  const autoOldest = () => {
    const built = autoAllocateCustomerReceivables(paymentAmount, receivables);
    setRows((prev) =>
      prev.map((r) => {
        const hit = built.find((a) => a.saleOrderId === r.saleOrderId);
        if (!hit) return { ...r, checked: false, allocAmount: '' };
        return { ...r, checked: true, allocAmount: String(hit.amount) };
      })
    );
    const rem = allocationTotals(
      paymentAmount,
      built.map((b) => ({ amount: b.amount }))
    ).remaining;
    setAsAdvance(rem > 0.01);
  };

  return (
    <div className={cn('w-full space-y-3.5', !embedded && 'rounded-lg border border-[var(--border)] bg-[var(--card-bg)] p-4')}>
      {!embedded ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {tx('مطالبات باز', 'Open receivables')}
            </h3>
            <p className="mt-0.5 text-[11px] leading-5 text-[var(--text-muted)]">
              {tx(
                'مشخص کنید این پول بابت کدام فروش / بدهی است.',
                'Choose which sale / receivable this receipt settles.'
              )}
            </p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={autoOldest}>
            {tx('تخصیص خودکار قدیمی‌ترین', 'Auto-allocate oldest')}
          </Button>
        </div>
      ) : (
        <div className="flex justify-end">
          <Button type="button" size="sm" variant="outline" onClick={autoOldest}>
            {tx('تخصیص خودکار قدیمی‌ترین', 'Auto-allocate oldest')}
          </Button>
        </div>
      )}

      {!currenciesOk ? (
        <p className="rounded-lg border border-[var(--danger)]/25 bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
          {tx(
            'بدهی‌های انتخاب‌شده ارز متفاوت دارند — بدون تبدیل ارز تخصیص مشترک مجاز نیست.',
            'Selected debts use different currencies — shared allocation without FX is not allowed.'
          )}
        </p>
      ) : null}

      <div className="hidden overflow-x-auto rounded-lg border border-[var(--border)] md:block">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-[var(--surface-secondary)] text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
            <tr>
              <th className="w-10 px-3 py-2" />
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
                  {tx('مطالبه باز نیست — می‌توانید پیش‌پرداخت ثبت کنید', 'No open receivables — you may record an advance')}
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
                      onChange={(e) => toggle(r.key, e.target.checked)}
                    />
                  </td>
                  <td className="px-3 py-2 font-mono text-xs font-semibold">{r.code}</td>
                  <td className="px-3 py-2 text-xs text-[var(--text-secondary)]">
                    <div>{r.description}</div>
                    <div className="text-[var(--text-muted)]">
                      {tx('مبلغ کل', 'Total')}: {formatCurrency(r.amount, currency)} ·{' '}
                      {tx('پرداخت‌شده', 'Paid')}: {formatCurrency(r.paid, currency)}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-end tabular-nums font-semibold">
                    {formatCurrency(r.outstanding, currency)}
                  </td>
                  <td className="px-3 py-2 text-end">
                    <Input
                      className="ms-auto h-9 w-36 text-end"
                      inputMode="decimal"
                      disabled={!r.checked}
                      value={r.allocAmount}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((x) =>
                            x.key === r.key ? { ...x, allocAmount: e.target.value } : x
                          )
                        )
                      }
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 md:hidden">
        {rows.map((r) => (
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
                className="mt-1 accent-[var(--accent)]"
                checked={r.checked}
                onChange={(e) => toggle(r.key, e.target.checked)}
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-mono text-xs font-bold">{r.code}</p>
                <p className="text-[11px] text-[var(--text-secondary)]">{r.description}</p>
                <p className="text-xs font-semibold">
                  {tx('مانده', 'Outstanding')}: {formatCurrency(r.outstanding, currency)}
                </p>
                <Input
                  className="h-9"
                  inputMode="decimal"
                  disabled={!r.checked}
                  value={r.allocAmount}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((x) =>
                        x.key === r.key ? { ...x, allocAmount: e.target.value } : x
                      )
                    )
                  }
                  placeholder={tx('مبلغ تخصیص', 'Amount to allocate')}
                />
              </div>
            </label>
          </div>
        ))}
      </div>

      <label className="flex items-start gap-2.5 rounded-lg border border-[var(--warning)]/25 bg-[var(--warning-soft)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
        <input
          type="checkbox"
          className="mt-0.5 accent-[var(--warning)]"
          checked={asAdvance}
          onChange={(e) => setAsAdvance(e.target.checked)}
        />
        <span>
          <strong className="block font-bold">
            {tx(
              'ثبت به‌عنوان پیش‌پرداخت / اعتبار مشتری',
              'Record as customer advance / on-account credit'
            )}
          </strong>
          <span className="mt-0.5 block text-[var(--text-muted)]">
            {tx(
              'فقط وقتی آگاهانه می‌خواهید مانده را بدون فروش مشخص نگه دارید.',
              'Only when you intentionally keep remainder without linking a sale.'
            )}
          </span>
        </span>
      </label>

      <LiveSummary
        rows={[
          {
            label: tx('مبلغ دریافت', 'Receipt'),
            value: formatCurrency(totals.paymentTotal, currency),
          },
          {
            label: tx('تخصیص به فروش/بل', 'To sales'),
            value: formatCurrency(totals.allocatedToSales, currency),
          },
          {
            label: tx('پیش‌پرداخت', 'Advance'),
            value: formatCurrency(totals.advanceAmount, currency),
          },
          {
            label: tx('تخصیص‌نیافته', 'Unallocated'),
            value: formatCurrency(asAdvance ? 0 : Math.max(0, totals.remaining), currency),
            tone: !asAdvance && totals.remaining > 0.01 ? 'text-[var(--warning)]' : undefined,
          },
        ]}
      />
      {totals.overAllocated ? (
        <p className="text-xs font-semibold text-[var(--danger)]">
          {totals.lineOverOutstanding
            ? tx(
                'تخصیص یک مطالبه از مانده آن بیشتر است — ذخیره ممنوع',
                'A receivable line exceeds outstanding — save blocked'
              )
            : tx('بیش از مبلغ دریافت — ذخیره ممنوع', 'Over-allocated — save blocked')}
        </p>
      ) : null}
    </div>
  );
}
