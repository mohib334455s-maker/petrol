/**
 * Contract + Purchase architecture tests
 * Run: npx tsx scripts/test-purchase-architecture.ts
 */
import {
  computeContractFinance,
  wouldDuplicateContractPurchase,
  receiptProgress,
  invoicePayStatus,
} from '../src/lib/purchase-architecture';
import {
  createBusinessTransaction,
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
    contracts: [{ id: 101, number: 'CT-101', paidAmount: 0, company: 'arya' }],
    purchaseInvoices: [
      { id: 1, paid: 0, amount: 1400000, balance: 1400000, contractId: 101, code: 'INV-001' },
      { id: 2, paid: 0, amount: 2100000, balance: 2100000, contractId: 101, code: 'INV-002' },
      { id: 3, paid: 0, amount: 3500000, balance: 3500000, contractId: 101, code: 'INV-003' },
    ],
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
  return { deps, snapshot: () => state };
}

function testFinanceSummary() {
  const fin = computeContractFinance({
    contract: {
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
      company: 'arya',
      pricePerUnit: 700,
      paidAmount: 0,
      status: 'active',
    },
    invoices: [
      {
        id: 1,
        poCode: '',
        chainRef: 'CT-101',
        code: 'INV-001',
        date: '2026-01-01',
        dueDate: '',
        supplier: 'X',
        supplierId: 1,
        product: 'Diesel',
        qty: 2000,
        amount: 1400000,
        paid: 0,
        balance: 1400000,
        currency: 'USD',
        company: 'arya',
        status: 'approved',
        notes: '',
        contractId: 101,
      },
      {
        id: 2,
        poCode: '',
        chainRef: 'CT-101',
        code: 'INV-002',
        date: '2026-02-01',
        dueDate: '',
        supplier: 'X',
        supplierId: 1,
        product: 'Diesel',
        qty: 3000,
        amount: 2100000,
        paid: 500000,
        balance: 1600000,
        currency: 'USD',
        company: 'arya',
        status: 'approved',
        notes: '',
        contractId: 101,
      },
      {
        id: 3,
        poCode: '',
        chainRef: 'CT-101',
        code: 'INV-003',
        date: '2026-03-01',
        dueDate: '',
        supplier: 'X',
        supplierId: 1,
        product: 'Diesel',
        qty: 5000,
        amount: 3500000,
        paid: 0,
        balance: 3500000,
        currency: 'USD',
        company: 'arya',
        status: 'approved',
        notes: '',
        contractId: 101,
      },
    ],
    payments: [{ id: 1, contractId: 101, contractNumber: 'CT-101', dateIso: '2026-02-01', amount: 500000, company: 'arya' }],
  });
  assert(fin.contractValue === 7000000, 'contract value');
  assert(fin.totalInvoiced === 7000000, 'invoiced');
  assert(fin.totalPaid === 500000, 'paid');
  assert(fin.notYetInvoiced === 0, 'not yet invoiced');
  assert(fin.outstandingInvoices === 6500000, 'outstanding invoices');
  console.log('OK contract finance with 3 invoices');
}

function testPaymentAllocToInvoices() {
  const { deps, snapshot } = makeDeps();
  const txn = createBusinessTransaction(deps, {
    type: 'SUPPLIER_PAYMENT',
    company: 'arya',
    date: '2026-08-26',
    amount: 300000,
    supplierId: 1,
    supplierName: 'Supplier X',
    allocations: [
      { invoiceId: 1, invoiceNumber: 'INV-001', amount: 100000, isOnAccount: false, kind: 'invoice' },
      { invoiceId: 2, invoiceNumber: 'INV-002', amount: 150000, isOnAccount: false, kind: 'invoice' },
      { amount: 50000, isOnAccount: false, kind: 'advance', contractId: 101, contractNumber: 'CT-101' },
    ],
    idempotencyKey: 'pay-alloc-test',
  });
  assert(txn, 'payment created');
  const s = snapshot();
  const inv1 = s.purchaseInvoices.find((i) => i.id === 1)!;
  const inv2 = s.purchaseInvoices.find((i) => i.id === 2)!;
  assert(inv1.paid === 100000, `inv1 paid got ${inv1.paid}`);
  assert(inv2.paid === 150000, `inv2 paid got ${inv2.paid}`);
  assert(Number(s.contracts[0].paidAmount) === 300000, `contract paid got ${s.contracts[0].paidAmount}`);
  assert(s.supplierLedgers[1]?.length === 1, 'ledger');
  assert(s.lists.journal?.length === 1, 'journal');
  console.log('OK payment allocation to invoices + advance');
}

function testDuplicateBlock() {
  const msg = wouldDuplicateContractPurchase({
    purchaseKind: 'normal',
    supplierId: 1,
    productCode: 'DIESEL',
    qty: 10000,
    unitPrice: 700,
    contracts: [
      {
        id: 1,
        number: 'CT-101',
        supplierName: 'X',
        supplierId: 1,
        product: 'Diesel',
        productCode: 'DIESEL',
        totalQty: 10000,
        arrived: 0,
        unloaded: 0,
        sold: 0,
        shortage: 0,
        waste: 0,
        sellable: 0,
        transit: 0,
        location: '',
        company: 'arya',
        pricePerUnit: 700,
        status: 'active',
      },
    ],
    existingOrders: [],
  });
  assert(msg?.startsWith('CONTRACT_DUPLICATE'), 'blocks duplicate PO');
  console.log('OK duplicate contract→PO blocked');
}

function testPartialReceipt() {
  const prog = receiptProgress(
    {
      id: 1,
      code: 'PO-1',
      chainRef: 'PO-1',
      purchaseKind: 'normal',
      date: '2026-01-01',
      expectedDate: '',
      supplier: 'X',
      supplierId: 1,
      product: 'Diesel',
      productCode: 'DIESEL',
      qty: 100,
      unit: 'T',
      unitPrice: 700,
      amount: 70000,
      currency: 'USD',
      company: 'arya',
      status: 'approved',
      notes: '',
    },
    [
      {
        id: 1,
        purchaseOrderId: 1,
        invoiceId: 0,
        poCode: 'PO-1',
        chainRef: 'PO-1',
        number: 'GR-1',
        date: '2026-01-02',
        seller: 'X',
        supplierId: 1,
        product: 'Diesel',
        productCode: 'DIESEL',
        qty: 60,
        receivedQty: 60,
        unit: 'T',
        rate: 700,
        amount: 42000,
        currency: 'USD',
        freight: 0,
        otherCosts: 0,
        paid: 0,
        balance: 42000,
        location: '',
        contract: '',
        company: 'arya',
        status: 'approved',
        notes: '',
        isGoodsReceipt: true,
      },
    ]
  );
  assert(prog.ordered === 100 && prog.received === 60 && prog.remaining === 40, 'partial receipt');
  assert(invoicePayStatus({ paid: 0, amount: 100, dueDate: '', status: 'approved' } as never) === 'unpaid', 'inv status');
  console.log('OK partial goods receipt progress');
}

testFinanceSummary();
testPaymentAllocToInvoices();
testDuplicateBlock();
testPartialReceipt();
console.log('\nAll purchase architecture tests passed.');
