/**
 * Integration tests for Transaction Engine (no vitest — run with: npx tsx scripts/test-transaction-engine.ts)
 */
import {
  createBusinessTransaction,
  reverseBusinessTransaction,
  type EngineDeps,
  type EngineStateSlice,
  type BusinessTransaction,
} from '../src/lib/transactions';

function emptyState(): EngineStateSlice {
  return {
    businessTransactions: [],
    documentSequences: {},
    supplierLedgers: {},
    customers: [
      {
        id: 1,
        name: 'Ahmad',
        companies: {
          arya: { cashBalance: 0, goods: {} },
          turkmen: { cashBalance: 0, goods: {} },
        },
      },
    ],
    suppliers: [{ id: 1, name: 'Supplier A', cashBalance: 0, lastTxn: '' }],
    customerLedgers: {},
    lists: { journal: [] },
    contractPayments: [],
    contracts: [
      {
        id: 101,
        number: 'CT-101',
        paidAmount: 0,
        company: 'arya',
      },
    ],
    purchaseInvoices: [],
    saleOrders: [],
    auditLog: [],
  };
}

function makeDeps() {
  let state = emptyState();
  const deps: EngineDeps = {
    nextId: (rows) => rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1,
    get: () => state,
    set: (partial) => {
      const patch = typeof partial === 'function' ? partial(state) : partial;
      state = { ...state, ...patch };
    },
    patchCustomerBalances: (customers, customerId, company, _product, _goods, cashDelta, date) =>
      customers.map((c) => {
        if (c.id !== customerId) return c;
        const cur = c.companies[company] || { cashBalance: 0, goods: {} };
        return {
          ...c,
          lastTxn: date,
          companies: {
            ...c.companies,
            [company]: { ...cur, cashBalance: cur.cashBalance + cashDelta },
          },
        };
      }),
    appendCustomerLedger: (ledgers, customerId, row) => {
      const prev = ledgers[customerId] ?? [];
      const last = prev[prev.length - 1] as { cashBalance?: number; goodsBalance?: number } | undefined;
      const cashDelta = Number((row as { cashDelta?: number }).cashDelta) || 0;
      const goodsDelta = Number((row as { goodsDelta?: number }).goodsDelta) || 0;
      const { cashDelta: _c, goodsDelta: _g, ...rest } = row as Record<string, unknown>;
      const next = {
        ...rest,
        id: prev.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1,
        cashBalance: (Number(last?.cashBalance) || 0) + cashDelta,
        goodsBalance: (Number(last?.goodsBalance) || 0) + goodsDelta,
      };
      return { ...ledgers, [customerId]: [...prev, next] };
    },
  };
  return {
    deps,
    snapshot: () => state,
  };
}

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

function testCustomerReceipt() {
  const { deps, snapshot } = makeDeps();
  const beforeCash = snapshot().customers[0].companies.arya.cashBalance;
  const txn = createBusinessTransaction(deps, {
    type: 'CUSTOMER_RECEIPT',
    company: 'arya',
    date: '2026-08-25',
    amount: 10000,
    currency: 'USD',
    customerId: 1,
    customerName: 'Ahmad',
    description: 'از احمد 10,000 USD دریافت شد',
    cashAccountLabel: 'Main Cash',
    sourceModule: 'test',
    idempotencyKey: 'test-receipt-1',
  });
  assert(txn, 'txn created');
  const s = snapshot();
  assert(s.businessTransactions.length === 1, 'one txn');
  assert(s.customerLedgers[1]?.length === 1, 'ledger row');
  assert(s.lists.journal?.length === 1, 'journal row');
  assert(
    Math.abs(s.customers[0].companies.arya.cashBalance - (beforeCash + 10000)) < 0.01,
    'cash balance'
  );
  assert(s.auditLog.length >= 1, 'audit');
  assert(
    Number((s.lists.journal![0].links as { transactionId: number }).transactionId) === txn!.id,
    'journal linked'
  );

  // duplicate
  const again = createBusinessTransaction(deps, {
    type: 'CUSTOMER_RECEIPT',
    company: 'arya',
    date: '2026-08-25',
    amount: 10000,
    customerId: 1,
    customerName: 'Ahmad',
    idempotencyKey: 'test-receipt-1',
  });
  assert(again?.id === txn!.id, 'idempotent');
  assert(snapshot().businessTransactions.length === 1, 'still one txn');

  // reverse
  const cashAfter = snapshot().customers[0].companies.arya.cashBalance;
  const rev = reverseBusinessTransaction(deps, txn!.id, 'tester');
  assert(rev, 'reversed');
  const after = snapshot();
  assert(after.businessTransactions.find((t) => t.id === txn!.id)?.status === 'reversed', 'status');
  assert(
    Math.abs(after.customers[0].companies.arya.cashBalance - beforeCash) < 0.01,
    `balance restored (was ${cashAfter}, now ${after.customers[0].companies.arya.cashBalance}, expect ${beforeCash})`
  );
  console.log('OK customer receipt + idempotency + reverse');
}

function testSupplierPaymentAllocation() {
  const { deps, snapshot } = makeDeps();
  const txn = createBusinessTransaction(deps, {
    type: 'SUPPLIER_PAYMENT',
    company: 'arya',
    date: '2026-08-25',
    amount: 100000,
    supplierId: 1,
    supplierName: 'Supplier A',
    description: 'split payment',
    allocations: [
      { contractId: 101, contractNumber: 'CT-101', amount: 40000, isOnAccount: false },
      { contractId: undefined, amount: 60000, isOnAccount: true },
    ],
    idempotencyKey: 'sup-pay-1',
  });
  assert(txn, 'supplier payment');
  const s = snapshot();
  assert(s.supplierLedgers[1]?.length === 1, 'supplier ledger');
  assert(s.contractPayments.filter((p) => p.contractId === 101).length === 1, 'alloc line');
  assert(Number(s.contracts[0].paidAmount) === 40000, 'contract paid');
  assert(s.lists.journal?.length === 1, 'journal');
  console.log('OK supplier payment allocation');
}

function testAtomicFail() {
  const { deps, snapshot } = makeDeps();
  const before = JSON.stringify(snapshot());
  const bad = createBusinessTransaction(deps, {
    type: 'CUSTOMER_RECEIPT',
    company: 'arya',
    date: '2026-08-25',
    amount: -5,
    customerId: 1,
    customerName: 'Ahmad',
  });
  assert(bad === null, 'rejected negative');
  assert(JSON.stringify(snapshot()) === before, 'no partial write');
  console.log('OK atomic reject');
}

testCustomerReceipt();
testSupplierPaymentAllocation();
testAtomicFail();
console.log('\nAll transaction engine tests passed.');
