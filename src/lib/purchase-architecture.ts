/**
 * Final Contract vs Purchase architecture.
 *
 * A) Contract-based import: Contract → Party → Wagon → Unload → Stock
 *    Finance: Contract → Supplier Invoice → Supplier Payment (+ Allocation)
 * B) Normal purchase: PO → Goods Receipt → Invoice → Supplier Payment
 *
 * One payment model: Supplier Payment (+ allocations). Contract Payment is a wrapper.
 * Contract.financialStatus / paidAmount are projections — rebuild from invoices + TXNs.
 */

import type { CompanyKey, ContractRecord, ContractFinancialStatus } from '@/lib/demo-data';
import { contractValue as calcContractValue } from '@/lib/contract-payments';
import type { ContractPayment } from '@/lib/contract-payments';
import type { ExpenseEntry } from '@/lib/expense-ledger';
import type { PurchaseInvoice, PurchaseOrder, CompanyPurchase } from '@/lib/purchase-flow';
import type { BusinessTransaction, TransactionAllocationLine } from '@/lib/transactions/types';

export type { ContractFinancialStatus };
export type PurchaseKind = 'normal' | 'contract_import_ref';

export type InvoicePayStatus = 'unpaid' | 'partially_paid' | 'paid' | 'overdue';

export type PaymentAllocKind = 'contract' | 'invoice' | 'on_account' | 'advance';

export type PaymentAllocation = {
  id: number;
  paymentId: number;
  transactionId?: number;
  kind: PaymentAllocKind;
  amount: number;
  contractId?: number;
  contractNumber?: string;
  invoiceId?: number;
  invoiceNumber?: string;
  partyId?: number;
  notes?: string;
};

export type SupplierPaymentRecord = {
  id: number;
  number: string;
  supplierId: number;
  supplierName: string;
  company: CompanyKey;
  dateIso: string;
  amount: number;
  currency: string;
  method?: string;
  cashAccountLabel?: string;
  isAdvance?: boolean;
  notes?: string;
  transactionId?: number;
  allocations: PaymentAllocation[];
  createdAt: string;
};

export type ContractFinanceSummary = {
  contractValue: number;
  totalInvoiced: number;
  totalPaid: number;
  advance: number;
  outstandingInvoices: number;
  currentDebt: number;
  notYetInvoiced: number;
  unallocated: number;
  expenses: number;
  landedCost: number;
  salesRevenue: number;
  profit: number;
  profitPerTon: number;
  financialStatus: ContractFinancialStatus;
  receivedPct: number;
  invoicedPct: number;
  paidPct: number;
};

export type PartyFinanceSummary = {
  plannedQty: number;
  actualReceived: number;
  actualUnloaded: number;
  purchaseValue: number;
  totalInvoiced: number;
  totalPaid: number;
  outstanding: number;
  expenses: number;
  freight: number;
  customs: number;
  unloadingCosts: number;
  wagonCosts: number;
  shortageQty: number;
  shortageValue: number;
  wasteQty: number;
  wasteValue: number;
  landedCost: number;
  costPerTon: number;
  salesRevenue: number;
  realizedProfit: number;
  profitPerTon: number;
};

function allocKind(a: {
  kind?: string;
  isOnAccount?: boolean;
  invoiceId?: number;
  contractId?: number;
}): PaymentAllocKind {
  if (a.kind === 'invoice' || a.kind === 'contract' || a.kind === 'on_account' || a.kind === 'advance') {
    return a.kind;
  }
  if (a.isOnAccount) return 'on_account';
  if (a.invoiceId) return 'invoice';
  if (a.contractId) return 'contract';
  return 'on_account';
}

/**
 * Paid toward a contract from posted TXN allocations — each dollar counted once.
 * Invoice lines for this contract's invoices + direct contract/advance lines.
 * Never sum invoice+contract for the same allocation row.
 */
