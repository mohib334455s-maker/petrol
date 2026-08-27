/**
 * Journal context workflows: customer receipt allocation, contract payment,
 * and unallocated/overpay guards. Run: npx tsx scripts/test-journal-context.ts
 */
import { submitJournalAction, type JournalSubmitCtx } from '../src/lib/journal/submit';
import {
  autoAllocateCustomerReceivables,
  openReceivablesForCustomer,
} from '../src/lib/journal/customer-receipt';
import { allocationTotals } from '../src/lib/purchase-architecture';
import { JOURNAL_ACTIONS } from '../src/lib/journal/actions';
import type { SaleOrder } from '../src/lib/sales-flow';
import type { BusinessTransaction } from '../src/lib/transactions/types';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

let nextTxnId = 1;
const posted: BusinessTransaction[] = [];

const saleOrders: SaleOrder[] = [
  {
    id: 105,
    code: 'SALE-2026-105',
    date: '2026-08-01',
    customerId: 1,
    customerName: 'احمدشاه رحیمی',
    productCode: 'DIESEL',
    productName: 'دیزل',
    unit: 'تن',
    qty: 100,
    deliveredQty: 50,
    unitPrice: 700,
    amount: 70000,
    paidAmount: 30000,
    currency: 'USD',
    company: 'arya',
    status: 'confirmed',
    notes: '',
    chainRef: 'CH-105',
  },
];

function makeCtx(): JournalSubmitCtx {
  return {
    company: 'arya',
    date: '2026-08-26',
    createBusinessTransaction: (input) => {
      const allocList = Array.isArray(input.allocations) ? input.allocations : [];
      const cashLabel = input.cashAccountLabel ? String(input.cashAccountLabel) : '';
      const amount = Number(input.amount || 0);
      const currency = String(input.currency || 'USD');
      const txn = {
        id: nextTxnId++,
        transactionNumber: `TXN-${String(nextTxnId).padStart(4, '0')}`,
        transactionType: input.type,
        status: 'posted' as const,
        company: input.company,
        transactionDate: input.date,
        amount,
        currency,
        customerId: input.customerId,
        customerName: input.customerName,
        supplierId: input.supplierId,
        supplierName: input.supplierName,
        contractId: input.contractId,
        contractNumber: input.contractNumber,
        saleOrderId: input.saleOrderId,
        paymentLines: cashLabel
          ? [{ id: 1, accountLabel: cashLabel, method: 'cash' as const, amount, currency }]
          : [],
        allocations: allocList.map((a, i) => ({
          ...(a as Record<string, unknown>),
          id: i + 1,
        })),
        description: String(input.description || ''),
        sourceModule: String(input.sourceModule || 'journal'),
        createdBy: String(input.createdBy || 'test'),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        meta: input.meta as Record<string, unknown> | undefined,
      } as unknown as BusinessTransaction;
      posted.push(txn);
      return txn;
    },
    addSaleOrder: () => null,
    confirmSaleOrder: () => true,
    addSaleDelivery: () => null,
    addWarehouseTransfer: () => null,
    addExpenseEntry: () => null,
    resellFromCustomer: () => null,
  };
}

// 1) FX quick action removed
assert(
  !JOURNAL_ACTIONS.some((a) => a.type === 'CURRENCY_EXCHANGE'),
  'CURRENCY_EXCHANGE must not be a journal quick action'
);

// 2) Open receivables from sale orders
const open = openReceivablesForCustomer(1, saleOrders, [], 'arya');
assert(open.length === 1, 'one open receivable');
assert(open[0].outstanding === 40000, 'outstanding 40k');

// 3) Auto-allocate + totals
const lines = autoAllocateCustomerReceivables(50000, open);
assert(lines.length === 1 && lines[0].amount === 40000, 'auto-alloc caps at outstanding');
const totals = allocationTotals(50000, lines.map((l) => ({ amount: l.amount })));
assert(Math.abs(totals.remaining - 10000) < 0.01, '10k remainder for advance');

// 4) Receipt without advance / without alloc → blocked
{
  const r = submitJournalAction(makeCtx(), {
    type: 'CUSTOMER_RECEIPT',
    customerId: '1',
    customerName: 'احمدشاه رحیمی',
    amount: '10000',
    currency: 'USD',
    cashLabel: 'صندوق مرکزی کابل',
    remaining: 10000,
    keepOnAccount: false,
    allocations: [],
  });
  assert(!r.ok, 'unallocated receipt blocked');
}

// 5) Receipt with sale allocation → ok
{
  const r = submitJournalAction(makeCtx(), {
    type: 'CUSTOMER_RECEIPT',
    customerId: '1',
    customerName: 'احمدشاه رحیمی',
    amount: '10000',
    currency: 'USD',
    cashLabel: 'صندوق مرکزی کابل',
    remaining: 0,
    keepOnAccount: false,
    saleOrderId: '105',
    allocations: [
      {
        kind: 'sale',
        saleOrderId: 105,
        saleOrderCode: 'SALE-2026-105',
        amount: 10000,
        isOnAccount: false,
      },
    ],
  });
  assert(r.ok && r.txnId, 'allocated receipt posts');
  if (!r.ok) throw new Error('allocated receipt posts');
  const t = posted.find((x) => x.id === r.txnId)!;
  assert(t.allocations?.some((a) => a.kind === 'sale' && a.saleOrderId === 105), 'sale link stored');
  assert(t.paymentLines[0]?.accountLabel === 'صندوق مرکزی کابل', 'cash account stored');
}

// 6) Overpay without advance → blocked
{
  const r = submitJournalAction(makeCtx(), {
    type: 'CONTRACT_PAYMENT',
    supplierId: '4',
    supplierName: 'شرکت نفتی بلخ',
    contractId: '103',
    contractNumber: 'CT-TM-2026-001',
    amount: '50000',
    currency: 'USD',
    cashLabel: 'صندوق ترکمن پطرولیم',
    overAllocated: false,
    remaining: 5000,
    keepOnAccount: false,
    allocations: [{ kind: 'invoice', invoiceId: 1, amount: 45000, isOnAccount: false }],
  });
  assert(!r.ok, 'unallocated contract overpay blocked');
}

// 7) Contract payment with advance remainder → ok (still SUPPLIER_PAYMENT engine)
{
  const r = submitJournalAction(makeCtx(), {
    type: 'CONTRACT_PAYMENT',
    supplierId: '4',
    supplierName: 'شرکت نفتی بلخ',
    contractId: '103',
    contractNumber: 'CT-TM-2026-001',
    amount: '50000',
    currency: 'USD',
    cashLabel: 'افغانستان انترنشنل بانک',
    remaining: 0,
    keepOnAccount: true,
    allocations: [
      { kind: 'invoice', invoiceId: 1, invoiceNumber: 'INV-201', amount: 45000, isOnAccount: false },
      { kind: 'advance', amount: 5000, isOnAccount: false, contractId: 103 },
    ],
  });
  assert(r.ok, 'advance-allowed contract payment posts');
  if (!r.ok) throw new Error('advance-allowed contract payment posts');
  const t = posted.find((x) => x.id === r.txnId)!;
  assert(t.transactionType === 'SUPPLIER_PAYMENT', 'contract payment uses SUPPLIER_PAYMENT');
  assert(t.contractNumber === 'CT-TM-2026-001', 'contract linked');
}

console.log('OK journal-context:', {
  actions: JOURNAL_ACTIONS.length,
  posted: posted.length,
});
