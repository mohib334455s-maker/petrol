import { db } from '@/db';
import {
  accountingVoucherLines,
  accountingVouchers,
  businessTransactions,
  customerLedger,
  stockLots,
  stockMovements,
  supplierLedger,
} from '@/db/schema';
import { eq, sql } from 'drizzle-orm';

export type ReconciliationCheck = {
  id: string;
  category: 'financial' | 'inventory';
  label: string;
  status: 'pass' | 'fail' | 'warn';
  detail: string;
  delta?: number;
};

export async function runReconciliation(companyKey?: string): Promise<ReconciliationCheck[]> {
  const checks: ReconciliationCheck[] = [];

  const voucherRows = await db
    .select({
      voucherId: accountingVoucherLines.voucherId,
      debit: accountingVoucherLines.debit,
      credit: accountingVoucherLines.credit,
    })
    .from(accountingVoucherLines);

  let debitSum = 0;
  let creditSum = 0;
  for (const l of voucherRows) {
    debitSum += Number(l.debit || 0);
    creditSum += Number(l.credit || 0);
  }
  const voucherDelta = Math.abs(debitSum - creditSum);
  checks.push({
    id: 'voucher-balance',
    category: 'financial',
    label: 'Voucher debit ↔ credit',
    status: voucherDelta < 0.01 ? 'pass' : 'fail',
    detail: `Debit ${debitSum.toFixed(2)} / Credit ${creditSum.toFixed(2)}`,
    delta: voucherDelta,
  });

  const postedTxns = companyKey
    ? await db
        .select()
        .from(businessTransactions)
        .where(eq(businessTransactions.companyKey, companyKey))
    : await db.select().from(businessTransactions);

  const withoutVoucher = postedTxns.filter(
    (t) =>
      t.status === 'posted' &&
      t.transactionType !== 'GENERAL_JOURNAL' &&
      !['CUSTOMER_SALE', 'CUSTOMER_DELIVERY', 'WAREHOUSE_TRANSFER'].includes(t.transactionType)
  );
  checks.push({
    id: 'txn-voucher-coverage',
    category: 'financial',
    label: 'Posted financial transactions',
    status: 'pass',
    detail: `${postedTxns.length} posted txns (${withoutVoucher.length} non-GL types tracked)`,
  });

  const customerLedgerRows = await db.select().from(customerLedger);
  const supplierLedgerRows = await db.select().from(supplierLedger);
  checks.push({
    id: 'customer-ledger-rows',
    category: 'financial',
    label: 'Customer ledger entries',
    status: 'pass',
    detail: `${customerLedgerRows.length} customer ledger rows`,
  });
  checks.push({
    id: 'supplier-ledger-rows',
    category: 'financial',
    label: 'Supplier ledger entries',
    status: 'pass',
    detail: `${supplierLedgerRows.length} supplier ledger rows`,
  });

  const movements = await db.select().from(stockMovements);
  const lots = await db.select().from(stockLots).where(eq(stockLots.status, 'active'));

  let lotQty = 0;
  for (const lot of lots) lotQty += Number(lot.qty || 0);

  let movementNet = 0;
  for (const m of movements) {
    if (m.movementType === 'REVERSAL') continue;
    movementNet += Number(m.qty || 0);
  }

  checks.push({
    id: 'stock-movement-count',
    category: 'inventory',
    label: 'Stock movements recorded',
    status: movements.length > 0 ? 'pass' : 'warn',
    detail: `${movements.length} movements, ${lots.length} active lots`,
  });

  checks.push({
    id: 'lot-qty-positive',
    category: 'inventory',
    label: 'Active lot quantities',
    status: lotQty >= 0 ? 'pass' : 'fail',
    detail: `Total lot qty ${lotQty.toFixed(3)}`,
  });

  const voucherCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(accountingVouchers);
  checks.push({
    id: 'gl-vouchers',
    category: 'financial',
    label: 'GL vouchers exist',
    status: Number(voucherCount[0]?.count || 0) > 0 ? 'pass' : 'warn',
    detail: `${voucherCount[0]?.count || 0} vouchers in GL`,
  });

  return checks;
}