export function paidTowardContractFromTxns(
  contractId: number,
  invoices: PurchaseInvoice[],
  txns: BusinessTransaction[]
): number {
  const invIds = new Set(
    invoices.filter((i) => i.contractId === contractId && i.status !== 'cancelled').map((i) => i.id)
  );
  let paid = 0;
  for (const t of txns) {
    if (t.status !== 'posted') continue;
    if (t.transactionType !== 'SUPPLIER_PAYMENT' && t.transactionType !== 'CONTRACT_PAYMENT') {
      continue;
    }
    for (const a of t.allocations || []) {
      const kind = allocKind(a);
      if (kind === 'invoice' && a.invoiceId && invIds.has(a.invoiceId)) {
        paid += Number(a.amount) || 0;
      } else if ((kind === 'contract' || kind === 'advance') && a.contractId === contractId) {
        paid += Number(a.amount) || 0;
      }
    }
  }
  return Math.round(paid * 100) / 100;
}

export function invoicePayStatus(
  inv: PurchaseInvoice,
  today = new Date().toISOString().slice(0, 10)
): InvoicePayStatus {
  const paid = Number(inv.paid) || 0;
  const amount = Number(inv.amount) || 0;
  if (paid <= 0.0001) {
    if (inv.dueDate && inv.dueDate < today) return 'overdue';
    return 'unpaid';
  }
  if (paid + 0.0001 >= amount) return 'paid';
  if (inv.dueDate && inv.dueDate < today) return 'overdue';
  return 'partially_paid';
}

export function deriveContractFinancialStatus(input: {
  contractValue: number;
  totalInvoiced: number;
  totalPaid: number;
  outstandingInvoices: number;
  hasOverdueInvoice?: boolean;
}): ContractFinancialStatus {
  const { contractValue, totalInvoiced, totalPaid, outstandingInvoices, hasOverdueInvoice } =
    input;
  if (hasOverdueInvoice && outstandingInvoices > 0.01) return 'overdue';
  if (contractValue > 0 && totalPaid + 0.01 >= contractValue) return 'paid';
  if (outstandingInvoices > 0.01 && totalPaid > 0) return 'partially_paid';
  if (outstandingInvoices > 0.01 && totalInvoiced > 0) return 'outstanding';
  if (totalInvoiced <= 0.01) return 'not_invoiced';
  if (totalInvoiced + 0.01 >= contractValue) return 'fully_invoiced';
  if (totalInvoiced > 0) return 'partially_invoiced';
  return 'outstanding';
}

