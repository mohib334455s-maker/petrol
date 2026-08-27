/**
 * Unit tests: accounting double-entry + balance sheet integrity (no DB required).
 */
import { buildVoucherLines, assertBalanced } from '../src/lib/accounting/posting';
import { buildBalanceSheetFromLedger } from '../src/lib/accounting/ledger';
import type { TransactionType } from '../src/lib/transactions/types';

let failed = 0;

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error('FAIL', msg);
    failed++;
  } else {
    console.log('OK', msg);
  }
}

const types: TransactionType[] = [
  'CUSTOMER_RECEIPT',
  'CUSTOMER_SALE',
  'SUPPLIER_PAYMENT',
  'SUPPLIER_INVOICE',
  'WAGON_UNLOAD',
  'EXPENSE',
  'CUSTOMER_DELIVERY',
  'CURRENCY_EXCHANGE',
];

for (const type of types) {
  const v = buildVoucherLines({
    type,
    amount: 1000,
    shortageAmount: type === 'WAGON_UNLOAD' ? 50 : 0,
    exchangeGainLoss: type === 'CURRENCY_EXCHANGE' ? 10 : 0,
  });
  assert(Math.abs(v.totalDebit - v.totalCredit) < 0.01, `${type} balanced`);
  assert(v.lines.length >= 2, `${type} has >=2 lines`);
}

try {
  assertBalanced([{ accountCode: '1100', debit: 10, credit: 0 }]);
  assert(false, 'single line should throw');
} catch {
  assert(true, 'single line rejected');
}

const lines = [
  ...buildVoucherLines({ type: 'CUSTOMER_SALE', amount: 500 }).lines,
  ...buildVoucherLines({ type: 'CUSTOMER_RECEIPT', amount: 200 }).lines,
  ...buildVoucherLines({ type: 'EXPENSE', amount: 50 }).lines,
];
const sheet = buildBalanceSheetFromLedger(lines);
assert(!sheet.empty, 'sheet not empty');
assert(sheet.balanced, `sheet balanced (Δ=${sheet.difference})`);

if (failed) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log('\nAll accounting tests passed');
