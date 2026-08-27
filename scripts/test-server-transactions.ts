/**
 * Server Transaction Engine tests (requires DATABASE_URL + schema).
 * Run: npx tsx --env-file=.env scripts/test-server-transactions.ts
 */
import { eq } from 'drizzle-orm';

async function main() {
  if (!process.env.DATABASE_URL) {
    console.log('SKIP test:server-transactions — DATABASE_URL not set');
    return;
  }

  const { db, pool } = await import('../src/db');
  const { accountingVoucherLines, accountingVouchers, businessTransactions } = await import(
    '../src/db/schema'
  );
  const { postFinancialTransactionAtomic } = await import(
    '../src/lib/server/transaction-engine'
  );
  const { buildVoucherLines } = await import('../src/lib/accounting/posting');

  let failed = 0;
  function assert(cond: unknown, msg: string) {
    if (!cond) {
      console.error('FAIL', msg);
      failed++;
    } else console.log('OK', msg);
  }

  const key = `test:server-txn:${Date.now()}`;

  try {
    const result = await postFinancialTransactionAtomic(db, {
      type: 'CUSTOMER_RECEIPT',
      companyKey: 'arya',
      companyId: 1,
      date: '2026-08-27',
      amount: 5000,
      currency: 'USD',
      description: 'Test customer receipt',
      customerId: 1,
      customerName: 'Test Customer',
      userId: 1,
      idempotencyKey: key,
      paymentLines: [{ method: 'cash', accountLabel: 'Main Cash', amount: 5000, currency: 'USD' }],
    });

    assert(result.transactionId > 0, 'transaction created');
    assert(result.voucherId > 0, 'voucher created');
    assert(result.voucherNumber.startsWith('AV-'), 'voucher number format');

    const txnRows = await db
      .select()
      .from(businessTransactions)
      .where(eq(businessTransactions.id, result.transactionId));
    assert(txnRows[0]?.status === 'posted', 'txn posted');

    const voucherRows = await db
      .select()
      .from(accountingVouchers)
      .where(eq(accountingVouchers.id, result.voucherId));
    const v = voucherRows[0];
    assert(v != null, 'voucher exists');
    if (v) {
      assert(
        Math.abs(Number(v.totalDebit) - Number(v.totalCredit)) < 0.01,
        'voucher balanced in DB'
      );
    }

    const lines = await db
      .select()
      .from(accountingVoucherLines)
      .where(eq(accountingVoucherLines.voucherId, result.voucherId));
    assert(lines.length >= 2, 'voucher has lines');

    // Idempotency
    const dup = await postFinancialTransactionAtomic(db, {
      type: 'CUSTOMER_RECEIPT',
      companyKey: 'arya',
      companyId: 1,
      date: '2026-08-27',
      amount: 5000,
      customerId: 1,
      userId: 1,
      idempotencyKey: key,
    });
    assert(dup.transactionId === result.transactionId, 'idempotent');

    // Unbalanced GJ rejected
    try {
      await postFinancialTransactionAtomic(db, {
        type: 'GENERAL_JOURNAL',
        companyKey: 'arya',
        companyId: 1,
        date: '2026-08-27',
        amount: 100,
        userId: 1,
        gjLines: [{ accountCode: '1100', debit: 100, credit: 0 }],
      });
      assert(false, 'unbalanced GJ should throw');
    } catch {
      assert(true, 'unbalanced GJ rejected');
    }

    const balanced = buildVoucherLines({ type: 'SUPPLIER_PAYMENT', amount: 1000 });
    assert(Math.abs(balanced.totalDebit - balanced.totalCredit) < 0.01, 'posting helper balanced');

    await pool.end();

    if (failed) {
      console.error(`\n${failed} failed`);
      process.exit(1);
    }
    console.log('\nAll server transaction tests passed');
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes('ECONNREFUSED') || msg.includes('connect') || msg.includes('does not exist')) {
      console.log('SKIP test:server-transactions — Postgres not reachable');
      console.log('Hint: npm run db:up && npm run db:push');
      return;
    }
    throw e;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