export function computeContractFinance(input: {
  contract: ContractRecord;
  invoices: PurchaseInvoice[];
  payments?: ContractPayment[];
  paymentAllocations?: PaymentAllocation[];
  businessTransactions?: BusinessTransaction[];
  expenses?: ExpenseEntry[];
  salesRevenue?: number;
  unloadedQty?: number;
}): ContractFinanceSummary {
  const contractValue = calcContractValue(input.contract.totalQty, input.contract.pricePerUnit);
  const contractInvoices = input.invoices.filter(
    (i) => i.contractId === input.contract.id && i.status !== 'cancelled'
  );
  const totalInvoiced = contractInvoices.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const outstandingInvoices = contractInvoices.reduce(
    (s, i) => s + Math.max(0, (Number(i.amount) || 0) - (Number(i.paid) || 0)),
    0
  );
  const hasOverdue = contractInvoices.some((i) => invoicePayStatus(i) === 'overdue');

  let totalPaid = 0;
  if (input.businessTransactions?.length) {
    totalPaid = paidTowardContractFromTxns(
      input.contract.id,
      input.invoices,
      input.businessTransactions
    );
  } else {
    const paidFromPayments = (input.payments || [])
      .filter((p) => p.contractId === input.contract.id)
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const paidFromInv = contractInvoices.reduce((s, i) => s + (Number(i.paid) || 0), 0);
    // Prefer invoice settlements + contract-only payments without double-summing
    const paidFromAlloc =
      input.paymentAllocations
        ?.filter((a) => {
          const kind = a.kind;
          if (kind === 'invoice') {
            return contractInvoices.some((i) => i.id === a.invoiceId);
          }
          if (kind === 'contract' || kind === 'advance') {
            return a.contractId === input.contract.id;
          }
          return false;
        })
        .reduce((s, a) => s + a.amount, 0) || 0;
    totalPaid = Math.max(
      paidFromAlloc,
      paidFromInv,
      paidFromPayments,
      Number(input.contract.paidAmount) || 0
    );
  }

  const advance =
    input.businessTransactions
      ?.filter((t) => t.status === 'posted')
      .flatMap((t) => t.allocations || [])
      .filter((a) => allocKind(a) === 'advance' && a.contractId === input.contract.id)
      .reduce((s, a) => s + a.amount, 0) ||
    input.paymentAllocations
      ?.filter((a) => a.kind === 'advance' && a.contractId === input.contract.id)
      .reduce((s, a) => s + a.amount, 0) ||
    0;

  const expenses = (input.expenses ?? [])
    .filter((e) => e.contractId === input.contract.id)
    .reduce((s, e) => s + (Number(e.taken) || 0) + (Number(e.given) || 0), 0);

  const unloaded = Number(input.unloadedQty) || Number(input.contract.unloaded) || 0;
  const landedCost = (totalInvoiced > 0 ? totalInvoiced : contractValue) + expenses;
  const salesRevenue = Number(input.salesRevenue) || 0;
  const profit = salesRevenue > 0 ? salesRevenue - landedCost : 0 - expenses;
  const tons = Math.max(0.0001, unloaded);
  const notYetInvoiced = Math.max(0, contractValue - totalInvoiced);
  const currentDebt = Math.max(outstandingInvoices, Math.max(0, totalInvoiced - totalPaid));

  const financialStatus = deriveContractFinancialStatus({
    contractValue,
    totalInvoiced,
    totalPaid,
    outstandingInvoices,
    hasOverdueInvoice: hasOverdue,
  });

  return {
    contractValue,
    totalInvoiced,
    totalPaid,
    advance,
    outstandingInvoices,
    currentDebt,
    notYetInvoiced,
    unallocated: 0,
    expenses,
    landedCost,
    salesRevenue,
    profit,
    profitPerTon: profit / tons,
    financialStatus,
    receivedPct:
      input.contract.totalQty > 0
        ? Math.min(100, (unloaded / input.contract.totalQty) * 100)
        : 0,
    invoicedPct: contractValue > 0 ? Math.min(100, (totalInvoiced / contractValue) * 100) : 0,
    paidPct: contractValue > 0 ? Math.min(100, (totalPaid / contractValue) * 100) : 0,
  };
}

/** Rebuild paidAmount + financialStatus projection on a contract. */
export function recalculateContractFinancialStatus(input: {
  contract: ContractRecord;
  invoices: PurchaseInvoice[];
  businessTransactions: BusinessTransaction[];
  expenses?: ExpenseEntry[];
  unloadedQty?: number;
  salesRevenue?: number;
}): {
  paidAmount: number;
  financialStatus: ContractFinancialStatus;
  summary: ContractFinanceSummary;
} {
  const summary = computeContractFinance({
    contract: input.contract,
    invoices: input.invoices,
    businessTransactions: input.businessTransactions,
    expenses: input.expenses,
    unloadedQty: input.unloadedQty,
    salesRevenue: input.salesRevenue,
  });
  return {
    paidAmount: summary.totalPaid,
    financialStatus: summary.financialStatus,
    summary,
  };
}

export function financialStatusLabel(status: ContractFinancialStatus, locale: 'fa' | 'en') {
  const map: Record<ContractFinancialStatus, { fa: string; en: string }> = {
    not_invoiced: { fa: 'بدون بل', en: 'Not invoiced' },
    partially_invoiced: { fa: 'بل جزئی', en: 'Partially invoiced' },
    fully_invoiced: { fa: 'کاملاً بل‌شده', en: 'Fully invoiced' },
    partially_paid: { fa: 'پرداخت جزئی', en: 'Partially paid' },
    paid: { fa: 'تسویه', en: 'Paid' },
    outstanding: { fa: 'مانده بدهی', en: 'Outstanding' },
    overdue: { fa: 'سررسید گذشته', en: 'Overdue' },
  };
  return locale === 'en' ? map[status].en : map[status].fa;
}

