'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOpsStore, type OpsRow } from '@/lib/ops-store';
import type { CustomerLedgerRow } from '@/lib/demo-data';
import type { AuditEntry } from '@/lib/enterprise-docs';
import type { SupplierLedgerRow } from '@/lib/transactions';
import { txnTypeMeta } from '@/lib/transactions/types';
import { useI18n } from '@/lib/i18n/store';
import { formatCurrency, cn } from '@/lib/utils';

type Props = {
  transactionId: number | null;
  open: boolean;
  onClose: () => void;
};

const EMPTY_JOURNAL: OpsRow[] = [];
const EMPTY_AUDIT: AuditEntry[] = [];
const EMPTY_CUSTOMER_LEDGER: CustomerLedgerRow[] = [];
const EMPTY_SUPPLIER_LEDGER: SupplierLedgerRow[] = [];

export function RelatedRecordsDrawer({ transactionId, open, onClose }: Props) {
  const { tx, locale } = useI18n();
  const txn = useOpsStore((s) => {
    if (transactionId == null) return null;
    const rows = s.businessTransactions ?? [];
    return rows.find((t) => t.id === transactionId) ?? null;
  });
  const journal = useOpsStore((s) => s.lists?.journal ?? EMPTY_JOURNAL);
  const audit = useOpsStore((s) => s.auditLog ?? EMPTY_AUDIT);
  const customerId = txn?.customerId;
  const supplierId = txn?.supplierId;
  const customerLedger = useOpsStore((s) =>
    customerId != null
      ? s.customerLedgers[customerId] ?? EMPTY_CUSTOMER_LEDGER
      : EMPTY_CUSTOMER_LEDGER
  );
  const supplierLedger = useOpsStore((s) =>
    supplierId != null
      ? s.supplierLedgers[supplierId] ?? EMPTY_SUPPLIER_LEDGER
      : EMPTY_SUPPLIER_LEDGER
  );

  if (!open || !txn) return null;

  const typeName =
    locale === 'en'
      ? txnTypeMeta(txn.transactionType).en
      : txnTypeMeta(txn.transactionType).fa;

  const journalRows = journal.filter(
    (j) => Number((j.links as { transactionId?: number } | undefined)?.transactionId) === txn.id
  );
  const ledgerRows = customerLedger.filter((r) => r.transactionId === txn.id);
  const supplierRows = supplierLedger.filter((r) => r.transactionId === txn.id);
  const auditRows = audit.filter(
    (a) => a.entityType === 'business_transaction' && a.entityId === txn.id
  );

  return (
    <div className="fixed inset-0 z-50 bg-[var(--text-primary)]/25" onClick={onClose}>
      <aside
        className="ms-auto h-full w-full max-w-md overflow-y-auto border-s border-[var(--border)] bg-[var(--surface-elevated)] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-2 border-b border-[var(--border)] pb-4">
          <div>
            <p className="font-mono text-xs font-semibold text-[var(--accent)]">
              {txn.transactionNumber}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">{typeName}</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{txn.status}</p>
          </div>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={onClose}
            aria-label={tx('بستن سوابق مرتبط', 'Close related records')}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <dl className="space-y-1 text-sm">
          <Row label={tx('تاریخ', 'Date')} value={txn.transactionDate} />
          <Row label={tx('مبلغ', 'Amount')} value={formatCurrency(txn.amount, txn.currency)} />
          <Row label={tx('شرح', 'Description')} value={txn.description} />
          {txn.customerId ? (
            <Row
              label={tx('مشتری', 'Customer')}
              value={
                <Link className="text-[var(--accent)] hover:underline" href={`/dashboard/customers/${txn.customerId}`}>
                  {txn.customerName}
                </Link>
              }
            />
          ) : null}
          {txn.supplierId ? (
            <Row
              label={tx('تأمین‌کننده', 'Supplier')}
              value={
                <Link className="text-[var(--accent)] hover:underline" href={`/dashboard/suppliers/${txn.supplierId}`}>
                  {txn.supplierName}
                </Link>
              }
            />
          ) : null}
          {txn.contractId ? (
            <Row
              label={tx('قرارداد', 'Contract')}
              value={
                <Link className="text-[var(--accent)] hover:underline" href={`/dashboard/contracts/${txn.contractId}`}>
                  {txn.contractNumber}
                </Link>
              }
            />
          ) : null}
          <Row label={tx('ثبت‌کننده', 'Created by')} value={txn.createdBy} />
          <Row label={tx('زمان ثبت', 'Posted at')} value={txn.postedAt || '—'} />
        </dl>

        <Section title={tx('روش‌های پرداخت', 'Payment lines')}>
          {!(txn.paymentLines ?? []).length ? (
            <Empty />
          ) : (
            (txn.paymentLines ?? []).map((p) => (
              <p key={p.id} className="rounded-md bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-secondary)]">
                {p.method} · {p.accountLabel} · {formatCurrency(p.amount, p.currency)}
              </p>
            ))
          )}
        </Section>

        <Section title={tx('روزنامچه', 'Journal')}>
          {journalRows.length === 0 ? (
            <Empty />
          ) : (
            journalRows.map((j) => (
              <p key={String(j.id)} className="rounded-md bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-secondary)]">
                #{String(j.number)} · {String(j.details)}
              </p>
            ))
          )}
        </Section>

        <Section title={tx('دفتر مشتری', 'Customer ledger')}>
          {ledgerRows.length === 0 ? (
            <Empty />
          ) : (
            ledgerRows.map((r) => (
              <p key={r.id} className="rounded-md bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-secondary)]">
                {r.details}
              </p>
            ))
          )}
        </Section>

        <Section title={tx('دفتر تأمین‌کننده', 'Supplier ledger')}>
          {supplierRows.length === 0 ? (
            <Empty />
          ) : (
            supplierRows.map((r) => (
              <p key={r.id} className="rounded-md bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-secondary)]">
                {r.details}
              </p>
            ))
          )}
        </Section>

        <Section title={tx('سوابق', 'Audit')}>
          {auditRows.length === 0 ? (
            <Empty />
          ) : (
            auditRows.map((a) => (
              <p key={a.id} className="rounded-md bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-secondary)]">
                {a.action} · {a.date} · {a.userName}
              </p>
            ))
          )}
        </Section>
      </aside>
    </div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[var(--border)] py-2">
      <dt className="text-[var(--text-muted)]">{label}</dt>
      <dd className="text-end text-[var(--text-primary)]">{value}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h3 className="mb-2 text-xs font-semibold tracking-wide text-[var(--text-muted)]">{title}</h3>
      <div className="space-y-1.5">{children}</div>
    </section>
  );
}

function Empty() {
  return <p className="text-xs text-[var(--text-muted)]">—</p>;
}
