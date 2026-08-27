/**
 * Central Business Transaction Engine.
 * One Business Transaction → Multiple Automatic Postings (atomic store update).
 *
 * Runtime SoT today: ops-store (Zustand). Schema tables in src/db/schema.ts are the Postgres target.
 */

import type { CompanyKey, ContractFinancialStatus } from '@/lib/demo-data';
import { jalaliFromIso } from '@/lib/customer-resale';
import {
  emptyMarks,
  nextJournalBookNumber,
  nextLineOrder,
} from '@/lib/journal';
import {
  formatJalali,
  formatJalaliWeekday,
  gregorianFromIso,
  parseIsoDate,
} from '@/lib/date-utils';
import { todayIso } from '@/lib/purchase-flow';
import {
  paidTowardContractFromTxns,
  recalculateContractFinancialStatus,
} from '@/lib/purchase-architecture';
import type { PurchaseInvoice } from '@/lib/purchase-flow';
import {
  sequencePrefixForType,
  txnTypeMeta,
  type BusinessTransaction,
  type CreateTxnInput,
  type SequencePrefix,
  type TransactionPaymentLine,
  type TransactionAllocationLine,
  type TransactionType,
} from '@/lib/transactions/types';

export type EngineDeps = {
  nextId: (rows: Array<{ id?: number }>) => number;
  get: () => EngineStateSlice;
  set: (partial: Partial<EngineStateSlice> | ((s: EngineStateSlice) => Partial<EngineStateSlice>)) => void;
  patchCustomerBalances: (
    customers: EngineStateSlice['customers'],
    customerId: number,
    company: CompanyKey,
    productCode: string,
    goodsDelta: number,
    cashDelta: number,
    date: string
  ) => EngineStateSlice['customers'];
  appendCustomerLedger: (
    ledgers: EngineStateSlice['customerLedgers'],
    customerId: number,
    row: Record<string, unknown>
  ) => EngineStateSlice['customerLedgers'];
  makeJournalRow?: never;
};

export type EngineStateSlice = {
  businessTransactions: BusinessTransaction[];
  documentSequences: Record<string, number>;
  supplierLedgers: Record<number, SupplierLedgerRow[]>;
  customers: Array<{
    id: number;
    name: string;
    companies: Record<string, { cashBalance: number; goods: Record<string, number> }>;
    lastTxn?: string;
  }>;
  suppliers: Array<{
    id: number;
    name: string;
    cashBalance: number;
    lastTxn: string;
  }>;
  customerLedgers: Record<number, Array<Record<string, unknown> & { id: number }>>;
  lists: Record<string, Array<Record<string, unknown> & { id?: number }>>;
  contractPayments: Array<Record<string, unknown> & { id: number; contractId: number; amount: number }>;
  contracts: Array<{
    id: number;
    number: string;
    paidAmount?: number;
    financialStatus?: ContractFinancialStatus;
    company: CompanyKey;
    totalQty?: number;
    pricePerUnit?: number;
    unloaded?: number;
    status?: string;
    [key: string]: unknown;
  }>;
  purchaseInvoices: Array<{
    id: number;
    paid: number;
    amount: number;
    balance: number;
    contractId?: number;
    code?: string;
    status?: string;
    dueDate?: string;
    date?: string;
    partyId?: number;
    [key: string]: unknown;
  }>;
  saleOrders: Array<{
    id: number;
    code?: string;
    amount?: number;
    paidAmount?: number;
    customerId?: number;
    [key: string]: unknown;
  }>;
  auditLog: Array<Record<string, unknown> & { id: number }>;
};

