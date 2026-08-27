/**
 * Customer receipt allocation helpers — Sale Order as receivable target
 * (same model later for Sales Invoice).
 */
import type { BusinessTransaction, TransactionAllocationLine } from '@/lib/transactions/types';
import type { SaleOrder } from '@/lib/sales-flow';

export type OpenCustomerReceivable = {
  key: string;
  kind: 'sale';
  saleOrderId: number;
  code: string;
  description: string;
  currency: string;
  amount: number;
  paid: number;
  outstanding: number;
  date: string;
  productName: string;
  qty: number;
  unit: string;
};

export function paidTowardSaleFromTxns(saleOrderId: number, txns: BusinessTransaction[]): number {
  let paid = 0;
  for (const t of txns) {
    if (t.status !== 'posted') continue;
    if (t.transactionType !== 'CUSTOMER_RECEIPT') continue;
    for (const a of t.allocations || []) {
      if (a.kind === 'sale' && a.saleOrderId === saleOrderId) {
        paid += Number(a.amount) || 0;
      }
    }
    // Legacy single-link receipts
    if ((!t.allocations || t.allocations.length === 0) && t.saleOrderId === saleOrderId) {
      paid += Number(t.amount) || 0;
    }
  }
  return Math.round(paid * 100) / 100;
}

export function openReceivablesForCustomer(
  customerId: number,
  saleOrders: SaleOrder[],
  txns: BusinessTransaction[],
  company?: string
): OpenCustomerReceivable[] {
  return saleOrders
    .filter(
      (o) =>
        o.customerId === customerId &&
        o.status !== 'cancelled' &&
        o.status !== 'draft' &&
        (!company || o.company === company)
    )
    .map((o) => {
      const amount = Number(o.amount) || 0;
      const paid = Math.max(Number(o.paidAmount) || 0, paidTowardSaleFromTxns(o.id, txns));
      const outstanding = Math.max(0, Math.round((amount - paid) * 100) / 100);
      return {
        key: `sale-${o.id}`,
        kind: 'sale' as const,
        saleOrderId: o.id,
        code: o.code,
        description: `${o.productName} · ${o.qty} ${o.unit}`,
        currency: o.currency || 'USD',
        amount,
        paid,
        outstanding,
        date: o.date,
        productName: o.productName,
        qty: o.qty,
        unit: o.unit,
      };
    })
    .filter((r) => r.outstanding > 0.01)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function customerReceiptAdvance(txns: BusinessTransaction[], customerId: number): number {
  let adv = 0;
  for (const t of txns) {
    if (t.status !== 'posted' || t.transactionType !== 'CUSTOMER_RECEIPT') continue;
    if (t.customerId !== customerId) continue;
    for (const a of t.allocations || []) {
      if (a.kind === 'advance' || a.kind === 'on_account' || a.isOnAccount) {
        adv += Number(a.amount) || 0;
      }
    }
  }
  return Math.round(adv * 100) / 100;
}

export function lastCustomerReceipt(
  txns: BusinessTransaction[],
  customerId: number
): { amount: number; date: string } | null {
  const rows = txns
    .filter(
      (t) =>
        t.status === 'posted' &&
        t.transactionType === 'CUSTOMER_RECEIPT' &&
        t.customerId === customerId
    )
    .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
  const last = rows[0];
  if (!last) return null;
  return { amount: last.amount, date: last.transactionDate };
}

export function daysSince(iso: string): number {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((Date.now() - t) / 86400000));
}

export function autoAllocateCustomerReceivables(
  paymentAmount: number,
  items: OpenCustomerReceivable[]
): Array<Omit<TransactionAllocationLine, 'id'>> {
  let left = paymentAmount;
  const lines: Array<Omit<TransactionAllocationLine, 'id'>> = [];
  for (const r of items) {
    if (left <= 0.01) break;
    const take = Math.min(r.outstanding, left);
    lines.push({
      kind: 'sale',
      saleOrderId: r.saleOrderId,
      saleOrderCode: r.code,
      amount: Math.round(take * 100) / 100,
      isOnAccount: false,
      notes: r.description,
    });
    left -= take;
  }
  return lines;
}