export function computePartyFinance(input: {
  plannedQty: number;
  unloadedQty: number;
  arrivedQty: number;
  contractRate: number;
  partyRate?: number;
  partyId: number;
  contractId: number;
  invoices: PurchaseInvoice[];
  expenses: ExpenseEntry[];
  shortageQty: number;
  wasteQty: number;
  salesRevenue?: number;
  soldQty?: number;
}): PartyFinanceSummary {
  const rate = Number(input.partyRate) || Number(input.contractRate) || 0;
  const purchaseValue = input.unloadedQty * rate;
  const tagged = input.invoices.filter(
    (i) => i.partyId === input.partyId && i.status !== 'cancelled'
  );
  const totalInvoiced = tagged.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const totalPaid = tagged.reduce((s, i) => s + (Number(i.paid) || 0), 0);

  const partyExpenses = input.expenses.filter((e) => e.partyId === input.partyId);
  const expenseTotal = partyExpenses.reduce(
    (s, e) => s + (Number(e.taken) || 0) + (Number(e.given) || 0),
    0
  );
  const classify = (needles: RegExp) =>
    partyExpenses
      .filter((e) => needles.test(`${e.expenseType || ''} ${e.details || ''}`))
      .reduce((s, e) => s + (Number(e.taken) || 0) + (Number(e.given) || 0), 0);

  const freight = classify(/freight|ترانسپورت|حمل|راه‌آهن|rail/i);
  const customs = classify(/customs|گمرک|محصولی|تعرفه/i);
  const unloadingCosts = classify(/unload|تخلیه|بارگیری/i);
  const wagonCosts = classify(/wagon|واگن|کرایه|demurrage|حق توقف/i);

  const costBase = (totalInvoiced > 0 ? totalInvoiced : purchaseValue) + expenseTotal;
  const tons = Math.max(0.0001, input.unloadedQty);
  const costPerTonBase = costBase / tons;
  const shortageValue = input.shortageQty * costPerTonBase;
  const wasteValue = input.wasteQty * costPerTonBase;
  const landedCost = costBase + shortageValue + wasteValue;
  const salesRevenue = Number(input.salesRevenue) || 0;
  // Realized P&L only when sales exist — do not mix unsold inventory as profit
  const realizedProfit = salesRevenue > 0 ? salesRevenue - landedCost : 0;

  return {
    plannedQty: input.plannedQty,
    actualReceived: input.arrivedQty,
    actualUnloaded: input.unloadedQty,
    purchaseValue,
    totalInvoiced,
    totalPaid,
    outstanding: Math.max(0, totalInvoiced - totalPaid),
    expenses: expenseTotal,
    freight,
    customs,
    unloadingCosts,
    wagonCosts,
    shortageQty: input.shortageQty,
    shortageValue,
    wasteQty: input.wasteQty,
    wasteValue,
    landedCost,
    costPerTon: landedCost / tons,
    salesRevenue,
    realizedProfit,
    profitPerTon: realizedProfit / tons,
  };
}

/** Auto-allocate payment to open invoices (oldest due first). */
export function autoAllocateOldestInvoices(
  paymentAmount: number,
  invoices: PurchaseInvoice[]
): Array<Omit<TransactionAllocationLine, 'id'>> {
  const open = [...invoices]
    .filter((i) => i.status !== 'cancelled' && (Number(i.amount) || 0) - (Number(i.paid) || 0) > 0.01)
    .sort((a, b) => String(a.dueDate || a.date).localeCompare(String(b.dueDate || b.date)));
  let left = paymentAmount;
  const lines: Array<Omit<TransactionAllocationLine, 'id'>> = [];
  for (const inv of open) {
    if (left <= 0.01) break;
    const due = Math.max(0, (Number(inv.amount) || 0) - (Number(inv.paid) || 0));
    const take = Math.min(due, left);
    lines.push({
      invoiceId: inv.id,
      invoiceNumber: inv.code,
      contractId: inv.contractId,
      contractNumber: inv.contractNumber,
      amount: Math.round(take * 100) / 100,
      isOnAccount: false,
      kind: 'invoice',
    });
    left -= take;
  }
  if (left > 0.01) {
    lines.push({
      amount: Math.round(left * 100) / 100,
      isOnAccount: true,
      kind: 'on_account',
    });
  }
  return lines;
}