function rebuildContractProjections(
  contracts: EngineStateSlice['contracts'],
  purchaseInvoices: EngineStateSlice['purchaseInvoices'],
  businessTransactions: BusinessTransaction[],
  contractIds: number[]
) {
  const ids = [...new Set(contractIds.filter(Boolean))];
  if (!ids.length) return contracts;
  return contracts.map((c) => {
    if (!ids.includes(c.id)) return c;
    const asInvoice = purchaseInvoices as PurchaseInvoice[];
    const paidAmount = paidTowardContractFromTxns(c.id, asInvoice, businessTransactions);
    // Minimal contract shape for status derivation
    const stub = {
      id: c.id,
      number: c.number,
      supplierName: String(c.supplierName || ''),
      supplierId: Number(c.supplierId || 0),
      product: String(c.product || ''),
      totalQty: Number(c.totalQty) || 0,
      arrived: 0,
      unloaded: Number(c.unloaded) || 0,
      sold: 0,
      shortage: 0,
      waste: 0,
      sellable: 0,
      transit: 0,
      location: '',
      company: c.company,
      pricePerUnit: Number(c.pricePerUnit) || 0,
      paidAmount,
      status: String(c.status || 'active'),
    };
    const { financialStatus } = recalculateContractFinancialStatus({
      contract: stub,
      invoices: asInvoice,
      businessTransactions,
    });
    return { ...c, paidAmount, financialStatus };
  });
}

export type SupplierLedgerRow = {
  id: number;
  date: string;
  dateJalali: string;
  type: string;
  ref: string;
  transactionId?: number;
  transactionNumber?: string;
  details: string;
  debit: number;
  credit: number;
  balance: number;
  currency: string;
  company: CompanyKey;
  contractId?: number;
  contractNumber?: string;
};

function pad(n: number, width = 6) {
  return String(n).padStart(width, '0');
}

function seqKey(company: CompanyKey, prefix: SequencePrefix, year: number) {
  return `${company}:${prefix}:${year}`;
}

export function nextDocumentNumber(
  sequences: Record<string, number>,
  company: CompanyKey,
  prefix: SequencePrefix,
  dateIso: string
): { number: string; sequences: Record<string, number> } {
  const year = Number((dateIso || todayIso()).slice(0, 4)) || new Date().getFullYear();
  const key = seqKey(company, prefix, year);
  const next = (sequences[key] || 0) + 1;
  return {
    number: `${prefix}-${year}-${pad(next)}`,
    sequences: { ...sequences, [key]: next },
  };
}

function buildJournalLine(
  lists: EngineStateSlice['lists'],
  input: {
    dateIso: string;
    giver?: string;
    receiver?: string;
    details: string;
    amount: number;
    qty?: number;
    unit?: string;
    opType: string;
    company: CompanyKey;
    links?: Record<string, number | boolean | string>;
  }
) {
  const prev = lists.journal ?? [];
  const when = parseIsoDate(input.dateIso || todayIso());
  const dateJalali = formatJalali(when);
  const sameDay = prev.filter((r) => String(r.dateJalali || '') === dateJalali);
  const number = String(sameDay[0]?.number || nextJournalBookNumber(prev as never));
  const id = prev.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
  return {
    id,
    number,
    dateIso: input.dateIso || todayIso(),
    dateJalali,
    dateGregorian: gregorianFromIso(input.dateIso || todayIso()),
    weekday: formatJalaliWeekday(when),
    giver: input.giver || '',
    receiver: input.receiver || '',
    details: input.details,
    amount: input.amount || 0,
    qty: input.qty || 0,
    unit: input.unit || 'تن',
    currency: 'USD',
    opType: input.opType,
    status: 'posted',
    company: input.company,
    lineOrder: nextLineOrder(sameDay as never),
    links: input.links,
    marks: emptyMarks(),
  };
}

function lastSupplierBalance(rows: SupplierLedgerRow[] | undefined) {
  return rows?.length ? Number(rows[rows.length - 1].balance) || 0 : 0;
}

/**
 * Create + post a business transaction with all automatic postings in one atomic set().
 */
