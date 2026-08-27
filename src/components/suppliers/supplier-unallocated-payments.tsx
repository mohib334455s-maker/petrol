'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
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
import { unallocatedPaymentAmount } from '@/lib/purchase-architecture';
import { formatCurrency } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/store';

export function SupplierUnallocatedPayments({ supplierId }: { supplierId: number }) {
  const { tx } = useI18n();
  const txns = useOpsStore((s) => s.businessTransactions);
  const invoices = useOpsStore((s) => s.purchaseInvoices);
  const contracts = useOpsStore((s) => s.contracts);
  const allocate = useOpsStore((s) => s.allocateExistingPayment);

  const [allocTxnId, setAllocTxnId] = useState<number | null>(null);

  const rows = useMemo(
    () =>
      txns
        .filter(
          (t) =>
            t.supplierId === supplierId &&
            t.status === 'posted' &&
            (t.transactionType === 'SUPPLIER_PAYMENT' || t.transactionType === 'CONTRACT_PAYMENT')
        )
        .map((t) => ({ txn: t, available: unallocatedPaymentAmount(t) }))
        .filter((r) => r.available > 0.01),
    [txns, supplierId]
  );

  const openInvoices = invoices.filter(
    (i) =>
      i.supplierId === supplierId &&
      i.status !== 'cancelled' &&
      (Number(i.amount) || 0) - (Number(i.paid) || 0) > 0.01
  );

  const active = rows.find((r) => r.txn.id === allocTxnId);

  return (
    <section className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
      <h3 className="text-sm font-bold text-[var(--text-primary)]">
        {tx('پرداخت‌های تخصیص‌نیافته', 'Unallocated payments')}
      </h3>
      <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--card-bg)]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tx('تراکنش', 'Transaction')}</TableHead>
              <TableHead>{tx('تاریخ', 'Date')}</TableHead>
              <TableHead className="text-end">{tx('مبلغ', 'Amount')}</TableHead>
              <TableHead>{tx('ارز', 'Currency')}</TableHead>
              <TableHead className="text-end">{tx('قابل تخصیص', 'Available')}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-xs text-[var(--text-muted)]">
                  —
                </TableCell>
              </TableRow>
            ) : (
              rows.map(({ txn, available }) => (
                <TableRow key={txn.id}>
                  <TableCell className="font-mono text-xs">{txn.transactionNumber}</TableCell>
                  <TableCell className="text-xs">{txn.transactionDate}</TableCell>
                  <TableCell className="text-end tabular-nums text-xs">
                    {formatCurrency(txn.amount)}
                  </TableCell>
                  <TableCell className="text-xs">{txn.currency}</TableCell>
                  <TableCell className="text-end tabular-nums text-xs font-medium text-[var(--warning)]">
                    {formatCurrency(available)}
                  </TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => setAllocTxnId(txn.id)}
                    >
                      {tx('تخصیص', 'Allocate')}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <CompactFormDialog
        companyPicker={false}
        open={allocTxnId != null}
        onClose={() => setAllocTxnId(null)}
        title={tx('تخصیص پرداخت موجود', 'Allocate existing payment')}
        fields={[
          {
            key: 'invoiceId',
            label: tx('بل', 'Invoice'),
            type: 'select',
            options: openInvoices.map((i) => ({
              value: String(i.id),
              label: `${i.code} · ${tx('مانده', 'Due')} ${formatCurrency((i.amount || 0) - (i.paid || 0))}`,
            })),
          },
          {
            key: 'contractId',
            label: tx('یا قرارداد', 'Or contract'),
            type: 'select',
            options: contracts
              .filter((c) => c.supplierId === supplierId)
              .map((c) => ({ value: String(c.id), label: c.number })),
          },
          { key: 'amount', label: tx('مبلغ', 'Amount'), type: 'number', required: true },
        ]}
        initial={{
          invoiceId: openInvoices[0] ? String(openInvoices[0].id) : '',
          contractId: '',
          amount: active ? String(active.available) : '',
        }}
        onSubmit={(vals) => {
          if (!allocTxnId) return;
          const amount = Number(vals.amount) || 0;
          if (amount <= 0) return;
          const invId = Number(vals.invoiceId) || 0;
          const ctrId = Number(vals.contractId) || 0;
          if (invId) {
            const inv = invoices.find((i) => i.id === invId);
            allocate(allocTxnId, [
              {
                kind: 'invoice',
                invoiceId: invId,
                invoiceNumber: inv?.code,
                contractId: inv?.contractId,
                contractNumber: inv?.contractNumber,
                amount,
                isOnAccount: false,
              },
            ]);
          } else if (ctrId) {
            const c = contracts.find((x) => x.id === ctrId);
            allocate(allocTxnId, [
              {
                kind: 'contract',
                contractId: ctrId,
                contractNumber: c?.number,
                amount,
                isOnAccount: false,
              },
            ]);
          }
          setAllocTxnId(null);
        }}
      />
    </section>
  );
}

