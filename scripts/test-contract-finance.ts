/**
 * Contract Finance + Party Finance + Multi-allocation + double-count + reverse + advance
 * Run: npm run test:contract-finance
 */
import {
  computeContractFinance,
  computePartyFinance,
  paidTowardContractFromTxns,
  recalculateContractFinancialStatus,
  invoicePayStatus,
  autoAllocateOldestInvoices,
  allocationTotals,
  unallocatedPaymentAmount,
} from '../src/lib/purchase-architecture';
import {
  createBusinessTransaction,
  reverseBusinessTransaction,
  allocateExistingPayment,
  type EngineDeps,
  type EngineStateSlice,
} from '../src/lib/transactions';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

function emptyState(): EngineStateSlice {
  return {
    businessTransactions: [],
    documentSequences: {},
    supplierLedgers: {},
    customers: [],
    suppliers: [{ id: 1, name: 'Supplier X', cashBalance: 0, lastTxn: '' }],
    customerLedgers: {},
    lists: { journal: [] },
    contractPayments: [],
    contracts: [
      {
        id: 101,
        number: 'CT-101',
        paidAmount: 0,
        company: 'arya',
        totalQty: 10000,
        pricePerUnit: 700,
        unloaded: 7500,
        status: 'fully_received',
        supplierId: 1,
        supplierName: 'Supplier X',
        product: 'Diesel',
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
    patchCustomerBalances: (c) => c,
    appendCustomerLedger: (l) => l,
  };
  return { deps, snapshot: () => state, setState: (s: Partial<EngineStateSlice>) => { state = { ...state, ...s }; } };
}

function seedInvoices(deps: ReturnType<typeof makeDeps>) {
  deps.setState({
    purchaseInvoices: [
      {
        id: 1,
        paid: 0,
        amount: 1400000,
        balance: 1400000,
        contractId: 101,
        code: 'INV-201',
        status: 'approved',
        dueDate: '2026-01-15',
        date: '2026-01-01',
        partyId: 1,
      },
      {
        id: 2,
        paid: 0,
        amount: 2100000,
        balance: 2100000,
        contractId: 101,
        code: 'INV-205',
        status: 'approved',
        dueDate: '2026-02-15',
        date: '2026-02-01',
        partyId: 2,
      },
      {
        id: 3,
        paid: 0,
        amount: 1500000,
        balance: 1500000,
        contractId: 101,
        code: 'INV-210',
        status: 'approved',
        dueDate: '2026-03-15',
        date: '2026-03-01',
        partyId: 3,
      },
    ],
  });
}

function testFullScenario() {
  const box = makeDeps();
  seedInvoices(box);

  // Advance payment 200k
  const adv = createBusinessTransaction(box.deps, {
    type: 'SUPPLIER_PAYMENT',
    company: 'arya',
    date: '2026-01-05',
    amount: 200000,
    supplierId: 1,
    supplierName: 'Supplier X',
    allocations: [
      { kind: 'advance', contractId: 101, contractNumber: 'CT-101', amount: 200000, isOnAccount: false },
    ],
    idempotencyKey: 'adv-1',
  });
  assert(adv, 'advance created');

  // Multi-allocation payment 500k → INV-201 100k + INV-205 200k + contract 150k + on_account 50k
  const pay = createBusinessTransaction(box.deps, {
    type: 'SUPPLIER_PAYMENT',
    company: 'arya',
    date: '2026-02-20',
    amount: 500000,
    supplierId: 1,
    supplierName: 'Supplier X',
    allocations: [
      { kind: 'invoice', invoiceId: 1, invoiceNumber: 'INV-201', amount: 100000, isOnAccount: false },
      { kind: 'invoice', invoiceId: 2, invoiceNumber: 'INV-205', amount: 200000, isOnAccount: false },
      { kind: 'contract', contractId: 101, contractNumber: 'CT-101', amount: 150000, isOnAccount: false },
      { kind: 'on_account', amount: 50000, isOnAccount: true },
    ],
    idempotencyKey: 'pay-multi-1',
  });
  assert(pay, 'multi payment');
  assert(pay!.allocations.length === 4, 'four allocation lines one txn');

  const s = box.snapshot();
  const inv1 = s.purchaseInvoices.find((i) => i.id === 1)!;
  const inv2 = s.purchaseInvoices.find((i) => i.id === 2)!;
  assert(inv1.paid === 100000, `inv1 paid ${inv1.paid}`);
  assert(inv2.paid === 200000, `inv2 paid ${inv2.paid}`);
  const st1 = invoicePayStatus(inv1 as never);
  assert(st1 === 'partially_paid' || st1 === 'overdue', `inv1 status ${st1}`);

  // Paid = advance 200k + inv 100k + inv 200k + contract 150k = 650k (on_account excluded)
  const paid = paidTowardContractFromTxns(101, s.purchaseInvoices as never, s.businessTransactions);
  assert(paid === 650000, `contract paid got ${paid}`);
  assert(Number(s.contracts[0].paidAmount) === 650000, `projection ${s.contracts[0].paidAmount}`);

  const fin = computeContractFinance({
    contract: {
      id: 101,
      number: 'CT-101',
      supplierName: 'X',
      supplierId: 1,
      product: 'Diesel',
      totalQty: 10000,
      arrived: 8000,
      unloaded: 7500,
      sold: 2000,
      shortage: 50,
      waste: 20,
      sellable: 5430,
      transit: 500,
      location: '',
      company: 'arya',
      pricePerUnit: 700,
      paidAmount: Number(s.contracts[0].paidAmount),
      status: 'fully_received',
    },
    invoices: s.purchaseInvoices as never,
    businessTransactions: s.businessTransactions,
    expenses: [
      {
        id: 1,
        book: 'goods',
        date: '2026-02-01',
        counterparty: 'X',
        details: 'Freight',
        productType: '',
        productName: '',
        litersPerBottle: 0,
        bottlesPerCarton: 0,
        partyLabel: '',
        partyId: 1,
        contractId: 101,
        expenseType: 'Freight',
        taken: 25000,
        given: 0,
        location: '',
        status: 'ok',
        notes: '',
        company: 'arya',
      },
    ],
  });
  assert(fin.contractValue === 7000000, 'value');
  assert(fin.totalInvoiced === 5000000, `invoiced ${fin.totalInvoiced}`);
  assert(fin.totalPaid === 650000, `paid ${fin.totalPaid}`);
  assert(fin.outstandingInvoices === 4700000, `out inv ${fin.outstandingInvoices}`);
  assert(
    ['partially_paid', 'outstanding', 'overdue'].includes(fin.financialStatus),
    fin.financialStatus
  );
  assert(fin.receivedPct > 70, 'received pct');
  assert(s.lists.journal && s.lists.journal.length >= 2, 'journal');
  assert(s.supplierLedgers[1]?.length >= 2, 'supplier ledger');

  const partyFin = computePartyFinance({
    plannedQty: 3000,
    unloadedQty: 2800,
    arrivedQty: 2900,
    contractRate: 700,
    partyId: 1,
    contractId: 101,
    invoices: s.purchaseInvoices as never,
    expenses: [
      {
        id: 1,
        book: 'goods',
        date: '2026-02-01',
        counterparty: 'X',
        details: 'Freight party',
        productType: '',
        productName: '',
        litersPerBottle: 0,
        bottlesPerCarton: 0,
        partyLabel: 'P-01',
        partyId: 1,
        contractId: 101,
        expenseType: 'Freight',
        taken: 10000,
        given: 0,
        location: '',
        status: 'ok',
        notes: '',
        company: 'arya',
      },
    ],
    shortageQty: 2,
    wasteQty: 1,
    salesRevenue: 2100000,
  });
  assert(partyFin.purchaseValue === 2800 * 700, 'party value');
  assert(partyFin.shortageValue > 0, 'shortage value');
  assert(partyFin.realizedProfit !== 0 || partyFin.salesRevenue > 0, 'pnl');
  console.log('OK full contract finance scenario');
}

function testNoDoubleCount() {
  const box = makeDeps();
  box.setState({
    purchaseInvoices: [
      {
        id: 10,
        paid: 0,
        amount: 200000,
        balance: 200000,
        contractId: 101,
        code: 'INV-DC',
        status: 'approved',
        date: '2026-01-01',
        dueDate: '2026-02-01',
      },
    ],
  });
  // Single payment allocated ONLY to invoice of CT-101 — must count once
  createBusinessTransaction(box.deps, {
    type: 'SUPPLIER_PAYMENT',
    company: 'arya',
    date: '2026-02-01',
    amount: 100000,
    supplierId: 1,
    supplierName: 'X',
    allocations: [
      { kind: 'invoice', invoiceId: 10, invoiceNumber: 'INV-DC', amount: 100000, isOnAccount: false },
    ],
    idempotencyKey: 'dc-1',
  });
  const s = box.snapshot();
  const paid = paidTowardContractFromTxns(101, s.purchaseInvoices as never, s.businessTransactions);
  assert(paid === 100000, `double-count check paid=${paid}`);
  assert(Number(s.contracts[0].paidAmount) === 100000, `projection=${s.contracts[0].paidAmount}`);
  console.log('OK no double-count invoice→contract');
}

function testReverse() {
  const box = makeDeps();
  box.setState({
    purchaseInvoices: [
      {
        id: 20,
        paid: 0,
        amount: 300000,
        balance: 300000,
        contractId: 101,
        code: 'INV-R',
        status: 'approved',
        date: '2026-01-01',
        dueDate: '2026-02-01',
      },
    ],
  });
  const pay = createBusinessTransaction(box.deps, {
    type: 'SUPPLIER_PAYMENT',
    company: 'arya',
    date: '2026-02-01',
    amount: 120000,
    supplierId: 1,
    supplierName: 'X',
    allocations: [
      { kind: 'invoice', invoiceId: 20, invoiceNumber: 'INV-R', amount: 120000, isOnAccount: false },
    ],
    idempotencyKey: 'rev-pay',
  });
  assert(pay, 'pay');
  let s = box.snapshot();
  assert(s.purchaseInvoices.find((i) => i.id === 20)!.paid === 120000, 'before reverse paid');
  assert(Number(s.contracts[0].paidAmount) === 120000, 'before reverse contract');

  const rev = reverseBusinessTransaction(box.deps, pay!.id, 'tester');
  assert(rev, 'reversed');
  s = box.snapshot();
  assert(s.purchaseInvoices.find((i) => i.id === 20)!.paid === 0, 'invoice restored');
  assert(Number(s.contracts[0].paidAmount) === 0, `contract paid restored got ${s.contracts[0].paidAmount}`);
  const orig = s.businessTransactions.find((t) => t.id === pay!.id)!;
  assert(orig.status === 'reversed', 'status reversed');
  console.log('OK reverse supplier payment');
}

function testAdvanceAllocate() {
  const box = makeDeps();
  box.setState({
    purchaseInvoices: [
      {
        id: 30,
        paid: 0,
        amount: 400000,
        balance: 400000,
        contractId: 101,
        code: 'INV-ADV',
        status: 'approved',
        date: '2026-03-01',
        dueDate: '2026-04-01',
      },
    ],
  });
  const adv = createBusinessTransaction(box.deps, {
    type: 'SUPPLIER_PAYMENT',
    company: 'arya',
    date: '2026-02-01',
    amount: 250000,
    supplierId: 1,
    supplierName: 'X',
    allocations: [
      { kind: 'advance', contractId: 101, contractNumber: 'CT-101', amount: 250000, isOnAccount: false },
    ],
    idempotencyKey: 'adv-alloc',
  });
  assert(adv, 'advance');
  assert(unallocatedPaymentAmount(adv!) === 250000, 'advance available');

  const beforeCount = box.snapshot().businessTransactions.length;
  const updated = allocateExistingPayment(box.deps, adv!.id, [
    {
      kind: 'invoice',
      invoiceId: 30,
      invoiceNumber: 'INV-ADV',
      contractId: 101,
      amount: 250000,
      isOnAccount: false,
    },
  ]);
  assert(updated, 'allocated');
  const s = box.snapshot();
  assert(s.businessTransactions.length === beforeCount, 'no new payment txn');
  assert(s.purchaseInvoices.find((i) => i.id === 30)!.paid === 250000, 'invoice settled from advance');
  const txn = s.businessTransactions.find((t) => t.id === adv!.id)!;
  assert(!txn.allocations.some((a) => a.kind === 'advance' && a.amount === 250000), 'advance consumed');
  assert(txn.allocations.some((a) => a.kind === 'invoice' && a.invoiceId === 30), 'invoice alloc added');
  console.log('OK advance → invoice allocate without new payment');
}

function testAutoAllocTotals() {
  const lines = autoAllocateOldestInvoices(500000, [
    {
      id: 1,
      poCode: '',
      chainRef: '',
      code: 'A',
      date: '2026-01-01',
      dueDate: '2026-01-10',
      supplier: 'X',
      supplierId: 1,
      product: '',
      qty: 0,
      amount: 100000,
      paid: 0,
      balance: 100000,
      currency: 'USD',
      company: 'arya',
      status: 'approved',
      notes: '',
    },
    {
      id: 2,
      poCode: '',
      chainRef: '',
      code: 'B',
      date: '2026-01-02',
      dueDate: '2026-01-20',
      supplier: 'X',
      supplierId: 1,
      product: '',
      qty: 0,
      amount: 300000,
      paid: 0,
      balance: 300000,
      currency: 'USD',
      company: 'arya',
      status: 'approved',
      notes: '',
    },
  ]);
  const t = allocationTotals(500000, lines);
  assert(!t.overAllocated, 'not over');
  assert(t.allocated === 500000, `allocated ${t.allocated}`);
  console.log('OK auto allocate + totals');
}

function testRebuildStatus() {
  const contract = {
    id: 101,
    number: 'CT-101',
    supplierName: 'X',
    supplierId: 1,
    product: 'Diesel',
    totalQty: 10000,
    arrived: 0,
    unloaded: 0,
    sold: 0,
    shortage: 0,
    waste: 0,
    sellable: 0,
    transit: 0,
    location: '',
    company: 'arya' as const,
    pricePerUnit: 700,
    paidAmount: 0,
    status: 'active',
  };
  const { financialStatus, paidAmount } = recalculateContractFinancialStatus({
    contract,
    invoices: [
      {
        id: 1,
        poCode: '',
        chainRef: '',
        code: 'I',
        date: '2026-01-01',
        dueDate: '2020-01-01',
        supplier: 'X',
        supplierId: 1,
        product: '',
        qty: 0,
        amount: 100000,
        paid: 0,
        balance: 100000,
        currency: 'USD',
        company: 'arya',
        status: 'approved',
        notes: '',
        contractId: 101,
      },
    ],
    businessTransactions: [],
  });
  assert(financialStatus === 'overdue', `status ${financialStatus}`);
  assert(paidAmount === 0, 'paid 0');
  console.log('OK financial status rebuild overdue');
}

function main() {
  testFullScenario();
  testNoDoubleCount();
  testReverse();
  testAdvanceAllocate();
  testAutoAllocTotals();
  testRebuildStatus();
  console.log('\nAll contract-finance tests passed.');
}

main();