export function createBusinessTransaction(
  deps: EngineDeps,
  input: CreateTxnInput
): BusinessTransaction | null {
  const state = deps.get();
  const amount = Number(input.amount || 0);
  if (amount < 0) return null;
  if (!input.company || !input.type || !input.date) return null;

  if (input.idempotencyKey) {
    const existing = state.businessTransactions.find(
      (t) => t.idempotencyKey === input.idempotencyKey && t.status !== 'voided'
    );
    if (existing) return existing;
  }

  const meta = txnTypeMeta(input.type);
  const autoPost = input.autoPost !== false;
  const status = autoPost
    ? meta.needsApproval && input.requireApproval
      ? 'pending_approval'
      : 'posted'
    : 'draft';

  let sequences = { ...state.documentSequences };
  const txnSeq = nextDocumentNumber(sequences, input.company, 'TXN', input.date);
  sequences = txnSeq.sequences;
  const docSeq = nextDocumentNumber(
    sequences,
    input.company,
    sequencePrefixForType(input.type),
    input.date
  );
  sequences = docSeq.sequences;

  const id = deps.nextId(state.businessTransactions);
  const now = new Date().toISOString();
  const paymentLines: TransactionPaymentLine[] = (input.paymentLines?.length
    ? input.paymentLines
    : input.cashAccountLabel || amount > 0
      ? [
          {
            method: 'cash' as const,
            accountLabel: input.cashAccountLabel || 'صندوق اصلی',
            currency: input.currency || 'USD',
            amount,
          },
        ]
      : []
  ).map((l, i) => ({ ...l, id: i + 1 }));

  const allocations: TransactionAllocationLine[] = (input.allocations || []).map((a, i) => ({
    ...a,
    id: i + 1,
  }));

  const txn: BusinessTransaction = {
    id,
    transactionNumber: txnSeq.number,
    company: input.company,
    transactionType: input.type,
    transactionDate: input.date,
    status,
    description:
      input.description ||
      `${meta.fa} · ${docSeq.number}`,
    currency: input.currency || 'USD',
    amount,
    settlementCurrency: input.settlementCurrency,
    settlementAmount: input.settlementAmount,
    exchangeRate: input.exchangeRate,
    baseCurrencyAmount: input.settlementAmount ?? amount,
    customerId: input.customerId,
    customerName: input.customerName,
    supplierId: input.supplierId,
    supplierName: input.supplierName,
    contractId: input.contractId,
    contractNumber: input.contractNumber,
    partyId: input.partyId,
    partyNumber: input.partyNumber,
    warehouseId: input.warehouseId,
    warehouseName: input.warehouseName,
    exchangeHouseId: input.exchangeHouseId,
    saleOrderId: input.saleOrderId,
    productCode: input.productCode,
    productName: input.productName,
    unit: input.unit,
    qty: input.qty,
    unitPrice: input.unitPrice,
    sourceModule: input.sourceModule || 'transaction-engine',
    sourceEntityType: input.meta?.sourceEntityType
      ? String(input.meta.sourceEntityType)
      : undefined,
    sourceEntityId: input.sourceEntityId,
    idempotencyKey: input.idempotencyKey,
    paymentLines,
    allocations,
    createdBy: input.createdBy || 'system',
    postedAt: status === 'posted' ? now : undefined,
    createdAt: now,
    updatedAt: now,
  };

  let customers = state.customers;
  let customerLedgers = state.customerLedgers;
  let suppliers = state.suppliers;
  let supplierLedgers = { ...state.supplierLedgers };
  let lists = { ...state.lists };
  let contractPayments = state.contractPayments;
  let contracts = state.contracts;
  let purchaseInvoices = [...(state.purchaseInvoices ?? [])];
  const journalRows = [...(lists.journal ?? [])];

  const pushJournal = (partial: {
    giver?: string;
    receiver?: string;
    details: string;
    amount: number;
    qty?: number;
    unit?: string;
  }) => {
    const row = buildJournalLine(
      { ...lists, journal: journalRows },
      {
        dateIso: input.date,
        giver: partial.giver,
        receiver: partial.receiver,
        details: `${partial.details} · ${txn.transactionNumber}`,
        amount: partial.amount,
        qty: partial.qty,
        unit: partial.unit || input.unit,
        opType: meta.journalOp,
        company: input.company,
        links: {
          transactionId: id,
          ...(input.customerId ? { customerId: input.customerId } : {}),
          ...(input.supplierId ? { supplierId: input.supplierId } : {}),
          ...(input.contractId ? { contractId: input.contractId } : {}),
          ...(input.partyId ? { partyId: input.partyId } : {}),
          ...(input.warehouseId ? { warehouseId: input.warehouseId } : {}),
          ...(input.saleOrderId ? { saleOrderId: input.saleOrderId, saleId: input.saleOrderId } : {}),
        },
      }
    );
    journalRows.unshift(row);
    txn.journalEntryId = row.id;
  };

  if (status === 'posted' && !input.meta?.skipPostings) {
    switch (input.type) {
      case 'CUSTOMER_RECEIPT': {
        if (!input.customerId) return null;
        const cashDelta = amount;
        customers = deps.patchCustomerBalances(
          customers,
          input.customerId,
          input.company,
          '',
          0,
          cashDelta,
          input.date
        );
        customerLedgers = deps.appendCustomerLedger(customerLedgers, input.customerId, {
          dateJalali: jalaliFromIso(input.date),
          dateGregorian: input.date,
          party: input.customerName || '',
          details: input.description || `رسید نقدی ${amount}`,
          product: '',
          qty: 0,
          unitPrice: 0,
          loading: 0,
          totalPrice: 0,
          receipt: amount,
          warehouse: '',
          notes: txn.transactionNumber,
          company: input.company,
          txnType: 'receipt',
          goodsDelta: 0,
          cashDelta,
          transactionId: id,
          transactionNumber: txn.transactionNumber,
        });
        pushJournal({
          giver: input.customerName || 'مشتری',
          receiver: paymentLines[0]?.accountLabel || 'صندوق',
          details: input.description || `دریافت از مشتری`,
          amount,
        });
        break;
      }
      case 'CUSTOMER_PAYMENT': {
        if (!input.customerId) return null;
        const cashDelta = -amount;
        customers = deps.patchCustomerBalances(
          customers,
          input.customerId,
          input.company,
          '',
          0,
          cashDelta,
          input.date
        );
        customerLedgers = deps.appendCustomerLedger(customerLedgers, input.customerId, {
          dateJalali: jalaliFromIso(input.date),
          dateGregorian: input.date,
          party: input.customerName || '',
          details: input.description || `پرداخت به مشتری ${amount}`,
          product: '',
          qty: 0,
          unitPrice: 0,
          loading: 0,
          totalPrice: amount,
          receipt: 0,
          warehouse: '',
          notes: txn.transactionNumber,
          company: input.company,
          txnType: 'payment',
          goodsDelta: 0,
          cashDelta,
          transactionId: id,
          transactionNumber: txn.transactionNumber,
        });
        pushJournal({
          giver: paymentLines[0]?.accountLabel || 'صندوق',
          receiver: input.customerName || 'مشتری',
          details: input.description || `پرداخت به مشتری`,
          amount,
        });
        break;
      }
      case 'SUPPLIER_PAYMENT':
      case 'CONTRACT_PAYMENT':
      case 'SUPPLIER_RECEIPT': {
        if (!input.supplierId && !input.contractId) return null;
        const supplierId = input.supplierId;
        const isPayment = input.type !== 'SUPPLIER_RECEIPT';
        const credit = isPayment ? amount : 0;
        const debit = isPayment ? 0 : amount;
        if (supplierId) {
          const prevRows = supplierLedgers[supplierId] ?? [];
          const prevBal = lastSupplierBalance(prevRows);
          const nextBal = prevBal + credit - debit;
          const row: SupplierLedgerRow = {
            id: prevRows.reduce((m, r) => Math.max(m, r.id), 0) + 1,
            date: input.date,
            dateJalali: jalaliFromIso(input.date),
            type: input.type,
            ref: docSeq.number,
            transactionId: id,
            transactionNumber: txn.transactionNumber,
            details: input.description || meta.fa,
            debit,
            credit,
            balance: nextBal,
            currency: input.currency || 'USD',
            company: input.company,
            contractId: input.contractId,
            contractNumber: input.contractNumber,
          };
          supplierLedgers[supplierId] = [...prevRows, row];
          suppliers = suppliers.map((s) =>
            s.id === supplierId
              ? {
                  ...s,
                  cashBalance: s.cashBalance + credit - debit,
                  lastTxn: input.date,
                }
              : s
          );
        }
        const allocLines =
          allocations.length > 0
            ? allocations
            : input.contractId && isPayment && amount > 0
              ? [
                  {
                    id: 1,
                    contractId: input.contractId,
                    contractNumber: input.contractNumber,
                    amount,
                    isOnAccount: false,
                    kind: 'contract' as const,
                  },
                ]
              : [];
        const affectedContractIds: number[] = [];
        for (const a of allocLines) {
          const kind =
            a.kind ||
            (a.isOnAccount ? 'on_account' : a.invoiceId ? 'invoice' : a.contractId ? 'contract' : 'on_account');

          if (kind === 'invoice' && a.invoiceId) {
            purchaseInvoices = purchaseInvoices.map((inv) => {
              if (inv.id !== a.invoiceId) return inv;
              const paid = (Number(inv.paid) || 0) + (isPayment ? a.amount : -a.amount);
              const nextPaid = Math.max(0, paid);
              if (inv.contractId) affectedContractIds.push(inv.contractId);
              return {
                ...inv,
                paid: nextPaid,
                balance: Math.max(0, (Number(inv.amount) || 0) - nextPaid),
              };
            });
            continue;
          }

          if ((kind === 'contract' || kind === 'advance') && a.contractId && !a.isOnAccount) {
            affectedContractIds.push(a.contractId);
            if (isPayment) {
              const payId = deps.nextId(contractPayments);
              contractPayments = [
                {
                  id: payId,
                  contractId: a.contractId,
                  contractNumber: a.contractNumber || '',
                  dateIso: input.date,
                  amount: a.amount,
                  company: input.company,
                  notes: `${txn.transactionNumber}${kind === 'advance' ? ' · advance' : ''}`,
                  method: paymentLines[0]?.method || 'cash',
                  transactionId: id,
                },
                ...contractPayments,
              ];
            }
          }
          // on_account: ledger credit only (already posted above) — no contract bump
        }
        // Rebuild projections after all allocation lines (prevents double-count)
        if (isPayment && affectedContractIds.length) {
          const withTxn = [txn, ...state.businessTransactions];
          contracts = rebuildContractProjections(
            contracts,
            purchaseInvoices,
            withTxn,
            affectedContractIds
          );
        }
        pushJournal({
          giver: isPayment
            ? paymentLines[0]?.accountLabel || 'صندوق'
            : input.supplierName || 'تأمین‌کننده',
          receiver: isPayment
            ? input.supplierName || input.contractNumber || 'تأمین‌کننده'
            : paymentLines[0]?.accountLabel || 'صندوق',
          details: input.description || meta.fa,
          amount,
        });
        break;
      }
      case 'SUPPLIER_INVOICE':
      case 'PURCHASE_INVOICE':
      case 'COMPANY_PURCHASE':
      case 'SUPPLIER_PURCHASE': {
        if (!input.supplierId) return null;
        const prevRows = supplierLedgers[input.supplierId] ?? [];
        const prevBal = lastSupplierBalance(prevRows);
        const nextBal = prevBal - amount; // purchase increases payable (debit convention in our credit-payment model → balance down = more owed)
        const row: SupplierLedgerRow = {
          id: prevRows.reduce((m, r) => Math.max(m, r.id), 0) + 1,
          date: input.date,
          dateJalali: jalaliFromIso(input.date),
          type: input.type,
          ref: docSeq.number,
          transactionId: id,
          transactionNumber: txn.transactionNumber,
          details: input.description || meta.fa,
          debit: amount,
          credit: 0,
          balance: nextBal,
          currency: input.currency || 'USD',
          company: input.company,
          contractId: input.contractId,
          contractNumber: input.contractNumber,
        };
        supplierLedgers[input.supplierId] = [...prevRows, row];
        suppliers = suppliers.map((s) =>
          s.id === input.supplierId
            ? { ...s, cashBalance: nextBal, lastTxn: input.date }
            : s
        );
        pushJournal({
          giver: input.supplierName || 'تأمین‌کننده',
          receiver: 'AP',
          details: input.description || meta.fa,
          amount,
          qty: input.qty,
          unit: input.unit,
        });
        break;
      }
      case 'GENERAL_JOURNAL':
      case 'EXPENSE':
      case 'INCOME':
      case 'CASH_TRANSFER':
      case 'BANK_TRANSFER': {
        pushJournal({
          giver: input.meta?.giver ? String(input.meta.giver) : paymentLines[0]?.accountLabel || '',
          receiver: input.meta?.receiver ? String(input.meta.receiver) : input.customerName || input.supplierName || '',
          details: input.description || meta.fa,
          amount,
          qty: input.qty,
        });
        break;
      }
      default: {
        // Domain-heavy types (sale/delivery/transfer) still create the TXN shell + journal mirror;
        // callers may also run domain ops and attach sourceEntityId afterwards.
        pushJournal({
          giver: input.customerName || input.supplierName || '',
          receiver: input.warehouseName || paymentLines[0]?.accountLabel || '',
          details: input.description || meta.fa,
          amount,
          qty: input.qty,
          unit: input.unit,
        });
      }
    }
  }

  lists = { ...lists, journal: journalRows };

  const auditId = deps.nextId(state.auditLog);
  const auditLog = [
    {
      id: auditId,
      action: status === 'posted' ? 'create' : 'create',
      entityType: 'business_transaction',
      entityId: id,
      entityName: txn.transactionNumber,
      newValue: JSON.stringify({ type: input.type, amount, status }),
      userName: input.createdBy || 'system',
      userEmail: '',
      date: input.date,
      company: input.company,
    },
    ...state.auditLog,
  ].slice(0, 2000);

  deps.set({
    businessTransactions: [txn, ...state.businessTransactions],
    documentSequences: sequences,
    customers,
    customerLedgers,
    suppliers,
    supplierLedgers,
    lists,
    contractPayments,
    contracts,
    purchaseInvoices,
    auditLog,
  });

  return txn;
}

