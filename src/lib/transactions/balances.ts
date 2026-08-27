/**
 * Balance projections — Ledger / Movements are Source of Truth.
 * Entity.cashBalance / goods fields are cache only; rebuild from ledgers anytime.
 */

import type { CompanyKey, CustomerLedgerRow, CustomerRecord, SupplierRecord } from '@/lib/demo-data';
import { emptyGoods } from '@/lib/demo-data';
import type { SupplierLedgerRow } from '@/lib/transactions/engine';
import type { StockLot } from '@/lib/stock-lots';

export function rebuildCustomerBalancesFromLedger(
  customers: CustomerRecord[],
  ledgers: Record<number, CustomerLedgerRow[]>,
  company?: CompanyKey
): CustomerRecord[] {
  return customers.map((c) => {
    const rows = (ledgers[c.id] ?? []).filter((r) => !company || r.company === company);
    const byCompany = { ...c.companies };
    const companies = Object.keys(byCompany) as CompanyKey[];
    for (const ck of companies.length ? companies : (['arya', 'turkmen'] as CompanyKey[])) {
      const companyRows = rows.filter((r) => r.company === ck);
      if (!companyRows.length && !byCompany[ck]) continue;
      let cash = 0;
      const goods: Record<string, number> = emptyGoods();
      for (const r of companyRows) {
        cash += Number(r.receipt || 0) - Number(r.totalPrice || 0);
        // goods: use last goodsBalance when product rows present; else accumulate qty deltas via loading/purchase
        if (r.product && (r.txnType === 'purchase' || r.txnType === 'loading')) {
          goods[r.product] = (goods[r.product] ?? 0) + Number(r.qty || 0);
        }
        if (r.txnType === 'takeback' || r.txnType === 'resale') {
          goods[r.product || ''] = (goods[r.product || ''] ?? 0) - Number(r.qty || 0);
        }
      }
      const last = companyRows[companyRows.length - 1];
      byCompany[ck] = {
        cashBalance: last ? Number(last.cashBalance) || 0 : cash,
        goods: last && Object.keys(byCompany[ck]?.goods || {}).length
          ? { ...emptyGoods(), ...(byCompany[ck]?.goods || {}) }
          : goods,
      };
      if (last) {
        byCompany[ck] = {
          cashBalance: Number(last.cashBalance) || 0,
          goods: { ...emptyGoods(), ...(byCompany[ck]?.goods || goods) },
        };
      }
    }
    // Prefer last ledger cashBalance per company from filtered rows
    const lastOverall = rows[rows.length - 1];
    if (lastOverall) {
      const ck = lastOverall.company;
      byCompany[ck] = {
        cashBalance: Number(lastOverall.cashBalance) || 0,
        goods: { ...emptyGoods(), ...(byCompany[ck]?.goods || {}) },
      };
    }
    return { ...c, companies: byCompany };
  });
}

export function rebuildSupplierBalancesFromLedger(
  suppliers: SupplierRecord[],
  ledgers: Record<number, SupplierLedgerRow[]>
): SupplierRecord[] {
  return suppliers.map((s) => {
    const rows = ledgers[s.id] ?? [];
    const last = rows[rows.length - 1];
    return {
      ...s,
      cashBalance: last ? Number(last.balance) || 0 : 0,
      lastTxn: last?.date || s.lastTxn,
    };
  });
}

export function lotQtyFromMovements(
  lot: StockLot,
  movements: Array<{ stockLotId?: number; qtyIn?: number; qtyOut?: number }>
): number {
  const related = movements.filter((m) => m.stockLotId === lot.id);
  if (!related.length) return lot.qty;
  return related.reduce((s, m) => s + (Number(m.qtyIn) || 0) - (Number(m.qtyOut) || 0), 0);
}

export type IntegrityIssue = {
  code: string;
  severity: 'error' | 'warn';
  message: string;
  entityType?: string;
  entityId?: number;
};

export function runIntegrityChecks(input: {
  customers: CustomerRecord[];
  customerLedgers: Record<number, CustomerLedgerRow[]>;
  suppliers: SupplierRecord[];
  supplierLedgers: Record<number, SupplierLedgerRow[]>;
  businessTransactions: Array<{
    id: number;
    transactionNumber: string;
    status: string;
    journalEntryId?: number;
    transactionType: string;
  }>;
  journal: Array<{ id?: number; links?: Record<string, unknown> }>;
  saleOrders: Array<{ id: number; status: string; customerId: number }>;
  saleDeliveries: Array<{ id: number; saleOrderId: number; stockLotId?: number }>;
  stockLots: StockLot[];
  expenseEntries: Array<{ id: number }>;
}): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];
  for (const c of input.customers) {
    for (const [ck, book] of Object.entries(c.companies)) {
      const rows = (input.customerLedgers[c.id] ?? []).filter((r) => r.company === ck);
      const last = rows[rows.length - 1];
      if (last && Math.abs(Number(last.cashBalance) - Number(book.cashBalance)) > 0.01) {
        issues.push({
          code: 'CUSTOMER_BALANCE_MISMATCH',
          severity: 'error',
          message: `Customer ${c.name} (${ck}): entity cash ${book.cashBalance} ≠ ledger ${last.cashBalance}`,
          entityType: 'customer',
          entityId: c.id,
        });
      }
    }
  }
  for (const s of input.suppliers) {
    const last = (input.supplierLedgers[s.id] ?? []).at(-1);
    if (last && Math.abs(Number(last.balance) - Number(s.cashBalance)) > 0.01) {
      issues.push({
        code: 'SUPPLIER_BALANCE_MISMATCH',
        severity: 'error',
        message: `Supplier ${s.name}: entity ${s.cashBalance} ≠ ledger ${last.balance}`,
        entityType: 'supplier',
        entityId: s.id,
      });
    }
  }
  for (const t of input.businessTransactions) {
    if (t.status === 'posted' && !t.journalEntryId) {
      const linked = input.journal.some(
        (j) => Number(j.links?.transactionId) === t.id
      );
      if (!linked) {
        issues.push({
          code: 'TXN_WITHOUT_JOURNAL',
          severity: 'error',
          message: `Posted ${t.transactionNumber} has no journal posting`,
          entityType: 'business_transaction',
          entityId: t.id,
        });
      }
    }
  }
  for (const j of input.journal) {
    if (j.links && !j.links.transactionId && !j.links.legacy) {
      issues.push({
        code: 'JOURNAL_WITHOUT_TXN',
        severity: 'warn',
        message: `Journal #${j.id} missing transactionId`,
        entityType: 'journal',
        entityId: Number(j.id) || 0,
      });
    }
  }
  for (const d of input.saleDeliveries) {
    if (!d.stockLotId) {
      issues.push({
        code: 'DELIVERY_WITHOUT_LOT',
        severity: 'warn',
        message: `Delivery #${d.id} has no stock lot`,
        entityType: 'sale_delivery',
        entityId: d.id,
      });
    }
  }
  for (const lot of input.stockLots) {
    if ((Number(lot.reserved) || 0) < -0.0001) {
      issues.push({
        code: 'NEGATIVE_RESERVED',
        severity: 'error',
        message: `Lot #${lot.id} negative reserved`,
        entityType: 'stock_lot',
        entityId: lot.id,
      });
    }
    const avail = (Number(lot.qty) || 0) - (Number(lot.reserved) || 0);
    if (avail < -0.0001) {
      issues.push({
        code: 'NEGATIVE_AVAILABLE',
        severity: 'error',
        message: `Lot #${lot.id} negative available`,
        entityType: 'stock_lot',
        entityId: lot.id,
      });
    }
  }
  return issues;
}