export function autoAllocateSelectedContractFirst(
  paymentAmount: number,
  contractId: number,
  invoices: PurchaseInvoice[]
): Array<Omit<TransactionAllocationLine, 'id'>> {
  const forContract = invoices.filter((i) => i.contractId === contractId);
  const rest = invoices.filter((i) => i.contractId !== contractId);
  return autoAllocateOldestInvoices(paymentAmount, [...forContract, ...rest]);
}

export function allocationTotals(paymentTotal: number, lines: Array<{ amount: number }>) {
  const allocated = lines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  return {
    paymentTotal,
    allocated: Math.round(allocated * 100) / 100,
    remaining: Math.round((paymentTotal - allocated) * 100) / 100,
    overAllocated: allocated > paymentTotal + 0.01,
  };
}

/** Remaining amount on a posted payment that is still on_account / advance / unallocated. */
export function unallocatedPaymentAmount(txn: BusinessTransaction): number {
  if (txn.status !== 'posted') return 0;
  if (txn.transactionType !== 'SUPPLIER_PAYMENT' && txn.transactionType !== 'CONTRACT_PAYMENT') {
    return 0;
  }
  const soft = (txn.allocations || [])
    .filter((a) => {
      const k = allocKind(a);
      return k === 'on_account' || k === 'advance' || a.isOnAccount;
    })
    .reduce((s, a) => s + (Number(a.amount) || 0), 0);
  if (soft > 0) return soft;
  const allocated = (txn.allocations || []).reduce((s, a) => s + (Number(a.amount) || 0), 0);
  return Math.max(0, Math.round((txn.amount - allocated) * 100) / 100);
}

/** Block creating a normal PO that duplicates an open contract's commercial terms. */
export function wouldDuplicateContractPurchase(input: {
  purchaseKind?: PurchaseKind;
  supplierId: number;
  productCode: string;
  qty: number;
  unitPrice: number;
  contracts: ContractRecord[];
  existingOrders: PurchaseOrder[];
}): string | null {
  if (input.purchaseKind === 'contract_import_ref') return null;
  const open = input.contracts.filter(
    (c) =>
      c.supplierId === input.supplierId &&
      (c.productCode || '') === (input.productCode || '') &&
      !['cancelled', 'draft'].includes(String(c.status || '').toLowerCase())
  );
  for (const c of open) {
    const sameQty = Math.abs((Number(c.totalQty) || 0) - input.qty) < 0.01;
    const sameRate = Math.abs((Number(c.pricePerUnit) || 0) - input.unitPrice) < 0.01;
    if (sameQty && sameRate) {
      return `CONTRACT_DUPLICATE:${c.number}`;
    }
  }
  return null;
}

export function receiptProgress(order: PurchaseOrder, receipts: CompanyPurchase[]) {
  const related = receipts.filter(
    (r) => r.purchaseOrderId === order.id && r.status !== 'cancelled'
  );
  const received = related.reduce((s, r) => s + (Number(r.receivedQty ?? r.qty) || 0), 0);
  const ordered = Number(order.qty) || 0;
  return {
    ordered,
    received,
    remaining: Math.max(0, ordered - received),
    receipts: related,
  };
}

export function wagonPurchaseValue(netWeight: number, contractRate: number) {
  return (Number(netWeight) || 0) * (Number(contractRate) || 0);
}

export function shortageValue(shortageQty: number, landedCostPerUnit: number) {
  return (Number(shortageQty) || 0) * (Number(landedCostPerUnit) || 0);
}