export function reverseBusinessTransaction(
  deps: EngineDeps,
  transactionId: number,
  by = 'system'
): BusinessTransaction | null {
  const state = deps.get();
  const original = state.businessTransactions.find((t) => t.id === transactionId);
  if (!original || original.status !== 'posted') return null;
  if (original.reversedTransactionId) return null;

  // Unwind invoice settlements + remove contract payment rows before cash reverse
  let purchaseInvoices = [...(state.purchaseInvoices ?? [])];
  let contractPayments = [...state.contractPayments];
  const affectedContractIds: number[] = [];

  if (
    original.transactionType === 'SUPPLIER_PAYMENT' ||
    original.transactionType === 'CONTRACT_PAYMENT'
  ) {
    for (const a of original.allocations || []) {
      const kind =
        a.kind ||
        (a.isOnAccount ? 'on_account' : a.invoiceId ? 'invoice' : a.contractId ? 'contract' : 'on_account');
      if (kind === 'invoice' && a.invoiceId) {
        purchaseInvoices = purchaseInvoices.map((inv) => {
          if (inv.id !== a.invoiceId) return inv;
          const paid = Math.max(0, (Number(inv.paid) || 0) - a.amount);
          if (inv.contractId) affectedContractIds.push(inv.contractId);
          return {
            ...inv,
            paid,
            balance: Math.max(0, (Number(inv.amount) || 0) - paid),
          };
        });
      } else if ((kind === 'contract' || kind === 'advance') && a.contractId) {
        affectedContractIds.push(a.contractId);
      }
    }
    contractPayments = contractPayments.filter((p) => Number(p.transactionId) !== original.id);
  }

  const reverseType = original.transactionType;
  let type: TransactionType = 'GENERAL_JOURNAL';
  if (reverseType === 'CUSTOMER_RECEIPT') type = 'CUSTOMER_PAYMENT';
  else if (reverseType === 'CUSTOMER_PAYMENT') type = 'CUSTOMER_RECEIPT';
  else if (reverseType === 'SUPPLIER_PAYMENT' || reverseType === 'CONTRACT_PAYMENT') {
    type = 'SUPPLIER_RECEIPT';
  } else type = 'GENERAL_JOURNAL';

  // Persist unwind first so reverse cash txn sees updated invoices
  deps.set({ purchaseInvoices, contractPayments });

  const reversed = createBusinessTransaction(deps, {
    type,
    company: original.company,
    date: todayIso(),
    amount: original.amount,
    currency: original.currency,
    customerId: original.customerId,
    customerName: original.customerName,
    supplierId: original.supplierId,
    supplierName: original.supplierName,
    contractId: original.contractId,
    contractNumber: original.contractNumber,
    description: `Reverse of ${original.transactionNumber}`,
    cashAccountLabel: original.paymentLines[0]?.accountLabel,
    createdBy: by,
    sourceModule: 'reversal',
    idempotencyKey: `rev:${original.transactionNumber}`,
    autoPost: true,
    // No allocations — invoice unwind already done; avoid double settlement
    allocations: [],
    meta: { reverseOf: original.id, skipAllocation: true },
  });
  if (!reversed) return null;

  const after = deps.get();
  // Mark original reversed and exclude it from paid rebuild
  const businessTransactions = after.businessTransactions.map((t) =>
    t.id === original.id
      ? {
          ...t,
          status: 'reversed' as const,
          reversedTransactionId: reversed.id,
          updatedAt: new Date().toISOString(),
        }
      : t
  );

  const contracts = rebuildContractProjections(
    after.contracts,
    after.purchaseInvoices,
    businessTransactions,
    affectedContractIds.length
      ? affectedContractIds
      : after.contracts.map((c) => c.id)
  );

  deps.set({ businessTransactions, contracts });
  return reversed;
}

/**
 * Allocate remaining on_account / unallocated / advance amount of an existing payment
 * to invoices/contracts — does NOT create a new payment or cash movement.
 */
export function allocateExistingPayment(
  deps: EngineDeps,
  transactionId: number,
  newAllocations: Array<Omit<TransactionAllocationLine, 'id'>>,
  options?: { replaceOnAccount?: boolean; consumeAdvance?: boolean }
): BusinessTransaction | null {
  const state = deps.get();
  const original = state.businessTransactions.find((t) => t.id === transactionId);
  if (!original || original.status !== 'posted') return null;
  if (
    original.transactionType !== 'SUPPLIER_PAYMENT' &&
    original.transactionType !== 'CONTRACT_PAYMENT'
  ) {
    return null;
  }

  const existing = original.allocations || [];
  const softKinds = (a: TransactionAllocationLine) => {
    const k =
      a.kind ||
      (a.isOnAccount ? 'on_account' : a.invoiceId ? 'invoice' : a.contractId ? 'contract' : 'on_account');
    if (k === 'on_account' || a.isOnAccount) return true;
    if (options?.consumeAdvance !== false && k === 'advance') return true;
    return false;
  };
  const softTotal = existing.filter(softKinds).reduce((s, a) => s + a.amount, 0);
  const allocatedHard = existing.filter((a) => !softKinds(a)).reduce((s, a) => s + a.amount, 0);
  const available =
    softTotal > 0 ? softTotal : Math.max(0, original.amount - allocatedHard);
  const requestTotal = newAllocations.reduce((s, a) => s + (Number(a.amount) || 0), 0);
  if (requestTotal > available + 0.01) return null;

  let purchaseInvoices = [...(state.purchaseInvoices ?? [])];
  let contractPayments = [...state.contractPayments];
  const affectedContractIds: number[] = [];

  for (const a of newAllocations) {
    const kind =
      a.kind ||
      (a.isOnAccount ? 'on_account' : a.invoiceId ? 'invoice' : a.contractId ? 'contract' : 'on_account');
    if (kind === 'invoice' && a.invoiceId) {
      purchaseInvoices = purchaseInvoices.map((inv) => {
        if (inv.id !== a.invoiceId) return inv;
        const paid = (Number(inv.paid) || 0) + a.amount;
        if (inv.contractId) affectedContractIds.push(inv.contractId);
        return {
          ...inv,
          paid,
          balance: Math.max(0, (Number(inv.amount) || 0) - paid),
        };
      });
    } else if ((kind === 'contract' || kind === 'advance') && a.contractId) {
      affectedContractIds.push(a.contractId);
      const payId = deps.nextId(contractPayments);
      contractPayments = [
        {
          id: payId,
          contractId: a.contractId,
          contractNumber: a.contractNumber || '',
          dateIso: original.transactionDate,
          amount: a.amount,
          company: original.company,
          notes: `${original.transactionNumber} · allocate`,
          method: original.paymentLines[0]?.method || 'cash',
          transactionId: original.id,
        },
        ...contractPayments,
      ];
    }
  }

  // Also drop contractPayments linked to consumed advance lines
  const consumedAdvanceContractIds = existing
    .filter(softKinds)
    .filter((a) => {
      const k = a.kind || (a.isOnAccount ? 'on_account' : 'advance');
      return k === 'advance' && a.contractId;
    })
    .map((a) => a.contractId as number);

  let kept = existing;
  if (options?.replaceOnAccount !== false) {
    let left = requestTotal;
    kept = [];
    for (const a of existing) {
      if (softKinds(a)) {
        if (left >= a.amount - 0.001) {
          left -= a.amount;
          if (a.contractId) affectedContractIds.push(a.contractId);
          continue;
        }
        if (left > 0.01) {
          kept.push({ ...a, amount: Math.round((a.amount - left) * 100) / 100 });
          left = 0;
        } else {
          kept.push(a);
        }
      } else {
        kept.push(a);
      }
    }
  }

  if (consumedAdvanceContractIds.length) {
    contractPayments = contractPayments.filter(
      (p) =>
        !(
          Number(p.transactionId) === original.id &&
          consumedAdvanceContractIds.includes(Number(p.contractId))
        )
    );
  }

  const startId = kept.reduce((m, a) => Math.max(m, a.id), 0) + 1;
  const appended: TransactionAllocationLine[] = newAllocations.map((a, i) => ({
    ...a,
    id: startId + i,
    isOnAccount: a.isOnAccount ?? a.kind === 'on_account',
  }));
  const nextAllocations = [...kept, ...appended];

  const businessTransactions = state.businessTransactions.map((t) =>
    t.id === original.id
      ? { ...t, allocations: nextAllocations, updatedAt: new Date().toISOString() }
      : t
  );

  const contracts = rebuildContractProjections(
    state.contracts,
    purchaseInvoices,
    businessTransactions,
    affectedContractIds
  );

  deps.set({
    businessTransactions,
    purchaseInvoices,
    contractPayments,
    contracts,
  });

  return businessTransactions.find((t) => t.id === original.id) || null;
}
