'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CrudRow } from '@/components/shared/crud-page';
import type {
  CompanyKey,
  ContractRecord,
  CustomerLedgerRow,
  CustomerRecord,
  RepresentativeRecord,
  SupplierRecord,
} from '@/lib/demo-data';
import { emptyGoods } from '@/lib/demo-data';
import { buildAfghanDemoSeed, shouldApplyDemoSeed } from '@/lib/demo-data/afghan-seed';
import {
  pgBankToOpsRow,
  pgCustomerToRecord,
  pgExchangeHouseToOpsRow,
  pgProductToCrudRow,
  pgSupplierToRecord,
  pgWarehouseToEntity,
} from '@/lib/master-data-mappers';
import type {
  CompanyPurchase,
  PurchaseInvoice,
  PurchaseOrder,
  PurchaseStatus,
} from '@/lib/purchase-flow';
import type { SaleDelivery, SaleOrder, SalesInvoice } from '@/lib/sales-flow';
import {
  canDeliverQty,
  canSellQty,
  deriveSaleStatus,
  lotAvailable,
  saleRemaining,
} from '@/lib/sales-flow';
import type { WarehouseTransfer, TransferStatus } from '@/lib/warehouse-transfer';
import type { AttachmentRecord, AuditEntry, ApprovalRequest } from '@/lib/enterprise-docs';
import type { PortEntity, StockLot, WarehouseEntity } from '@/lib/stock-lots';
import { todayIso } from '@/lib/purchase-flow';
import type { CustomerGoodsLot, GoodsResale } from '@/lib/customer-resale';
import { jalaliFromIso, lastLedgerBalances } from '@/lib/customer-resale';
import type { ExpenseAccount, ExpenseEntry } from '@/lib/expense-ledger';
import type { StorageCashEntry, StorageGoodsMove, WagonRentStay } from '@/lib/storage-ledger';
import { accrueWagonRent, wagonRentDetails } from '@/lib/storage-ledger';
import { emptyMarks, nextJournalBookNumber } from '@/lib/journal';
import {
  canAddPartyToContract,
  isContractOpenForExpenses,
  isPartyOpenForExpenses,
} from '@/lib/permissions';
import { partyHasOpenStock, partyPatchAfterLoad, partyPatchAfterUnload } from '@/lib/party-storage';
import {
  appendWagonTimeline,
  applyEtaDelay,
  emptyWagon,
  type WagonEntity,
} from '@/lib/wagons';
import {
  derivePartyStatus,
  normalizeWagonStatus,
  shortagePct,
  type WagonStatus,
} from '@/lib/ops-lifecycle';
import { canStartUnload, isWagonAlreadyUnloaded, assertWagonTransition } from '@/lib/wagon-lifecycle';
import {
  formatJalali,
  formatJalaliWeekday,
  gregorianFromIso,
  parseIsoDate,
} from '@/lib/date-utils';
import type { CashDrawerSource, ExchangeTxn, ExchangeTxnKind } from '@/lib/exchange-ledger';
import {
  formatTxnDates,
  nextRemittanceNo,
  nextTxnNumber,
} from '@/lib/exchange-ledger';
import {
  wouldDuplicateContractPurchase,
  recalculateContractFinancialStatus as recalcContractFin,
  type PurchaseKind,
} from '@/lib/purchase-architecture';
import type { ContractPayment } from '@/lib/contract-payments';
import { amountFromPercent, contractValue } from '@/lib/contract-payments';
import {
  createBusinessTransaction as engineCreate,
  reverseBusinessTransaction as engineReverse,
  allocateExistingPayment as engineAllocateExisting,
  type BusinessTransaction,
  type CreateTxnInput,
  type EngineDeps,
  type EngineStateSlice,
  type SupplierLedgerRow,
  type TransactionAllocationLine,
} from '@/lib/transactions';
import {
  rebuildCustomerBalancesFromLedger,
  rebuildSupplierBalancesFromLedger,
} from '@/lib/transactions/balances';

export type OpsRow = Record<string, unknown> & {
  id: number;
};

type PurchaseOrderInput = Omit<PurchaseOrder, 'id' | 'code' | 'amount' | 'status' | 'chainRef' | 'purchaseKind'> & {
  status?: PurchaseStatus;
  chainRef?: string;
  purchaseKind?: PurchaseKind;
};

type CompanyPurchaseInput = {
  purchaseOrderId: number;
  date: string;
  qty: number;
  freight: number;
  otherCosts: number;
  paid: number;
  location: string;
  contract: string;
  notes: string;
  warehouseId?: number;
  receivedQty?: number;
  rejectedQty?: number;
  createStock?: boolean;
};

type InvoicePatch = Partial<
  Pick<PurchaseInvoice, 'code' | 'dueDate' | 'paid' | 'notes' | 'status' | 'date' | 'amount'>
>;

type SellToCustomerInput = {
  customerId: number;
  productCode: string;
  productName: string;
  unit: string;
  qty: number;
  unitPrice: number;
  date: string;
  company: CompanyKey;
  details?: string;
  warehouse?: string;
  notes?: string;
  stockLotId?: number;
};

type ResellFromCustomerInput = {
  sourceLotId: number;
  targetCustomerId: number;
  qty: number;
  resaleUnitPrice: number;
  date: string;
  details?: string;
  notes?: string;
};

type CustomerCashTxnInput = {
  customerId: number;
  company: CompanyKey;
  amount: number;
  txnType: 'receipt' | 'payment';
  date: string;
  details?: string;
  notes?: string;
};

type ExpenseAccountInput = Omit<ExpenseAccount, 'id'>;
type ExpenseEntryInput = Omit<ExpenseEntry, 'id'>;

type OpsState = {
  contracts: ContractRecord[];
  customers: CustomerRecord[];
  suppliers: SupplierRecord[];
  representatives: RepresentativeRecord[];
  lists: Record<string, OpsRow[]>;
  crud: Record<string, CrudRow[]>;
  purchaseOrders: PurchaseOrder[];
  purchaseInvoices: PurchaseInvoice[];
  companyPurchases: CompanyPurchase[];
  saleOrders: SaleOrder[];
  saleDeliveries: SaleDelivery[];
  salesInvoices: SalesInvoice[];
  warehouseTransfers: WarehouseTransfer[];
  attachments: AttachmentRecord[];
  auditLog: AuditEntry[];
  approvals: ApprovalRequest[];
  warehouseEntities: WarehouseEntity[];
  ports: PortEntity[];
  stockLots: StockLot[];
  wagons: WagonEntity[];
  customerLedgers: Record<number, CustomerLedgerRow[]>;
  customerGoodsLots: CustomerGoodsLot[];
  goodsResales: GoodsResale[];
  expenseAccounts: ExpenseAccount[];
  expenseEntries: ExpenseEntry[];
  storageCashEntries: StorageCashEntry[];
  storageGoodsMoves: StorageGoodsMove[];
  wagonRentStays: WagonRentStay[];
  exchangeTxns: ExchangeTxn[];
  contractPayments: ContractPayment[];
  businessTransactions: BusinessTransaction[];
  documentSequences: Record<string, number>;
  supplierLedgers: Record<number, SupplierLedgerRow[]>;
  createBusinessTransaction: (input: CreateTxnInput) => BusinessTransaction | null;
  reverseBusinessTransaction: (transactionId: number, by?: string) => BusinessTransaction | null;
  allocateExistingPayment: (
    transactionId: number,
    allocations: Array<Omit<TransactionAllocationLine, 'id'>>,
    options?: { replaceOnAccount?: boolean }
  ) => BusinessTransaction | null;
  recalculateContractFinancialStatus: (contractId: number) => void;
  rebuildBalancesFromLedgers: () => void;
  addContract: (input: Omit<ContractRecord, 'id'>) => ContractRecord;
  updateContract: (id: number, patch: Partial<ContractRecord>) => void;
  removeContract: (id: number) => void;
  addContractPayment: (input: {
    contractId: number;
    dateIso: string;
    amount?: number;
    percent?: number;
    method?: string;
    notes?: string;
  }) => ContractPayment | null;
  removeContractPayment: (id: number) => void;
  addWagon: (input: Omit<WagonEntity, 'id' | 'timeline' | 'createdAt' | 'updatedAt'> & {
    timeline?: WagonEntity['timeline'];
  }) => WagonEntity | null;
  updateWagon: (id: number, patch: Partial<WagonEntity>) => void;
  removeWagon: (id: number) => void;
  setWagonStatus: (id: number, status: WagonStatus, note?: string, at?: string) => void;
  unloadWagon: (input: {
    wagonId: number;
    unloadedWeight: number;
    warehouseId: number;
    date: string;
    wasteWeight?: number;
    notes?: string;
    documentRef?: string;
  }) => { wagon: WagonEntity; lot: StockLot; shortage: number; shortagePct: number } | null;
  syncPartyStatusFromWagons: (partyId: number) => void;
  setCustomers: (rows: CustomerRecord[]) => void;
  cacheCustomersFromApi: (rows: Record<string, unknown>[]) => void;
  cacheSuppliersFromApi: (rows: Record<string, unknown>[]) => void;
  cacheWarehousesFromApi: (rows: Record<string, unknown>[], companyKey: CompanyKey) => void;
  cacheBanksFromApi: (rows: Record<string, unknown>[], companyKey: CompanyKey) => void;
  cacheExchangeHousesFromApi: (rows: Record<string, unknown>[]) => void;
  cacheProductsFromApi: (rows: Record<string, unknown>[]) => void;
  hydrateMasterDataCache: (payload: {
    customers?: Record<string, unknown>[];
    suppliers?: Record<string, unknown>[];
    products?: Record<string, unknown>[];
    warehouses?: Record<string, unknown>[];
    banks?: Record<string, unknown>[];
    exchangeHouses?: Record<string, unknown>[];
    companyKey: CompanyKey;
  }) => void;
  setSuppliers: (rows: SupplierRecord[]) => void;
  setRepresentatives: (rows: RepresentativeRecord[]) => void;
  getList: (key: string) => OpsRow[];
  setList: (key: string, rows: OpsRow[]) => void;
  addToList: (key: string, row: Omit<OpsRow, 'id'> & { id?: number }) => OpsRow;
  updateInList: (key: string, id: number, patch: Record<string, unknown>) => void;
  removeFromList: (key: string, id: number) => void;
  addExchangeTxn: (input: {
    houseId: number;
    dateIso: string;
    kind: ExchangeTxnKind;
    received?: number;
    paid?: number;
    remittanceNo?: string;
    details?: string;
    counterparty?: string;
    currency?: string;
    drawerSource?: CashDrawerSource;
    drawerSourceHouseId?: number;
    drawerSourceLabel?: string;
    purchaseRef?: string;
    rate?: number;
    commission?: number;
    principalAmount?: number;
    convertedAmount?: number;
    company: CompanyKey;
    notes?: string;
  }) => ExchangeTxn | null;
  getExchangeTxns: (houseId: number) => ExchangeTxn[];
  getCrud: (key: string) => CrudRow[] | undefined;
  setCrud: (key: string, rows: CrudRow[]) => void;
  addPurchaseOrder: (input: PurchaseOrderInput) => PurchaseOrder | null;
  setPurchaseOrderStatus: (id: number, status: PurchaseStatus) => void;
  createCompanyPurchaseFromOrder: (input: CompanyPurchaseInput) => CompanyPurchase | null;
  createPurchaseInvoiceFromCompanyPurchase: (companyPurchaseId: number, opts?: {
    code?: string;
    dueDate?: string;
    notes?: string;
  }) => PurchaseInvoice | null;
  createSupplierInvoice: (input: {
    supplierId: number;
    supplierName: string;
    company: CompanyKey;
    amount: number;
    qty?: number;
    product?: string;
    date: string;
    dueDate?: string;
    code?: string;
    notes?: string;
    contractId?: number;
    contractNumber?: string;
    partyId?: number;
    partyNumber?: string;
    purchaseOrderId?: number;
    goodsReceiptId?: number;
    currency?: string;
  }) => PurchaseInvoice | null;
  updatePurchaseInvoice: (id: number, patch: InvoicePatch) => void;
  addSaleOrder: (input: Omit<SaleOrder, 'id' | 'code' | 'amount' | 'deliveredQty' | 'status' | 'chainRef'> & {
    status?: SaleOrder['status'];
    code?: string;
  }) => SaleOrder | null;
  confirmSaleOrder: (id: number) => boolean;
  postSalesInvoiceForSale: (saleOrderId: number) => SalesInvoice | null;
  cancelSaleOrder: (id: number) => boolean;
  addSaleDelivery: (input: {
    saleOrderId: number;
    qty: number;
    date: string;
    vehicle?: string;
    notes?: string;
  }) => SaleDelivery | null;
  addWarehouseTransfer: (input: Omit<WarehouseTransfer, 'id' | 'code' | 'status'> & {
    status?: TransferStatus;
  }) => WarehouseTransfer | null;
  setWarehouseTransferStatus: (id: number, status: TransferStatus, by?: string) => boolean;
  addAttachment: (input: Omit<AttachmentRecord, 'id'>) => AttachmentRecord;
  pushAudit: (input: Omit<AuditEntry, 'id'>) => void;
  requestApproval: (input: Omit<ApprovalRequest, 'id' | 'status' | 'requestedAt'> & {
    requestedAt?: string;
  }) => ApprovalRequest;
  decideApproval: (id: number, decision: 'approved' | 'rejected', by: string) => boolean;
  addWarehouse: (input: Omit<WarehouseEntity, 'id'>) => WarehouseEntity;
  updateWarehouse: (id: number, patch: Partial<WarehouseEntity>) => void;
  removeWarehouse: (id: number) => void;
  addPort: (input: Omit<PortEntity, 'id'>) => PortEntity;
  updatePort: (id: number, patch: Partial<PortEntity>) => void;
  removePort: (id: number) => void;
  receiveToWarehouse: (input: {
    warehouseId: number;
    productCode: string;
    productName: string;
    unit: string;
    qty: number;
    unitPrice?: number;
    landedCostPerUnit?: number;
    contractId: number;
    contractNumber: string;
    partyId?: number;
    partyNumber?: string;
    wagonId?: number;
    wagonNumber?: string;
    supplierName: string;
    company: CompanyKey;
    notes?: string;
  }) => StockLot | null;
  sellFromLot: (lotId: number, qty: number) => boolean;
  sellToCustomer: (input: SellToCustomerInput) => CustomerGoodsLot | null;
  resellFromCustomer: (input: ResellFromCustomerInput) => GoodsResale | null;
  recordCustomerCashTxn: (input: CustomerCashTxnInput) => boolean;
  addExpenseAccount: (input: ExpenseAccountInput) => ExpenseAccount;
  addExpenseEntry: (input: ExpenseEntryInput) => ExpenseEntry | null;
  removeExpenseEntry: (id: number) => void;
  addStorageCashEntry: (input: Omit<StorageCashEntry, 'id'>) => StorageCashEntry;
  addStorageGoodsMove: (input: Omit<StorageGoodsMove, 'id'> & { stockLotId?: number }) => StorageGoodsMove | null;
  addWagonRentStay: (input: Omit<WagonRentStay, 'id' | 'status' | 'settledEntryId'>) => WagonRentStay;
  settleWagonRent: (stayId: number, rentEndDate?: string) => StorageCashEntry | null;
  setPartyStatus: (partyId: number, status: string) => void;
  setStockLotStatus: (lotId: number, status: StockLot['status']) => void;
};

export function nextId(rows: Array<{ id?: number }>) {
  return rows.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
}

function pad(n: number) {
  return String(n).padStart(4, '0');
}

function makeJournalRow(
  lists: Record<string, OpsRow[]>,
  input: {
    dateIso: string;
    giver?: string;
    receiver?: string;
    details: string;
    amount?: number;
    qty?: number;
    unit?: string;
    opType: string;
    company: CompanyKey;
    links?: Record<string, number | boolean>;
  }
): OpsRow {
  const prev = lists.journal ?? [];
  const when = parseIsoDate(input.dateIso || todayIso());
  const dateJalali = formatJalali(when);
  const sameDay = prev.filter((r) => String(r.dateJalali || '') === dateJalali);
  const number = String(sameDay[0]?.number || nextJournalBookNumber(prev));
  return {
    id: nextId(prev),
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
    lineOrder: (sameDay.length + 1) * 10,
    links: input.links,
    marks: emptyMarks(),
  };
}

function patchPartyRow(
  parties: OpsRow[],
  partyId: number,
  patchFn: (raw: Record<string, unknown>) => Record<string, unknown>
): OpsRow[] {
  return parties.map((p) => {
    if (Number(p.id) !== partyId) return p;
    return { ...p, ...patchFn(p as Record<string, unknown>) } as OpsRow;
  });
}

function afterLotDepleted(
  parties: OpsRow[],
  stockLots: StockLot[],
  partyId?: number
): OpsRow[] {
  if (!partyId) return parties;
  if (partyHasOpenStock(partyId, stockLots)) return parties;
  return patchPartyRow(parties, partyId, () => ({ status: 'inactive' }));
}

function recalcSupplier(
  suppliers: SupplierRecord[],
  invoices: PurchaseInvoice[],
  purchases: CompanyPurchase[],
  supplierId: number
): SupplierRecord[] {
  const openInvoices = invoices.filter(
    (i) => i.supplierId === supplierId && i.status !== 'cancelled'
  );
  const openPurchases = purchases.filter(
    (p) => p.supplierId === supplierId && p.status !== 'cancelled'
  );
  const cashBalance = -openInvoices.reduce((sum, i) => sum + i.balance, 0);
  const goods: Record<string, number> = {};
  for (const p of openPurchases) {
    if (!p.productCode) continue;
    goods[p.productCode] = (goods[p.productCode] ?? 0) + p.qty;
  }
  const dates = [...openPurchases, ...openInvoices]
    .map((x) => x.date)
    .filter(Boolean)
    .sort();
  const lastTxn = dates.at(-1) ?? '-';
  return suppliers.map((s) =>
    s.id === supplierId ? { ...s, cashBalance, goods, lastTxn } : s
  );
}

function patchCustomerBalances(
  customers: CustomerRecord[],
  customerId: number,
  company: CompanyKey,
  productCode: string,
  qtyDelta: number,
  cashDelta: number,
  lastTxn: string
): CustomerRecord[] {
  return customers.map((c) => {
    if (c.id !== customerId) return c;
    const current = c.companies[company];
    const goods = { ...(current.goods ?? emptyGoods()) };
    if (productCode && qtyDelta) {
      goods[productCode] = (goods[productCode] ?? 0) + qtyDelta;
    }
    return {
      ...c,
      lastTxn,
      companies: {
        ...c.companies,
        [company]: {
          cashBalance: current.cashBalance + cashDelta,
          goods,
        },
      },
    };
  });
}

function appendCustomerLedger(
  ledgers: Record<number, CustomerLedgerRow[]>,
  customerId: number,
  row: Omit<CustomerLedgerRow, 'id' | 'goodsBalance' | 'cashBalance'> & {
    goodsDelta: number;
    cashDelta: number;
  }
): Record<number, CustomerLedgerRow[]> {
  const prev = ledgers[customerId] ?? [];
  const last = lastLedgerBalances(prev);
  const { goodsDelta, cashDelta, ...rest } = row;
  const next: CustomerLedgerRow = {
    ...rest,
    id: nextId(prev),
    goodsBalance: last.goodsBalance + goodsDelta,
    cashBalance: last.cashBalance + cashDelta,
  };
  return { ...ledgers, [customerId]: [...prev, next] };
}

function txnKindFallback(kind: ExchangeTxnKind) {
  const map: Record<ExchangeTxnKind, string> = {
    remittance_in: 'حواله ورودی',
    remittance_out: 'حواله خروجی',
    cash_withdrawal: 'برداشت نقدی',
  };
  return map[kind];
}

function makeEngineDeps(
  get: () => OpsState,
  set: (
    partial: Partial<OpsState> | ((s: OpsState) => Partial<OpsState>)
  ) => void
): EngineDeps {
  return {
    nextId,
    get: () => get() as unknown as EngineStateSlice,
    set: (partial) => {
      if (typeof partial === 'function') {
        set((s) => partial(s as unknown as EngineStateSlice) as Partial<OpsState>);
      } else {
        set(partial as Partial<OpsState>);
      }
    },
    patchCustomerBalances: (customers, customerId, company, productCode, goodsDelta, cashDelta, date) =>
      patchCustomerBalances(
        customers as CustomerRecord[],
        customerId,
        company,
        productCode,
        goodsDelta,
        cashDelta,
        date
      ),
    appendCustomerLedger: (ledgers, customerId, row) =>
      appendCustomerLedger(
        ledgers as Record<number, CustomerLedgerRow[]>,
        customerId,
        row as Parameters<typeof appendCustomerLedger>[2]
      ) as EngineStateSlice['customerLedgers'],
  };
}

export const useOpsStore = create<OpsState>()(
  persist(
    (set, get) => ({
      contracts: [],
      customers: [],
      suppliers: [],
      representatives: [],
      lists: {},
      crud: {},
      purchaseOrders: [],
      purchaseInvoices: [],
      companyPurchases: [],
      saleOrders: [],
      saleDeliveries: [],
      salesInvoices: [],
      warehouseTransfers: [],
      attachments: [],
      auditLog: [],
      approvals: [],
      warehouseEntities: [],
      ports: [],
      stockLots: [],
      wagons: [],
      customerLedgers: {},
      customerGoodsLots: [],
      goodsResales: [],
      expenseAccounts: [],
      expenseEntries: [],
      storageCashEntries: [],
      storageGoodsMoves: [],
      wagonRentStays: [],
      exchangeTxns: [],
      contractPayments: [],
      businessTransactions: [],
      documentSequences: {},
      supplierLedgers: {},
      createBusinessTransaction: (input) => {
        const txn = engineCreate(makeEngineDeps(get, set), input);
        if (txn && input.contractId) {
          get().recalculateContractFinancialStatus(input.contractId);
        }
        if (txn && (input.type === 'SUPPLIER_INVOICE' || input.type === 'PURCHASE_INVOICE')) {
          const inv = get().purchaseInvoices.find((i) => i.transactionId === txn.id);
          if (inv?.contractId) get().recalculateContractFinancialStatus(inv.contractId);
        }
        return txn;
      },
      reverseBusinessTransaction: (transactionId, by) =>
        engineReverse(makeEngineDeps(get, set), transactionId, by),
      allocateExistingPayment: (transactionId, allocations, options) =>
        engineAllocateExisting(makeEngineDeps(get, set), transactionId, allocations, options),
      recalculateContractFinancialStatus: (contractId) => {
        const s = get();
        const contract = s.contracts.find((c) => c.id === contractId);
        if (!contract) return;
        const { paidAmount, financialStatus } = recalcContractFin({
          contract,
          invoices: s.purchaseInvoices,
          businessTransactions: s.businessTransactions,
          expenses: s.expenseEntries,
          unloadedQty: contract.unloaded,
        });
        set({
          contracts: s.contracts.map((c) =>
            c.id === contractId ? { ...c, paidAmount, financialStatus } : c
          ),
        });
      },
      rebuildBalancesFromLedgers: () => {
        const s = get();
        set({
          customers: rebuildCustomerBalancesFromLedger(s.customers, s.customerLedgers),
          suppliers: rebuildSupplierBalancesFromLedger(s.suppliers, s.supplierLedgers),
        });
      },
      addContract: (input) => {
        const row: ContractRecord = {
          ...input,
          id: nextId(get().contracts),
          paidAmount: Number(input.paidAmount || 0),
        };
        set({ contracts: [row, ...get().contracts] });
        return row;
      },
      updateContract: (id, patch) =>
        set({
          contracts: get().contracts.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        }),
      removeContract: (id) =>
        set({
          contracts: get().contracts.filter((c) => c.id !== id),
          contractPayments: get().contractPayments.filter((p) => p.contractId !== id),
        }),
      addContractPayment: (input) => {
        const contract = get().contracts.find((c) => c.id === input.contractId);
        if (!contract) return null;
        const value = contractValue(contract.totalQty, contract.pricePerUnit);
        let amount = Number(input.amount || 0);
        const percent = Number(input.percent || 0);
        if ((!amount || amount <= 0) && percent > 0) {
          amount = amountFromPercent(value, percent);
        }
        if (!amount || amount <= 0) return null;
        const txn = engineCreate(makeEngineDeps(get, set), {
          type: 'CONTRACT_PAYMENT',
          company: contract.company,
          date: input.dateIso,
          amount,
          currency: 'USD',
          supplierId: contract.supplierId || undefined,
          supplierName: contract.supplierName,
          contractId: contract.id,
          contractNumber: contract.number,
          description: input.notes || `پرداخت قرارداد ${contract.number}`,
          cashAccountLabel: 'صندوق اصلی',
          paymentLines: [
            {
              method: (input.method as 'cash' | 'bank' | 'exchange') || 'cash',
              accountLabel: 'صندوق اصلی',
              currency: 'USD',
              amount,
            },
          ],
          allocations: [
            {
              contractId: contract.id,
              contractNumber: contract.number,
              amount,
              isOnAccount: false,
            },
          ],
          sourceModule: 'contracts',
          idempotencyKey: `cp:${contract.id}:${input.dateIso}:${amount}:${input.notes || ''}`,
        });
        if (!txn) return null;
        return (
          get().contractPayments.find((p) => p.transactionId === txn.id) || {
            id: 0,
            contractId: contract.id,
            contractNumber: contract.number,
            dateIso: input.dateIso,
            amount,
            percent: percent || (value > 0 ? Math.round((amount / value) * 1000) / 10 : undefined),
            method: input.method || '',
            notes: input.notes || '',
            company: contract.company,
            transactionId: txn.id,
          }
        );
      },
      removeContractPayment: (id) => {
        const target = get().contractPayments.find((p) => p.id === id);
        if (!target) return;
        const contractPayments = get().contractPayments.filter((p) => p.id !== id);
        const paidAmount = contractPayments
          .filter((p) => p.contractId === target.contractId)
          .reduce((s, p) => s + p.amount, 0);
        set({
          contractPayments,
          contracts: get().contracts.map((c) =>
            c.id === target.contractId ? { ...c, paidAmount } : c
          ),
        });
      },

      addWagon: (input) => {
        const number = String(input.wagonNumber || '').trim();
        if (!number) return null;
        const dup = get().wagons.some(
          (w) => w.wagonNumber.toLowerCase() === number.toLowerCase()
        );
        if (dup) return null;
        if (input.partyId) {
          const partyRaw = (get().lists.parties ?? []).find(
            (p) => Number(p.id) === input.partyId
          );
          if (partyRaw) {
            const contract = get().contracts.find(
              (c) => c.id === Number(partyRaw.contractId)
            );
            if (contract && !canAddPartyToContract(contract.status)) {
              /* still allow wagons on existing parties of closed contracts? no new wagons if cancelled */
              const st = (contract.status || '').toLowerCase();
              if (st === 'cancelled' || st === 'completed') return null;
            }
          }
        }
        const base = emptyWagon({
          ...input,
          wagonNumber: number,
          status: normalizeWagonStatus(input.status),
        });
        const row: WagonEntity = { ...base, id: nextId(get().wagons) };
        set({ wagons: [row, ...get().wagons] });
        if (row.partyId) get().syncPartyStatusFromWagons(row.partyId);
        return row;
      },

      updateWagon: (id, patch) => {
        set({
          wagons: get().wagons.map((w) => {
            if (w.id !== id) return w;
            const next = { ...w, ...patch, updatedAt: todayIso() };
            return applyEtaDelay(next);
          }),
        });
        const w = get().wagons.find((x) => x.id === id);
        if (w?.partyId) get().syncPartyStatusFromWagons(w.partyId);
      },

      removeWagon: (id) => {
        const w = get().wagons.find((x) => x.id === id);
        set({ wagons: get().wagons.filter((x) => x.id !== id) });
        if (w?.partyId) get().syncPartyStatusFromWagons(w.partyId);
      },

      setWagonStatus: (id, status, note, at) => {
        const when = at || todayIso();
        const current = get().wagons.find((w) => w.id === id);
        if (!current) return;
        assertWagonTransition(current.status, status);
        set({
          wagons: get().wagons.map((w) => {
            if (w.id !== id) return w;
            return appendWagonTimeline(w, status, when, note);
          }),
        });
        const w = get().wagons.find((x) => x.id === id);
        if (w?.partyId) get().syncPartyStatusFromWagons(w.partyId);
      },

      unloadWagon: (input) => {
        const wagon = get().wagons.find((w) => w.id === input.wagonId);
        const wh = get().warehouseEntities.find((w) => w.id === input.warehouseId);
        if (!wagon || !wh || input.unloadedWeight <= 0) return null;

        // P0: hard block double unload (status + prior unload marker)
        if (isWagonAlreadyUnloaded(wagon.status) || Number(wagon.unloadedWeight) > 0) {
          throw new Error(
            'واگن قبلاً تخلیه شده است؛ تخلیه مجدد ممنوع است مگر پس از Reverse تراکنش.'
          );
        }
        const unloadGate = canStartUnload(wagon.status);
        if (!unloadGate.ok) throw new Error(unloadGate.error);

        const capacity = Number(wh.capacity) || 0;
        if (capacity > 0) {
          const current = get()
            .stockLots.filter((l) => l.warehouseId === wh.id && l.status === 'active')
            .reduce((s, l) => s + Number(l.qty), 0);
          const next = current + Number(input.unloadedWeight);
          if (next > capacity + 0.0005) {
            throw new Error(
              `ظرفیت انبار پر است: ظرفیت ${capacity}، موجودی ${current}، ورود ${input.unloadedWeight}`
            );
          }
        }

        const origin = Number(wagon.originWeight) || 0;
        const unloadedWeight = Number(input.unloadedWeight) || 0;
        const wasteWeight = Number(input.wasteWeight) || 0;
        const shortage = Math.max(0, origin - unloadedWeight);
        const pct = shortagePct(origin, unloadedWeight);

        const contract = get().contracts.find((c) => c.id === wagon.contractId);
        const unitPrice = Number(contract?.pricePerUnit) || 0;

        let updated = appendWagonTimeline(
          {
            ...wagon,
            unloadedWeight,
            wasteWeight,
            unloadedAt: input.date,
            warehouseId: wh.id,
            warehouseName: wh.name,
            notes: input.notes
              ? `${wagon.notes ? wagon.notes + ' | ' : ''}${input.notes}`
              : wagon.notes,
            documents: input.documentRef
              ? `${wagon.documents ? wagon.documents + ', ' : ''}${input.documentRef}`
              : wagon.documents,
          },
          'unloaded',
          input.date,
          `Unloaded ${unloadedWeight}`
        );

        set({ wagons: get().wagons.map((w) => (w.id === wagon.id ? updated : w)) });

        const lot = get().receiveToWarehouse({
          warehouseId: wh.id,
          productCode: wagon.productCode || contract?.productCode || 'GEN',
          productName: wagon.product || contract?.product || '',
          unit: wagon.unit || contract?.unit || 'تن',
          qty: unloadedWeight,
          unitPrice,
          landedCostPerUnit: unitPrice,
          contractId: wagon.contractId,
          contractNumber: wagon.contractNumber,
          partyId: wagon.partyId || undefined,
          partyNumber: wagon.partyNumber,
          wagonId: wagon.id,
          wagonNumber: wagon.wagonNumber,
          supplierName: wagon.supplierName,
          company: wagon.company,
          notes: `Unload wagon ${wagon.wagonNumber}`,
        });
        if (!lot) return null;

        get().addStorageGoodsMove({
          warehouseId: wh.id,
          kind: 'unload',
          date: input.date,
          counterparty: wagon.supplierName || wagon.wagonNumber,
          details: `تخلیه واگن ${wagon.wagonNumber}`,
          productCode: lot.productCode,
          productName: lot.productName,
          unit: lot.unit,
          qty: unloadedWeight,
          wagons: 1,
          shortageQty: shortage,
          wasteQty: wasteWeight,
          partyLabel: wagon.partyNumber || '',
          partyId: wagon.partyId,
          contractId: wagon.contractId,
          notes: input.notes || `Wagon ${wagon.wagonNumber}`,
          company: wagon.company,
          stockLotId: lot.id,
        });

        if (wagon.partyId) {
          const parties = patchPartyRow(get().lists.parties ?? [], wagon.partyId, (raw) =>
            partyPatchAfterUnload(raw, {
              qty: unloadedWeight,
              wagons: 1,
              shortageQty: shortage,
              wasteQty: wasteWeight,
            })
          );
          set({ lists: { ...get().lists, parties } });
          get().syncPartyStatusFromWagons(wagon.partyId);
        }

        engineCreate(makeEngineDeps(get, set), {
          type: 'WAGON_UNLOAD',
          company: wagon.company,
          date: input.date,
          amount: unloadedWeight * unitPrice,
          qty: unloadedWeight,
          unit: lot.unit,
          warehouseId: wh.id,
          warehouseName: wh.name,
          contractId: wagon.contractId,
          contractNumber: wagon.contractNumber,
          partyId: wagon.partyId || undefined,
          partyNumber: wagon.partyNumber,
          description: `تخلیه واگن ${wagon.wagonNumber} → لات #${lot.id}`,
          sourceModule: 'wagons',
          sourceEntityId: lot.id,
          idempotencyKey: `unload:${wagon.id}:${input.date}:${unloadedWeight}`,
          meta: { skipPostings: true, sourceEntityType: 'stock_lot' },
        });

        updated = get().wagons.find((w) => w.id === wagon.id) || updated;
        return { wagon: updated, lot, shortage, shortagePct: pct };
      },

      syncPartyStatusFromWagons: (partyId) => {
        const wagons = get().wagons.filter((w) => w.partyId === partyId);
        const lots = get().stockLots.filter((l) => l.partyId === partyId);
        const stockQty = lots
          .filter((l) => l.status === 'active')
          .reduce((s, l) => s + l.qty, 0);
        const soldQty = lots.reduce((s, l) => s + (Number(l.soldQty) || 0), 0);
        const partyRaw = (get().lists.parties ?? []).find((p) => Number(p.id) === partyId);
        const plannedQty = partyRaw
          ? Number(partyRaw.plannedQty) || Number(partyRaw.qty) || 0
          : 0;
        const next = derivePartyStatus({
          current: partyRaw ? String(partyRaw.status) : undefined,
          wagonStatuses: wagons.map((w) => normalizeWagonStatus(w.status)),
          stockQty,
          soldQty,
          plannedQty,
          financialClosed: stockQty <= 0 && soldQty > 0,
        });
        const parties = patchPartyRow(get().lists.parties ?? [], partyId, () => ({
          status: next,
        }));
        set({ lists: { ...get().lists, parties } });
      },
      setCustomers: (customers) => set({ customers }),
      cacheCustomersFromApi: (rows) =>
        set((s) => {
          const mapped = rows.map(pgCustomerToRecord);
          if (!mapped.length) return s;
          const byId = new Map(s.customers.map((c) => [c.id, c]));
          for (const row of mapped) byId.set(row.id, { ...byId.get(row.id), ...row });
          return { customers: Array.from(byId.values()) };
        }),
      cacheSuppliersFromApi: (rows) =>
        set((s) => {
          const mapped = rows.map(pgSupplierToRecord);
          if (!mapped.length) return s;
          const byId = new Map(s.suppliers.map((x) => [x.id, x]));
          for (const row of mapped) byId.set(row.id, { ...byId.get(row.id), ...row });
          return { suppliers: Array.from(byId.values()) };
        }),
      cacheWarehousesFromApi: (rows, companyKey) =>
        set((s) => {
          const mapped = rows.map((r) => pgWarehouseToEntity(r, companyKey));
          const others = s.warehouseEntities.filter((w) => w.company !== companyKey);
          return { warehouseEntities: [...mapped, ...others] };
        }),
      cacheBanksFromApi: (rows, companyKey) =>
        set((s) => {
          const mapped = rows.map((r) => pgBankToOpsRow(r, companyKey));
          const prev = (s.lists.banks ?? []).filter(
            (b) => String(b.company) !== companyKey
          );
          return { lists: { ...s.lists, banks: [...mapped, ...prev] } };
        }),
      cacheExchangeHousesFromApi: (rows) =>
        set((s) => ({
          lists: {
            ...s.lists,
            exchangeHouses: rows.map(pgExchangeHouseToOpsRow),
          },
        })),
      cacheProductsFromApi: (rows) =>
        set((s) => ({
          crud: { ...s.crud, products: rows.map(pgProductToCrudRow) },
        })),
      hydrateMasterDataCache: (payload) => {
        const { companyKey } = payload;
        if (payload.customers?.length) get().cacheCustomersFromApi(payload.customers);
        if (payload.suppliers?.length) get().cacheSuppliersFromApi(payload.suppliers);
        if (payload.products?.length) get().cacheProductsFromApi(payload.products);
        if (payload.warehouses?.length)
          get().cacheWarehousesFromApi(payload.warehouses, companyKey);
        if (payload.banks?.length) get().cacheBanksFromApi(payload.banks, companyKey);
        if (payload.exchangeHouses?.length)
          get().cacheExchangeHousesFromApi(payload.exchangeHouses);
      },
      setSuppliers: (suppliers) => set({ suppliers }),
      setRepresentatives: (representatives) => set({ representatives }),
      getList: (key) => get().lists[key] ?? [],
      setList: (key, rows) => set({ lists: { ...get().lists, [key]: rows } }),
      addToList: (key, row) => {
        const prev = get().lists[key] ?? [];
        const next: OpsRow = { ...row, id: row.id ?? nextId(prev) };
        const rows = [next, ...prev];
        set({ lists: { ...get().lists, [key]: rows } });
        return next;
      },
      updateInList: (key, id, patch) => {
        const prev = get().lists[key] ?? [];
        set({
          lists: {
            ...get().lists,
            [key]: prev.map((r) => (Number(r.id) === id ? { ...r, ...patch } : r)),
          },
        });
      },
      removeFromList: (key, id) => {
        const prev = get().lists[key] ?? [];
        const nextLists = {
          ...get().lists,
          [key]: prev.filter((r) => Number(r.id) !== id),
        };
        if (key === 'exchangeHouses') {
          set({
            lists: nextLists,
            exchangeTxns: get().exchangeTxns.filter((t) => t.houseId !== id),
          });
          return;
        }
        set({ lists: nextLists });
      },
      getExchangeTxns: (houseId) =>
        get()
          .exchangeTxns.filter((t) => t.houseId === houseId)
          .sort((a, b) => a.number - b.number),
      addExchangeTxn: (input) => {
        const lists = get().lists;
        const houses = (lists.exchangeHouses ?? []) as OpsRow[];
        const house = houses.find((h) => Number(h.id) === input.houseId);
        if (!house) return null;

        const allTxns = get().exchangeTxns;
        const houseTxns = allTxns.filter((t) => t.houseId === input.houseId);
        const received = Number(input.received || 0);
        const paid = Number(input.paid || 0);
        const prevBalance =
          houseTxns.length > 0
            ? houseTxns[houseTxns.length - 1].balance
            : Number(house.balance) || 0;
        const newBalance = prevBalance + received - paid;
        const dates = formatTxnDates(input.dateIso);
        const currency = input.currency || String(house.currency || 'USD');

        const txn: ExchangeTxn = {
          id: nextId(allTxns),
          houseId: input.houseId,
          number: nextTxnNumber(houseTxns),
          dateIso: input.dateIso,
          ...dates,
          kind: input.kind,
          remittanceNo: input.remittanceNo || nextRemittanceNo(allTxns),
          details: input.details || '',
          counterparty: input.counterparty || '',
          currency,
          received,
          paid,
          balance: newBalance,
          drawerSource: input.drawerSource,
          drawerSourceHouseId: input.drawerSourceHouseId,
          drawerSourceLabel: input.drawerSourceLabel,
          purchaseRef: input.purchaseRef,
          rate: input.rate,
          commission: input.commission,
          principalAmount: input.principalAmount,
          convertedAmount: input.convertedAmount,
          aedEquivalent: input.convertedAmount,
          company: input.company,
          notes: input.notes,
        };

        let nextHouses = houses.map((h) => {
          const id = Number(h.id);
          if (id === input.houseId) {
            return {
              ...h,
              balance: newBalance,
              totalIn: Number(h.totalIn || 0) + received,
              totalOut: Number(h.totalOut || 0) + paid,
            };
          }
          if (
            input.drawerSourceHouseId &&
            id === input.drawerSourceHouseId &&
            paid > 0
          ) {
            const srcBal = Number(h.balance || 0) - paid;
            return {
              ...h,
              balance: srcBal,
              totalOut: Number(h.totalOut || 0) + paid,
            };
          }
          return h;
        });

        const journal = makeJournalRow(lists, {
          dateIso: input.dateIso,
          giver: paid > 0 ? String(house.name) : input.counterparty || '',
          receiver: received > 0 ? String(house.name) : input.counterparty || '',
          details: `[صرافی] ${txn.details || txnKindFallback(input.kind)} · ${txn.remittanceNo}`,
          amount: received || paid,
          opType: 'exchange',
          company: input.company,
          links: { exchangeId: input.houseId, exchangeTxnId: txn.id },
        });

        set({
          exchangeTxns: [...allTxns, txn],
          lists: { ...lists, exchangeHouses: nextHouses, journal: [journal, ...(lists.journal ?? [])] },
        });
        const bizType =
          received > 0 && paid > 0
            ? 'CURRENCY_EXCHANGE'
            : received > 0
              ? 'EXCHANGE_RECEIPT'
              : 'EXCHANGE_PAYMENT';
        const biz = engineCreate(makeEngineDeps(get, set), {
          type: bizType,
          company: input.company,
          date: input.dateIso,
          amount: received || paid,
          currency,
          exchangeHouseId: input.houseId,
          description: txn.details || txnKindFallback(input.kind),
          sourceModule: 'exchange',
          sourceEntityId: txn.id,
          idempotencyKey: `ex:${txn.number}:${input.dateIso}`,
          meta: { skipPostings: true, sourceEntityType: 'exchange_txn' },
        });
        if (biz) {
          set({
            businessTransactions: get().businessTransactions.map((t) =>
              t.id === biz.id
                ? { ...t, journalEntryId: journal.id as number, status: 'posted', postedAt: new Date().toISOString() }
                : t
            ),
            lists: {
              ...get().lists,
              journal: (get().lists.journal ?? []).map((r) =>
                r.id === journal.id
                  ? { ...r, links: { ...(r.links as object), transactionId: biz.id } }
                  : r
              ),
            },
          });
        }
        return txn;
      },
      getCrud: (key) => get().crud[key],
      setCrud: (key, rows) => set({ crud: { ...get().crud, [key]: rows } }),

      addPurchaseOrder: (input) => {
        const purchaseKind = input.purchaseKind ?? 'normal';
        if (purchaseKind === 'normal') {
          const dup = wouldDuplicateContractPurchase({
            purchaseKind,
            supplierId: input.supplierId,
            productCode: input.productCode,
            qty: Number(input.qty) || 0,
            unitPrice: Number(input.unitPrice) || 0,
            contracts: get().contracts,
            existingOrders: get().purchaseOrders,
          });
          if (dup) return null;
        }
        const orders = get().purchaseOrders;
        const id = nextId(orders);
        const amount = Number(input.qty || 0) * Number(input.unitPrice || 0);
        const code = `PO-${pad(id)}`;
        const order: PurchaseOrder = {
          ...input,
          id,
          code,
          chainRef: code,
          purchaseKind,
          amount,
          status: input.status ?? 'pending',
        };
        set({
          purchaseOrders: [order, ...orders],
          suppliers: recalcSupplier(get().suppliers, get().purchaseInvoices, get().companyPurchases, order.supplierId),
        });
        get().pushAudit({
          action: 'create',
          entityType: 'purchase_order',
          entityId: id,
          entityName: code,
          newValue: JSON.stringify({ qty: order.qty, supplier: order.supplier, purchaseKind }),
          userName: 'system',
          userEmail: '',
          date: todayIso(),
          company: order.company,
        });
        return order;
      },

      setPurchaseOrderStatus: (id, status) => {
        const order = get().purchaseOrders.find((o) => o.id === id);
        if (!order) return;
        const purchaseOrders = get().purchaseOrders.map((o) =>
          o.id === id ? { ...o, status } : o
        );
        const companyPurchases = get().companyPurchases.map((p) => {
          if (p.purchaseOrderId !== id) return p;
          if (status === 'cancelled') return { ...p, status: 'cancelled' as const };
          return p;
        });
        const purchaseInvoices = get().purchaseInvoices.map((inv) => {
          if (inv.purchaseOrderId !== id) return inv;
          if (status === 'cancelled') return { ...inv, status: 'cancelled' as const };
          return inv;
        });
        set({
          purchaseOrders,
          purchaseInvoices,
          companyPurchases,
          suppliers: recalcSupplier(
            get().suppliers,
            purchaseInvoices,
            companyPurchases,
            order.supplierId
          ),
        });
        get().pushAudit({
          action: 'status_change',
          entityType: 'purchase_order',
          entityId: id,
          entityName: order.code,
          oldValue: order.status,
          newValue: status,
          userName: 'system',
          userEmail: '',
          date: todayIso(),
          company: order.company,
        });
      },

      createCompanyPurchaseFromOrder: (input) => {
        const order = get().purchaseOrders.find((o) => o.id === input.purchaseOrderId);
        if (!order || order.status === 'cancelled') return null;
        if (order.status === 'pending') return null;
        // Partial goods receipts allowed — only block exact full duplicate of same qty+date notes optional
        const rawReceived = input.receivedQty ?? input.qty ?? order.qty;
        const receivedQty = Number(rawReceived);
        if (receivedQty <= 0) return null;
        const priorReceived = get()
          .companyPurchases.filter((p) => p.purchaseOrderId === order.id && p.status !== 'cancelled')
          .reduce((s, p) => {
            const q = p.receivedQty ?? p.qty ?? 0;
            return s + Number(q);
          }, 0);
        if (priorReceived + receivedQty > order.qty + 0.0001) return null;

        const id = nextId(get().companyPurchases);
        const amount = receivedQty * order.unitPrice;
        const freight = Number(input.freight || 0);
        const otherCosts = Number(input.otherCosts || 0);
        const paid = Number(input.paid || 0);
        const total = amount + freight + otherCosts;
        let warehouseId = input.warehouseId;
        let warehouseName = input.location;
        let stockLotId: number | undefined;
        const createStock = input.createStock !== false;

        if (createStock) {
          const wh =
            (warehouseId
              ? get().warehouseEntities.find((w) => w.id === warehouseId)
              : get().warehouseEntities.find((w) => w.company === order.company)) ||
            get().warehouseEntities[0];
          if (wh) {
            warehouseId = wh.id;
            warehouseName = wh.name;
            const lot = get().receiveToWarehouse({
              warehouseId: wh.id,
              productCode: order.productCode,
              productName: order.product,
              unit: order.unit,
              qty: receivedQty,
              unitPrice: order.unitPrice,
              landedCostPerUnit: order.unitPrice + (freight + otherCosts) / Math.max(receivedQty, 0.0001),
              contractId: order.contractId || 0,
              contractNumber: order.contractNumber || input.contract || '',
              supplierName: order.supplier,
              company: order.company,
              notes: `Goods receipt GR for ${order.code}`,
            });
            stockLotId = lot?.id;
          }
        }

        const row: CompanyPurchase = {
          id,
          purchaseOrderId: order.id,
          invoiceId: 0,
          poCode: order.code,
          chainRef: order.chainRef || order.code,
          number: `GR-${pad(id)}`,
          date: input.date || order.date,
          seller: order.supplier,
          supplierId: order.supplierId,
          product: order.product,
          productCode: order.productCode,
          qty: receivedQty,
          receivedQty,
          rejectedQty: Number(input.rejectedQty) || 0,
          unit: order.unit,
          rate: order.unitPrice,
          amount,
          currency: order.currency,
          freight,
          otherCosts,
          paid,
          balance: Math.max(0, total - paid),
          location: warehouseName || input.location,
          warehouseId,
          warehouseName,
          stockLotId,
          contract: input.contract || order.contractNumber || '',
          company: order.company,
          status: 'approved',
          notes: input.notes,
          isGoodsReceipt: true,
        };
        const companyPurchases = [row, ...get().companyPurchases];
        set({
          companyPurchases,
          suppliers: recalcSupplier(
            get().suppliers,
            get().purchaseInvoices,
            companyPurchases,
            order.supplierId
          ),
        });
        engineCreate(makeEngineDeps(get, set), {
          type: 'GOODS_RECEIPT',
          company: order.company,
          date: row.date,
          amount: total,
          qty: receivedQty,
          unit: order.unit,
          supplierId: order.supplierId,
          supplierName: order.supplier,
          warehouseId,
          warehouseName,
          description: `Goods receipt ${row.number} / ${row.chainRef}`,
          sourceModule: 'purchases',
          sourceEntityId: id,
          idempotencyKey: `gr:${row.number}`,
          meta: { skipPostings: !stockLotId },
        });
        return row;
      },

      createSupplierInvoice: (input) => {
        if (!input.supplierId || !(Number(input.amount) > 0)) return null;
        const id = nextId(get().purchaseInvoices);
        const code = input.code || `SINV-${pad(id)}`;
        const amount = Number(input.amount);
        const invoice: PurchaseInvoice = {
          id,
          purchaseOrderId: input.purchaseOrderId,
          companyPurchaseId: input.goodsReceiptId,
          goodsReceiptId: input.goodsReceiptId,
          poCode: '',
          chainRef: input.contractNumber || code,
          code,
          date: input.date,
          dueDate: input.dueDate || '',
          supplier: input.supplierName,
          supplierId: input.supplierId,
          product: input.product || '',
          qty: Number(input.qty) || 0,
          amount,
          paid: 0,
          balance: amount,
          currency: input.currency || 'USD',
          company: input.company,
          status: 'approved',
          notes: input.notes || '',
          contractId: input.contractId,
          contractNumber: input.contractNumber,
          partyId: input.partyId,
          partyNumber: input.partyNumber,
        };
        set({
          purchaseInvoices: [invoice, ...get().purchaseInvoices],
        });
        const txn = engineCreate(makeEngineDeps(get, set), {
          type: input.contractId ? 'SUPPLIER_INVOICE' : 'PURCHASE_INVOICE',
          company: input.company,
          date: input.date,
          amount,
          qty: invoice.qty,
          currency: invoice.currency,
          supplierId: input.supplierId,
          supplierName: input.supplierName,
          contractId: input.contractId,
          contractNumber: input.contractNumber,
          partyId: input.partyId,
          description: `Invoice ${code}${input.contractNumber ? ` · ${input.contractNumber}` : ''}`,
          sourceModule: input.contractId ? 'contracts' : 'purchases',
          sourceEntityId: id,
          idempotencyKey: `sinv:${code}:${input.date}:${amount}`,
        });
        if (txn) {
          set({
            purchaseInvoices: get().purchaseInvoices.map((i) =>
              i.id === id ? { ...i, transactionId: txn.id } : i
            ),
          });
        }
        if (input.contractId) {
          get().recalculateContractFinancialStatus(input.contractId);
        }
        return get().purchaseInvoices.find((i) => i.id === id) || invoice;
      },

      createPurchaseInvoiceFromCompanyPurchase: (companyPurchaseId, opts) => {
        const cp = get().companyPurchases.find((p) => p.id === companyPurchaseId);
        if (!cp || cp.status === 'cancelled') return null;
        const id = nextId(get().purchaseInvoices);
        const total = cp.amount + cp.freight + cp.otherCosts;
        const code = opts?.code || `PI-${pad(id)}`;
        const invoice: PurchaseInvoice = {
          id,
          purchaseOrderId: cp.purchaseOrderId,
          companyPurchaseId: cp.id,
          goodsReceiptId: cp.id,
          poCode: cp.poCode,
          chainRef: cp.chainRef || cp.poCode,
          code,
          date: cp.date,
          dueDate: opts?.dueDate || '',
          supplier: cp.seller,
          supplierId: cp.supplierId,
          product: cp.product,
          qty: cp.qty,
          amount: total,
          paid: cp.paid,
          balance: Math.max(0, total - cp.paid),
          currency: cp.currency,
          company: cp.company,
          status: 'approved',
          notes: opts?.notes || cp.notes,
        };
        const purchaseInvoices = [invoice, ...get().purchaseInvoices];
        const companyPurchases = get().companyPurchases.map((p) =>
          p.id === cp.id ? { ...p, invoiceId: id } : p
        );
        set({
          purchaseInvoices,
          companyPurchases,
          suppliers: recalcSupplier(get().suppliers, purchaseInvoices, companyPurchases, cp.supplierId),
        });
        engineCreate(makeEngineDeps(get, set), {
          type: 'PURCHASE_INVOICE',
          company: invoice.company,
          date: invoice.date,
          amount: total,
          qty: invoice.qty,
          currency: invoice.currency || 'USD',
          supplierId: cp.supplierId || undefined,
          supplierName: cp.seller,
          description: `Purchase invoice ${code} / ${invoice.chainRef}`,
          sourceModule: 'purchases',
          sourceEntityId: id,
          idempotencyKey: `pi:${code}`,
        });
        return invoice;
      },

      updatePurchaseInvoice: (id, patch) => {
        const current = get().purchaseInvoices.find((i) => i.id === id);
        if (!current) return;
        const paid = patch.paid ?? current.paid;
        const amount = patch.amount ?? current.amount;
        const next: PurchaseInvoice = {
          ...current,
          ...patch,
          paid,
          amount,
          balance: Math.max(0, amount - paid),
        };
        const purchaseInvoices = get().purchaseInvoices.map((i) => (i.id === id ? next : i));
        let purchaseOrders = get().purchaseOrders;
        let companyPurchases = get().companyPurchases;
        if (next.status === 'cancelled' || next.status === 'completed') {
          purchaseOrders = purchaseOrders.map((o) =>
            o.id === next.purchaseOrderId ? { ...o, status: next.status } : o
          );
          companyPurchases = companyPurchases.map((p) =>
            p.purchaseOrderId === next.purchaseOrderId ? { ...p, status: next.status } : p
          );
        }
        if (next.status === 'approved') {
          purchaseOrders = purchaseOrders.map((o) =>
            o.id === next.purchaseOrderId && o.status === 'pending'
              ? { ...o, status: 'approved' }
              : o
          );
        }
        companyPurchases = companyPurchases.map((p) =>
          p.invoiceId === id || p.purchaseOrderId === next.purchaseOrderId
            ? { ...p, paid: next.paid, balance: Math.max(0, p.amount + p.freight + p.otherCosts - next.paid) }
            : p
        );
        set({
          purchaseInvoices,
          purchaseOrders,
          companyPurchases,
          suppliers: recalcSupplier(
            get().suppliers,
            purchaseInvoices,
            companyPurchases,
            next.supplierId
          ),
        });
      },

      addWarehouse: (input) => {
        const row: WarehouseEntity = { ...input, id: nextId(get().warehouseEntities) };
        set({ warehouseEntities: [row, ...get().warehouseEntities] });
        return row;
      },
      updateWarehouse: (id, patch) =>
        set({
          warehouseEntities: get().warehouseEntities.map((w) =>
            w.id === id ? { ...w, ...patch } : w
          ),
        }),
      removeWarehouse: (id) =>
        set({
          warehouseEntities: get().warehouseEntities.filter((w) => w.id !== id),
          stockLots: get().stockLots.filter((l) => l.warehouseId !== id),
          storageCashEntries: get().storageCashEntries.filter((e) => e.warehouseId !== id),
          storageGoodsMoves: get().storageGoodsMoves.filter((e) => e.warehouseId !== id),
          wagonRentStays: get().wagonRentStays.filter((e) => e.warehouseId !== id),
        }),

      addPort: (input) => {
        const row: PortEntity = { ...input, id: nextId(get().ports) };
        set({ ports: [row, ...get().ports] });
        return row;
      },
      updatePort: (id, patch) =>
        set({
          ports: get().ports.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        }),
      removePort: (id) =>
        set({
          ports: get().ports.filter((p) => p.id !== id),
        }),

      receiveToWarehouse: (input) => {
        const wh = get().warehouseEntities.find((w) => w.id === input.warehouseId);
        if (!wh || input.qty <= 0) return null;
        const unitPrice = Number(input.unitPrice || 0);
        const existing = get().stockLots.find(
          (l) =>
            l.warehouseId === input.warehouseId &&
            l.productCode === input.productCode &&
            l.contractId === input.contractId &&
            (l.partyId ?? 0) === (input.partyId ?? 0) &&
            (l.wagonId ?? 0) === (input.wagonId ?? 0) &&
            Number(l.unitPrice || 0) === unitPrice &&
            (l.status || 'active') === 'active'
        );
        if (existing) {
          const stockLots = get().stockLots.map((l) =>
            l.id === existing.id
              ? { ...l, qty: l.qty + input.qty, qtyOriginal: l.qtyOriginal + input.qty }
              : l
          );
          set({ stockLots });
          return { ...existing, qty: existing.qty + input.qty };
        }
        const lot: StockLot = {
          id: nextId(get().stockLots),
          warehouseId: wh.id,
          warehouseName: wh.name,
          productCode: input.productCode,
          productName: input.productName,
          unit: input.unit,
          qty: input.qty,
          qtyOriginal: input.qty,
          soldQty: 0,
          unitPrice,
          landedCostPerUnit: input.landedCostPerUnit ?? unitPrice,
          reserved: 0,
          contractId: input.contractId,
          contractNumber: input.contractNumber,
          partyId: input.partyId,
          partyNumber: input.partyNumber,
          wagonId: input.wagonId,
          wagonNumber: input.wagonNumber,
          supplierName: input.supplierName,
          company: input.company,
          receivedDate: todayIso(),
          status: 'active',
          notes: input.notes || '',
        };
        set({ stockLots: [lot, ...get().stockLots] });
        return lot;
      },

      sellFromLot: (lotId, qty) => {
        const lot = get().stockLots.find((l) => l.id === lotId);
        if (!lot || qty <= 0 || (lot.status && lot.status !== 'active')) return false;
        const available = lotAvailable(lot.qty, lot.reserved);
        if (!canSellQty(available, qty)) return false;
        // Immediate physical sale (legacy path) — prefer reserve + deliver
        const nextQty = lot.qty - qty;
        const soldQty = (Number(lot.soldQty) || 0) + qty;
        let stockLots = get().stockLots.map((l) => {
          if (l.id !== lotId) return l;
          if (nextQty <= 0)
            return { ...l, qty: 0, soldQty, reserved: 0, status: 'depleted' as const };
          return { ...l, qty: nextQty, soldQty };
        });
        if (nextQty <= 0) {
          stockLots = stockLots.filter((l) => l.id !== lotId || l.qty > 0);
        }
        let parties = get().lists.parties ?? [];
        if (lot.partyId) {
          parties = patchPartyRow(parties, lot.partyId, (raw) =>
            partyPatchAfterLoad(raw, qty)
          );
          parties = afterLotDepleted(parties, stockLots, lot.partyId);
        }
        set({ stockLots, lists: { ...get().lists, parties } });
        if (lot.partyId) get().syncPartyStatusFromWagons(lot.partyId);
        return true;
      },

      addSaleOrder: (input) => {
        if (!input.customerId || input.qty <= 0) return null;
        const lot = input.stockLotId
          ? get().stockLots.find((l) => l.id === input.stockLotId)
          : undefined;
        if (lot) {
          const avail = lotAvailable(lot.qty, lot.reserved);
          if (!canSellQty(avail, input.qty)) return null;
        }
        const id = nextId(get().saleOrders);
        const code = input.code || `SO-${pad(id)}`;
        const amount = input.qty * input.unitPrice;
        const order: SaleOrder = {
          ...input,
          id,
          code,
          chainRef: code,
          amount,
          deliveredQty: 0,
          status: input.status ?? 'draft',
          contractId: input.contractId ?? lot?.contractId,
          contractNumber: input.contractNumber ?? lot?.contractNumber,
          partyId: input.partyId ?? lot?.partyId,
          partyNumber: input.partyNumber ?? lot?.partyNumber,
          warehouseId: input.warehouseId ?? lot?.warehouseId,
          warehouseName: input.warehouseName ?? lot?.warehouseName,
        };
        set({ saleOrders: [order, ...get().saleOrders] });
        return order;
      },

      confirmSaleOrder: (id) => {
        const order = get().saleOrders.find((o) => o.id === id);
        if (!order || order.status === 'cancelled' || order.status === 'confirmed') return false;
        if (!order.stockLotId) {
          set({
            saleOrders: get().saleOrders.map((o) =>
              o.id === id ? { ...o, status: 'confirmed' } : o
            ),
          });
          get().postSalesInvoiceForSale(id);
          return true;
        }
        const lot = get().stockLots.find((l) => l.id === order.stockLotId);
        if (!lot) return false;
        const avail = lotAvailable(lot.qty, lot.reserved);
        if (!canSellQty(avail, order.qty)) return false;
        const stockLots = get().stockLots.map((l) =>
          l.id === lot.id ? { ...l, reserved: (Number(l.reserved) || 0) + order.qty } : l
        );
        set({
          stockLots,
          saleOrders: get().saleOrders.map((o) =>
            o.id === id ? { ...o, status: 'confirmed' } : o
          ),
        });
        engineCreate(makeEngineDeps(get, set), {
          type: 'CUSTOMER_SALE',
          company: order.company,
          date: order.date || todayIso(),
          amount: order.amount,
          qty: order.qty,
          unit: order.unit,
          currency: 'USD',
          customerId: order.customerId,
          customerName: order.customerName,
          saleOrderId: order.id,
          warehouseId: order.warehouseId,
          warehouseName: order.warehouseName,
          description: `فروش ${order.code} — رزرو موجودی`,
          sourceModule: 'sales',
          sourceEntityId: order.id,
          idempotencyKey: `sale-confirm:${order.code}`,
          meta: { skipPostings: true },
        });
        get().pushAudit({
          action: 'approve',
          entityType: 'sale_order',
          entityId: id,
          entityName: order.code,
          newValue: `reserved ${order.qty}`,
          userName: 'system',
          userEmail: '',
          date: todayIso(),
          company: order.company,
        });
        get().postSalesInvoiceForSale(id);
        return true;
      },

      postSalesInvoiceForSale: (saleOrderId) => {
        const order = get().saleOrders.find((o) => o.id === saleOrderId);
        if (!order || order.status === 'cancelled' || order.status === 'draft') return null;
        if (get().salesInvoices.some((i) => i.saleOrderId === saleOrderId && i.status !== 'cancelled')) {
          return get().salesInvoices.find((i) => i.saleOrderId === saleOrderId) || null;
        }
        const id = nextId(get().salesInvoices);
        const code = `SINV-${String(id).padStart(4, '0')}`;
        const due = new Date(`${order.date}T12:00:00`);
        due.setDate(due.getDate() + 30);
        const inv: SalesInvoice = {
          id,
          code,
          date: order.date,
          dueDate: due.toISOString().slice(0, 10),
          customerId: order.customerId,
          customerName: order.customerName,
          saleOrderId: order.id,
          saleCode: order.code,
          amount: order.amount,
          paidAmount: Number(order.paidAmount) || 0,
          currency: order.currency || 'USD',
          company: order.company,
          status: 'posted',
          notes: order.notes || '',
          chainRef: order.chainRef || order.code,
        };
        set({ salesInvoices: [inv, ...get().salesInvoices] });
        get().pushAudit({
          action: 'approve',
          entityType: 'sales_invoice',
          entityId: id,
          entityName: code,
          newValue: String(inv.amount),
          userName: 'system',
          userEmail: '',
          date: todayIso(),
          company: order.company,
        });
        return inv;
      },

      cancelSaleOrder: (id) => {
        const order = get().saleOrders.find((o) => o.id === id);
        if (!order || order.status === 'cancelled') return false;
        if ((Number(order.deliveredQty) || 0) > 0) return false;
        let stockLots = get().stockLots;
        if (order.stockLotId && (order.status === 'confirmed' || order.status === 'partially_delivered')) {
          stockLots = stockLots.map((l) =>
            l.id === order.stockLotId
              ? { ...l, reserved: Math.max(0, (Number(l.reserved) || 0) - saleRemaining(order)) }
              : l
          );
        }
        set({
          stockLots,
          saleOrders: get().saleOrders.map((o) =>
            o.id === id ? { ...o, status: 'cancelled' } : o
          ),
        });
        return true;
      },

      addSaleDelivery: (input) => {
        const order = get().saleOrders.find((o) => o.id === input.saleOrderId);
        if (!order || order.status === 'cancelled' || order.status === 'draft') return null;
        const rem = saleRemaining(order);
        if (!canDeliverQty(rem, input.qty)) return null;
        if (order.stockLotId) {
          const lot = get().stockLots.find((l) => l.id === order.stockLotId);
          if (!lot) return null;
          if ((Number(lot.reserved) || 0) < input.qty - 0.0001) return null;
          if (lot.qty < input.qty - 0.0001) return null;
          const nextQty = lot.qty - input.qty;
          const nextReserved = Math.max(0, (Number(lot.reserved) || 0) - input.qty);
          const soldQty = (Number(lot.soldQty) || 0) + input.qty;
          let stockLots = get().stockLots.map((l) => {
            if (l.id !== lot.id) return l;
            if (nextQty <= 0)
              return { ...l, qty: 0, reserved: 0, soldQty, status: 'depleted' as const };
            return { ...l, qty: nextQty, reserved: nextReserved, soldQty };
          });
          let parties = get().lists.parties ?? [];
          if (lot.partyId) {
            parties = patchPartyRow(parties, lot.partyId, (raw) =>
              partyPatchAfterLoad(raw, input.qty)
            );
            parties = afterLotDepleted(parties, stockLots, lot.partyId);
          }
          set({ stockLots, lists: { ...get().lists, parties } });
          if (lot.partyId) get().syncPartyStatusFromWagons(lot.partyId);
        }

        const id = nextId(get().saleDeliveries);
        const delivery: SaleDelivery = {
          id,
          code: `DL-${pad(id)}`,
          saleOrderId: order.id,
          saleCode: order.code,
          chainRef: order.chainRef || order.code,
          date: input.date || todayIso(),
          qty: input.qty,
          customerId: order.customerId,
          customerName: order.customerName,
          productCode: order.productCode,
          productName: order.productName,
          unit: order.unit,
          stockLotId: order.stockLotId,
          warehouseId: order.warehouseId,
          warehouseName: order.warehouseName,
          vehicle: input.vehicle,
          company: order.company,
          status: 'delivered',
          notes: input.notes || '',
        };
        const deliveredQty = (Number(order.deliveredQty) || 0) + input.qty;
        const saleOrders = get().saleOrders.map((o) =>
          o.id === order.id
            ? {
                ...o,
                deliveredQty,
                status: deriveSaleStatus({ ...o, deliveredQty, status: 'confirmed' }),
              }
            : o
        );

        // customer goods + ledger on first delivery / proportional
        const customer = get().customers.find((c) => c.id === order.customerId);
        if (customer) {
          const amount = input.qty * order.unitPrice;
          const lot: CustomerGoodsLot = {
            id: nextId(get().customerGoodsLots),
            customerId: customer.id,
            customerName: customer.name,
            productCode: order.productCode,
            productName: order.productName,
            unit: order.unit,
            qtyOriginal: input.qty,
            qtyRemaining: input.qty,
            unitPrice: order.unitPrice,
            date: delivery.date,
            company: order.company,
            notes: input.notes || '',
            warehouse: order.warehouseName,
            contractId: order.contractId,
            contractNumber: order.contractNumber,
            partyId: order.partyId,
            partyNumber: order.partyNumber,
            stockLotId: order.stockLotId,
          };
          const lists = get().lists;
          const journal = makeJournalRow(lists, {
            dateIso: delivery.date,
            giver: 'Company',
            receiver: customer.name,
            details: `Delivery ${delivery.code} for sale ${order.code}`,
            amount,
            qty: input.qty,
            unit: order.unit,
            opType: 'بارگیری فروش',
            company: order.company,
            links: { saleOrderId: order.id, saleDeliveryId: id },
          });
          set({
            saleDeliveries: [delivery, ...get().saleDeliveries],
            saleOrders,
            customerGoodsLots: [lot, ...get().customerGoodsLots],
            customers: patchCustomerBalances(
              get().customers,
              customer.id,
              order.company,
              order.productCode,
              input.qty,
              -amount,
              delivery.date
            ),
            customerLedgers: appendCustomerLedger(get().customerLedgers, customer.id, {
              dateJalali: jalaliFromIso(delivery.date),
              dateGregorian: delivery.date,
              party: customer.name,
              details: `تحویل ${input.qty} ${order.unit} ${order.productName} — ${order.code}`,
              product: order.productName,
              qty: input.qty,
              unitPrice: order.unitPrice,
              loading: input.qty,
              totalPrice: amount,
              receipt: 0,
              warehouse: order.warehouseName || '',
              notes: input.notes || '',
              company: order.company,
              txnType: 'purchase',
              goodsDelta: input.qty,
              cashDelta: -amount,
              contractId: order.contractId,
              contractNumber: order.contractNumber,
              partyId: order.partyId,
              partyNumber: order.partyNumber,
              stockLotId: order.stockLotId,
            }),
            lists: { ...lists, journal: [journal, ...(lists.journal ?? [])] },
          });
          const txn = engineCreate(makeEngineDeps(get, set), {
            type: 'CUSTOMER_DELIVERY',
            company: order.company,
            date: delivery.date,
            amount,
            qty: input.qty,
            unit: order.unit,
            currency: 'USD',
            customerId: customer.id,
            customerName: customer.name,
            warehouseId: order.warehouseId,
            warehouseName: order.warehouseName,
            saleOrderId: order.id,
            description: `تحویل ${delivery.code}`,
            sourceModule: 'sales',
            sourceEntityId: id,
            idempotencyKey: `del:${delivery.code}`,
            meta: { skipPostings: true },
          });
          if (txn) {
            const jid = journal.id as number;
            set({
              businessTransactions: get().businessTransactions.map((t) =>
                t.id === txn.id
                  ? { ...t, journalEntryId: jid, sourceEntityType: 'sale_delivery', sourceEntityId: id, status: 'posted', postedAt: new Date().toISOString() }
                  : t
              ),
              lists: {
                ...get().lists,
                journal: (get().lists.journal ?? []).map((r) =>
                  r.id === jid
                    ? { ...r, links: { ...(r.links as object), transactionId: txn.id } }
                    : r
                ),
              },
              customerLedgers: {
                ...get().customerLedgers,
                [customer.id]: (get().customerLedgers[customer.id] ?? []).map((r, idx, arr) =>
                  idx === arr.length - 1
                    ? { ...r, transactionId: txn.id, transactionNumber: txn.transactionNumber }
                    : r
                ),
              },
            });
          }
        } else {
          set({
            saleDeliveries: [delivery, ...get().saleDeliveries],
            saleOrders,
          });
        }
        return delivery;
      },

      addWarehouseTransfer: (input) => {
        if (!input.sourceWarehouseId || !input.destWarehouseId || input.qty <= 0) return null;
        if (input.sourceWarehouseId === input.destWarehouseId) return null;
        if (input.stockLotId) {
          const lot = get().stockLots.find((l) => l.id === input.stockLotId);
          if (!lot) return null;
          if (!canSellQty(lotAvailable(lot.qty, lot.reserved), input.qty)) return null;
        }
        const id = nextId(get().warehouseTransfers);
        const row: WarehouseTransfer = {
          ...input,
          id,
          code: `WT-${pad(id)}`,
          status: input.status ?? 'draft',
        };
        set({ warehouseTransfers: [row, ...get().warehouseTransfers] });
        return row;
      },

      setWarehouseTransferStatus: (id, status, by) => {
        const t = get().warehouseTransfers.find((x) => x.id === id);
        if (!t || t.status === 'cancelled' || t.status === 'received') return false;
        const order: TransferStatus[] = ['draft', 'dispatched', 'in_transit', 'received'];
        const cur = order.indexOf(t.status);
        const next = order.indexOf(status);
        if (status !== 'cancelled' && (next < 0 || next < cur)) return false;

        let stockLots = get().stockLots;
        if (status === 'dispatched' && t.status === 'draft' && t.stockLotId) {
          const lot = stockLots.find((l) => l.id === t.stockLotId);
          if (!lot || !canSellQty(lotAvailable(lot.qty, lot.reserved), t.qty)) return false;
          stockLots = stockLots.map((l) =>
            l.id === t.stockLotId
              ? { ...l, reserved: (Number(l.reserved) || 0) + t.qty }
              : l
          );
        }
        if (status === 'received') {
          if (t.stockLotId) {
            const lot = stockLots.find((l) => l.id === t.stockLotId);
            if (!lot) return false;
            const nextQty = lot.qty - t.qty;
            const nextReserved = Math.max(0, (Number(lot.reserved) || 0) - t.qty);
            stockLots = stockLots.map((l) => {
              if (l.id !== lot.id) return l;
              if (nextQty <= 0)
                return { ...l, qty: 0, reserved: 0, status: 'depleted' as const };
              return { ...l, qty: nextQty, reserved: nextReserved };
            });
            const dest = get().warehouseEntities.find((w) => w.id === t.destWarehouseId);
            const newLot: StockLot = {
              id: nextId(stockLots),
              warehouseId: t.destWarehouseId,
              warehouseName: dest?.name || t.destWarehouseName,
              productCode: t.productCode,
              productName: t.productName,
              unit: t.unit,
              qty: t.qty,
              qtyOriginal: t.qty,
              soldQty: 0,
              unitPrice: lot.unitPrice,
              landedCostPerUnit: lot.landedCostPerUnit,
              reserved: 0,
              contractId: lot.contractId,
              contractNumber: lot.contractNumber,
              partyId: lot.partyId,
              partyNumber: lot.partyNumber,
              wagonId: lot.wagonId,
              wagonNumber: lot.wagonNumber,
              supplierName: lot.supplierName,
              company: t.company,
              receivedDate: todayIso(),
              status: 'active',
              notes: `Transfer ${t.code} from ${t.sourceWarehouseName}`,
            };
            stockLots = [newLot, ...stockLots];
          }
        }

        const warehouseTransfers = get().warehouseTransfers.map((x) =>
          x.id === id
            ? {
                ...x,
                status,
                dispatchedBy: status === 'dispatched' ? by || x.dispatchedBy : x.dispatchedBy,
                receivedBy: status === 'received' ? by || x.receivedBy : x.receivedBy,
                dispatchedAt:
                  status === 'dispatched' ? todayIso() : x.dispatchedAt,
                receivedAt: status === 'received' ? todayIso() : x.receivedAt,
              }
            : x
        );
        set({ warehouseTransfers, stockLots });
        get().pushAudit({
          action: 'transfer',
          entityType: 'warehouse_transfer',
          entityId: id,
          entityName: t.code,
          oldValue: t.status,
          newValue: status,
          userName: by || 'system',
          userEmail: '',
          date: todayIso(),
          company: t.company,
        });
        return true;
      },

      addAttachment: (input) => {
        const row: AttachmentRecord = { ...input, id: nextId(get().attachments) };
        set({ attachments: [row, ...get().attachments] });
        return row;
      },

      pushAudit: (input) => {
        const row: AuditEntry = { ...input, id: nextId(get().auditLog) };
        set({ auditLog: [row, ...get().auditLog].slice(0, 2000) });
      },

      requestApproval: (input) => {
        const row: ApprovalRequest = {
          ...input,
          id: nextId(get().approvals),
          status: 'pending_approval',
          requestedAt: input.requestedAt || todayIso(),
        };
        set({ approvals: [row, ...get().approvals] });
        return row;
      },

      decideApproval: (id, decision, by) => {
        const req = get().approvals.find((a) => a.id === id);
        if (!req || req.status !== 'pending_approval') return false;
        set({
          approvals: get().approvals.map((a) =>
            a.id === id
              ? { ...a, status: decision, decidedBy: by, decidedAt: todayIso() }
              : a
          ),
        });
        get().pushAudit({
          action: decision === 'approved' ? 'approve' : 'cancel',
          entityType: req.entityType,
          entityId: req.entityId,
          entityName: req.entityName,
          newValue: decision,
          userName: by,
          userEmail: '',
          date: todayIso(),
          company: req.company,
        });
        return true;
      },

      sellToCustomer: (input) => {
        const customer = get().customers.find((c) => c.id === input.customerId);
        if (!customer || input.qty <= 0 || input.unitPrice < 0) return null;
        const stockLot = input.stockLotId
          ? get().stockLots.find((l) => l.id === input.stockLotId)
          : undefined;
        if (input.stockLotId) {
          const ok = get().sellFromLot(input.stockLotId, input.qty);
          if (!ok) return null;
        }
        const amount = input.qty * input.unitPrice;
        const provenance = {
          contractId: stockLot?.contractId,
          contractNumber: stockLot?.contractNumber,
          partyId: stockLot?.partyId,
          partyNumber: stockLot?.partyNumber,
          stockLotId: stockLot?.id,
          wagonNumber: stockLot?.wagonNumber,
        };
        const lot: CustomerGoodsLot = {
          id: nextId(get().customerGoodsLots),
          customerId: customer.id,
          customerName: customer.name,
          productCode: input.productCode,
          productName: input.productName,
          unit: input.unit,
          qtyOriginal: input.qty,
          qtyRemaining: input.qty,
          unitPrice: input.unitPrice,
          date: input.date,
          company: input.company,
          notes: input.notes || '',
          warehouse: input.warehouse,
          ...provenance,
        };
        const originBits = [
          provenance.contractNumber ? `قرارداد ${provenance.contractNumber}` : '',
          provenance.partyNumber ? `پارتی ${provenance.partyNumber}` : '',
          provenance.wagonNumber ? `واگن ${provenance.wagonNumber}` : '',
        ].filter(Boolean);
        const details =
          input.details ||
          `فروش ${input.qty} ${input.unit} ${input.productName} فی ${input.unitPrice} دالر` +
            (originBits.length ? ` — از ${originBits.join(' / ')}` : '');
        set({
          customerGoodsLots: [lot, ...get().customerGoodsLots],
          customers: patchCustomerBalances(
            get().customers,
            customer.id,
            input.company,
            input.productCode,
            input.qty,
            -amount,
            input.date
          ),
          customerLedgers: appendCustomerLedger(get().customerLedgers, customer.id, {
            dateJalali: jalaliFromIso(input.date),
            dateGregorian: input.date,
            party: customer.name,
            details,
            product: input.productName,
            qty: input.qty,
            unitPrice: input.unitPrice,
            loading: 0,
            totalPrice: amount,
            receipt: 0,
            warehouse: input.warehouse || '',
            notes: input.notes || '',
            company: input.company,
            txnType: 'purchase',
            goodsDelta: input.qty,
            cashDelta: -amount,
            ...provenance,
          }),
        });
        return lot;
      },

      resellFromCustomer: (input) => {
        const sourceLot = get().customerGoodsLots.find((l) => l.id === input.sourceLotId);
        const target = get().customers.find((c) => c.id === input.targetCustomerId);
        if (!sourceLot || !target) return null;
        if (target.id === sourceLot.customerId) return null;
        if (input.qty <= 0 || input.qty > sourceLot.qtyRemaining) return null;
        const source = get().customers.find((c) => c.id === sourceLot.customerId);
        if (!source) return null;

        const sourceAmount = input.qty * sourceLot.unitPrice;
        const resaleAmount = input.qty * input.resaleUnitPrice;
        const profitPerUnit = input.resaleUnitPrice - sourceLot.unitPrice;
        const remaining = sourceLot.qtyRemaining - input.qty;
        const targetLot: CustomerGoodsLot = {
          id: nextId(get().customerGoodsLots),
          customerId: target.id,
          customerName: target.name,
          productCode: sourceLot.productCode,
          productName: sourceLot.productName,
          unit: sourceLot.unit,
          qtyOriginal: input.qty,
          qtyRemaining: input.qty,
          unitPrice: input.resaleUnitPrice,
          date: input.date,
          company: sourceLot.company,
          notes: input.notes || '',
        };
        const resale: GoodsResale = {
          id: nextId(get().goodsResales),
          sourceLotId: sourceLot.id,
          sourceCustomerId: source.id,
          sourceCustomerName: source.name,
          targetCustomerId: target.id,
          targetCustomerName: target.name,
          productCode: sourceLot.productCode,
          productName: sourceLot.productName,
          unit: sourceLot.unit,
          qty: input.qty,
          sourceUnitPrice: sourceLot.unitPrice,
          resaleUnitPrice: input.resaleUnitPrice,
          profitPerUnit,
          totalProfit: profitPerUnit * input.qty,
          date: input.date,
          details:
            input.details ||
            `استرداد ${input.qty} ${sourceLot.unit} از ${source.name} و فروش به ${target.name} فی ${input.resaleUnitPrice}`,
          company: sourceLot.company,
        };

        let lots = get().customerGoodsLots.map((l) =>
          l.id === sourceLot.id ? { ...l, qtyRemaining: remaining } : l
        );
        lots = [targetLot, ...lots];

        let ledgers = appendCustomerLedger(get().customerLedgers, source.id, {
          dateJalali: jalaliFromIso(input.date),
          dateGregorian: input.date,
          party: target.name,
          details: resale.details,
          product: sourceLot.productName,
          qty: input.qty,
          unitPrice: sourceLot.unitPrice,
          loading: input.qty,
          totalPrice: -sourceAmount,
          receipt: 0,
          warehouse: '',
          notes: input.notes || '',
          company: sourceLot.company,
          txnType: 'takeback',
          relatedCustomerId: target.id,
          relatedCustomerName: target.name,
          sourceUnitPrice: sourceLot.unitPrice,
          goodsDelta: -input.qty,
          cashDelta: sourceAmount,
        });
        ledgers = appendCustomerLedger(ledgers, target.id, {
          dateJalali: jalaliFromIso(input.date),
          dateGregorian: input.date,
          party: source.name,
          details: resale.details,
          product: sourceLot.productName,
          qty: input.qty,
          unitPrice: input.resaleUnitPrice,
          loading: 0,
          totalPrice: resaleAmount,
          receipt: 0,
          warehouse: '',
          notes: input.notes || '',
          company: sourceLot.company,
          txnType: 'resale',
          relatedCustomerId: source.id,
          relatedCustomerName: source.name,
          sourceUnitPrice: sourceLot.unitPrice,
          goodsDelta: input.qty,
          cashDelta: -resaleAmount,
        });

        let customers = patchCustomerBalances(
          get().customers,
          source.id,
          sourceLot.company,
          sourceLot.productCode,
          -input.qty,
          sourceAmount,
          input.date
        );
        customers = patchCustomerBalances(
          customers,
          target.id,
          sourceLot.company,
          sourceLot.productCode,
          input.qty,
          -resaleAmount,
          input.date
        );

        set({
          customerGoodsLots: lots,
          goodsResales: [resale, ...get().goodsResales],
          customerLedgers: ledgers,
          customers,
        });
        return resale;
      },

      recordCustomerCashTxn: (input) => {
        const customer = get().customers.find((c) => c.id === input.customerId);
        const amount = Number(input.amount);
        if (!customer || amount <= 0) return false;
        const details =
          input.details ||
          (input.txnType === 'receipt'
            ? `رسید نقدی ${amount} از ${customer.name}`
            : `پرداخت ${amount} به ${customer.name}`);
        const txn = engineCreate(makeEngineDeps(get, set), {
          type: input.txnType === 'receipt' ? 'CUSTOMER_RECEIPT' : 'CUSTOMER_PAYMENT',
          company: input.company,
          date: input.date,
          amount,
          currency: 'USD',
          customerId: customer.id,
          customerName: customer.name,
          description: details,
          cashAccountLabel: 'صندوق اصلی',
          sourceModule: 'customers',
          idempotencyKey:
            input.notes ||
            `cust-cash:${customer.id}:${input.txnType}:${input.date}:${amount}:${details}`,
        });
        return Boolean(txn);
      },

      addExpenseAccount: (input) => {
        const row: ExpenseAccount = { ...input, id: nextId(get().expenseAccounts) };
        set({ expenseAccounts: [row, ...get().expenseAccounts] });
        return row;
      },

      addExpenseEntry: (input) => {
        if (input.contractId) {
          const contract = get().contracts.find((c) => c.id === input.contractId);
          if (contract && !isContractOpenForExpenses(contract.status)) return null;
        }
        if (input.partyId) {
          const party = (get().lists.parties ?? []).find((p) => Number(p.id) === input.partyId);
          if (party && !isPartyOpenForExpenses(String(party.status || 'active'))) return null;
          const lot = get().stockLots.find(
            (l) => l.partyId === input.partyId && (l.status || 'active') === 'active' && l.qty > 0
          );
          if (!lot && input.book === 'goods') return null;
        }
        const row: ExpenseEntry = { ...input, id: nextId(get().expenseEntries) };
        const lists = get().lists;
        const journal = makeJournalRow(lists, {
          dateIso: input.date,
          giver: input.counterparty,
          receiver: input.expenseType,
          details: input.details,
          amount: Number(input.taken || 0) || Number(input.given || 0),
          opType: 'expense',
          company: input.company,
          links: {
            expenseId: row.id,
            ...(input.contractId ? { contractId: input.contractId } : {}),
            ...(input.partyId ? { partyId: input.partyId } : {}),
          },
        });
        set({
          expenseEntries: [row, ...get().expenseEntries],
          lists: { ...lists, journal: [journal, ...(lists.journal ?? [])] },
        });
        const amt = Number(input.taken || 0) || Number(input.given || 0);
        const txn = engineCreate(makeEngineDeps(get, set), {
          type: 'EXPENSE',
          company: input.company,
          date: input.date,
          amount: amt,
          currency: 'USD',
          contractId: input.contractId,
          partyId: input.partyId,
          description: input.details || input.expenseType,
          sourceModule: 'expenses',
          sourceEntityId: row.id,
          idempotencyKey: `exp:${row.id}:${input.date}:${amt}`,
          meta: { skipPostings: true },
        });
        if (txn) {
          set({
            businessTransactions: get().businessTransactions.map((t) =>
              t.id === txn.id
                ? {
                    ...t,
                    journalEntryId: journal.id as number,
                    sourceEntityType: 'expense',
                    status: 'posted',
                    postedAt: new Date().toISOString(),
                  }
                : t
            ),
            lists: {
              ...get().lists,
              journal: (get().lists.journal ?? []).map((r) =>
                r.id === journal.id
                  ? { ...r, links: { ...(r.links as object), transactionId: txn.id } }
                  : r
              ),
            },
          });
        }
        return row;
      },

      removeExpenseEntry: (id) =>
        set({ expenseEntries: get().expenseEntries.filter((e) => e.id !== id) }),

      addStorageCashEntry: (input) => {
        const row: StorageCashEntry = { ...input, id: nextId(get().storageCashEntries) };
        set({ storageCashEntries: [...get().storageCashEntries, row] });
        return row;
      },

      addStorageGoodsMove: (input) => {
        const { stockLotId, ...rest } = input;
        if (rest.kind === 'load' && stockLotId) {
          const lot = get().stockLots.find((l) => l.id === stockLotId);
          if (!lot || (lot.status && lot.status !== 'active')) return null;
          const ok = get().sellFromLot(stockLotId, rest.qty);
          if (!ok) return null;
        }
        let parties = get().lists.parties ?? [];
        if (rest.kind === 'unload' && rest.partyId) {
          parties = patchPartyRow(parties, rest.partyId, (raw) =>
            partyPatchAfterUnload(raw, {
              qty: rest.qty,
              wagons: rest.wagons,
              shortageQty: rest.shortageQty,
              wasteQty: rest.wasteQty,
            })
          );
        }
        const row: StorageGoodsMove = { ...rest, id: nextId(get().storageGoodsMoves) };
        const warehouse = get().warehouseEntities.find((w) => w.id === rest.warehouseId);
        const baseLists = get().lists;
        const isUnload = rest.kind === 'unload';
        const journal = makeJournalRow({ ...baseLists, parties }, {
          dateIso: rest.date,
          giver: isUnload ? rest.counterparty || rest.partyLabel : warehouse?.name || '',
          receiver: isUnload ? warehouse?.name || '' : rest.counterparty || rest.partyLabel,
          details: rest.details,
          qty: rest.qty,
          unit: rest.unit,
          opType: isUnload ? 'unload' : rest.kind === 'load' ? 'loading' : 'goods_report',
          company: rest.company,
          links: {
            warehouseId: rest.warehouseId,
            ...(rest.contractId ? { contractId: rest.contractId } : {}),
            ...(rest.partyId ? { partyId: rest.partyId } : {}),
          },
        });
        set({
          storageGoodsMoves: [...get().storageGoodsMoves, row],
          lists: {
            ...baseLists,
            parties,
            journal: [journal, ...(baseLists.journal ?? [])],
          },
          stockLots: get().stockLots,
        });
        return row;
      },

      addWagonRentStay: (input) => {
        const row: WagonRentStay = {
          ...input,
          id: nextId(get().wagonRentStays),
          status: 'open',
        };
        set({ wagonRentStays: [row, ...get().wagonRentStays] });
        return row;
      },

      settleWagonRent: (stayId, rentEndDate) => {
        const stay = get().wagonRentStays.find((s) => s.id === stayId);
        if (!stay || stay.status === 'settled') return null;
        const warehouse = get().warehouseEntities.find((w) => w.id === stay.warehouseId);
        const end = rentEndDate || stay.rentEndDate || todayIso();
        const closed: WagonRentStay = { ...stay, rentEndDate: end, status: 'settled' };
        const { days, amount } = accrueWagonRent(closed, end);
        if (amount <= 0) {
          set({
            wagonRentStays: get().wagonRentStays.map((s) => (s.id === stayId ? closed : s)),
          });
          return null;
        }
        const cash: StorageCashEntry = {
          id: nextId(get().storageCashEntries),
          warehouseId: stay.warehouseId,
          date: stay.date,
          rentEndDate: end,
          counterparty: 'کرایه واگن',
          details: wagonRentDetails(closed, warehouse?.name || 'ذخیره', days, amount),
          taken: 0,
          given: amount,
          location: stay.location || warehouse?.location || '',
          productType: stay.productType,
          notes: stay.notes,
          company: stay.company,
          wagonStayId: stay.id,
        };
        closed.settledEntryId = cash.id;
        set({
          wagonRentStays: get().wagonRentStays.map((s) => (s.id === stayId ? closed : s)),
          storageCashEntries: [...get().storageCashEntries, cash],
        });
        return cash;
      },

      setPartyStatus: (partyId, status) => {
        const parties = patchPartyRow(get().lists.parties ?? [], partyId, () => ({ status }));
        let stockLots = get().stockLots;
        if (status === 'inactive') {
          stockLots = stockLots.map((l) =>
            l.partyId === partyId ? { ...l, status: 'inactive' as const } : l
          );
        }
        set({ lists: { ...get().lists, parties }, stockLots });
      },

      setStockLotStatus: (lotId, status) => {
        const lot = get().stockLots.find((l) => l.id === lotId);
        let stockLots = get().stockLots.map((l) => (l.id === lotId ? { ...l, status } : l));
        let parties = get().lists.parties ?? [];
        if (lot?.partyId && status === 'inactive') {
          parties = patchPartyRow(parties, lot.partyId, () => ({ status: 'inactive' }));
        }
        if (lot?.partyId && status === 'active') {
          parties = patchPartyRow(parties, lot.partyId, () => ({ status: 'active' }));
        }
        set({ stockLots, lists: { ...get().lists, parties } });
      },
    }),
    {
      name: 'erp-ops-v3',
      merge: (persisted, current) => {
        const asArr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
        const asObj = <T extends Record<string, unknown>>(v: unknown): T =>
          v && typeof v === 'object' && !Array.isArray(v) ? (v as T) : ({} as T);

        const p = (persisted ?? {}) as Partial<OpsState>;
        const listsRaw = asObj<Record<string, unknown>>(p.lists);
        const lists = {
          ...asObj<Record<string, unknown>>(current.lists),
          ...listsRaw,
          parties: asArr(listsRaw.parties ?? (current.lists as { parties?: unknown })?.parties),
          journal: asArr(listsRaw.journal ?? (current.lists as { journal?: unknown })?.journal),
        };

        const normalized = {
          ...current,
          ...p,
          purchaseOrders: asArr<OpsState['purchaseOrders'][number]>(p.purchaseOrders).map((o) => ({
            ...o,
            chainRef: o.chainRef || o.code,
            purchaseKind: o.purchaseKind || 'normal',
          })),
          purchaseInvoices: asArr<OpsState['purchaseInvoices'][number]>(p.purchaseInvoices).map((i) => ({
            ...i,
            chainRef: i.chainRef || i.poCode,
          })),
          companyPurchases: asArr<OpsState['companyPurchases'][number]>(p.companyPurchases).map((c) => ({
            ...c,
            chainRef: c.chainRef || c.poCode,
            receivedQty: c.receivedQty ?? c.qty,
            isGoodsReceipt: c.isGoodsReceipt ?? true,
          })),
          saleOrders: asArr<OpsState['saleOrders'][number]>(p.saleOrders),
          saleDeliveries: asArr<OpsState['saleDeliveries'][number]>(p.saleDeliveries),
          salesInvoices: asArr<OpsState['salesInvoices'][number]>(p.salesInvoices),
          warehouseTransfers: asArr<OpsState['warehouseTransfers'][number]>(p.warehouseTransfers),
          attachments: asArr<OpsState['attachments'][number]>(p.attachments),
          auditLog: asArr<OpsState['auditLog'][number]>(p.auditLog),
          approvals: asArr<OpsState['approvals'][number]>(p.approvals),
          warehouseEntities: asArr<OpsState['warehouseEntities'][number]>(p.warehouseEntities).map((w) => ({
            ...w,
            capacityUnit: w.capacityUnit || 'تن',
            port: w.port || w.location || '',
            notes: w.notes || '',
          })),
          ports: asArr<OpsState['ports'][number]>(p.ports),
          stockLots: asArr<OpsState['stockLots'][number]>(p.stockLots).map((l) => ({
            ...l,
            qtyOriginal: l.qtyOriginal ?? l.qty ?? 0,
            soldQty: l.soldQty ?? 0,
            reserved: Number(l.reserved) || 0,
            unitPrice: l.unitPrice ?? 0,
            status: l.status ?? 'active',
            receivedDate: l.receivedDate || todayIso(),
            contractId: l.contractId ?? 0,
            contractNumber: l.contractNumber || '',
            supplierName: l.supplierName || '',
            notes: l.notes || '',
          })),
          wagons: asArr<OpsState['wagons'][number]>(p.wagons).map((w) => ({
            ...emptyWagon(),
            ...w,
            timeline: w.timeline ?? [],
            status: normalizeWagonStatus(w.status),
          })),
          customerLedgers: asObj(p.customerLedgers) as OpsState['customerLedgers'],
          customerGoodsLots: asArr<OpsState['customerGoodsLots'][number]>(p.customerGoodsLots),
          goodsResales: asArr<OpsState['goodsResales'][number]>(p.goodsResales),
          expenseAccounts: asArr<OpsState['expenseAccounts'][number]>(p.expenseAccounts),
          expenseEntries: asArr<OpsState['expenseEntries'][number]>(p.expenseEntries),
          storageCashEntries: asArr<OpsState['storageCashEntries'][number]>(p.storageCashEntries),
          storageGoodsMoves: asArr<OpsState['storageGoodsMoves'][number]>(p.storageGoodsMoves),
          wagonRentStays: asArr<OpsState['wagonRentStays'][number]>(p.wagonRentStays),
          exchangeTxns: asArr<OpsState['exchangeTxns'][number]>(p.exchangeTxns),
          contractPayments: asArr<OpsState['contractPayments'][number]>(p.contractPayments),
          businessTransactions: asArr<OpsState['businessTransactions'][number]>(p.businessTransactions),
          documentSequences: asObj(p.documentSequences) as OpsState['documentSequences'],
          supplierLedgers: asObj(p.supplierLedgers) as OpsState['supplierLedgers'],
          contracts: asArr<OpsState['contracts'][number]>(p.contracts).map((c) => ({
            ...c,
            paidAmount: Number(c.paidAmount || 0),
          })),
          customers: asArr<OpsState['customers'][number]>(p.customers),
          suppliers: asArr<OpsState['suppliers'][number]>(p.suppliers),
          representatives: asArr<OpsState['representatives'][number]>(p.representatives),
          lists: lists as OpsState['lists'],
          crud: asObj(p.crud) as OpsState['crud'],
        } as OpsState;

        if (shouldApplyDemoSeed(p)) {
          const seed = buildAfghanDemoSeed();
          return {
            ...normalized,
            suppliers: seed.suppliers,
            customers: seed.customers,
            representatives: seed.representatives as OpsState['representatives'],
            contracts: seed.contracts,
            lists: { ...(normalized.lists as Record<string, unknown>), ...seed.lists } as OpsState['lists'],
            warehouseEntities: seed.warehouseEntities,
            ports: seed.ports,
            wagons: seed.wagons,
            stockLots: seed.stockLots,
            purchaseOrders: seed.purchaseOrders,
            companyPurchases: seed.companyPurchases,
            purchaseInvoices: seed.purchaseInvoices,
            saleOrders: seed.saleOrders,
            saleDeliveries: seed.saleDeliveries,
            expenseEntries: seed.expenseEntries,
            contractPayments: seed.contractPayments,
            businessTransactions: seed.businessTransactions,
            supplierLedgers: seed.supplierLedgers as OpsState['supplierLedgers'],
            customerLedgers: seed.customerLedgers as OpsState['customerLedgers'],
          };
        }

        return normalized;
      },
    }
  )
);

export function emptyContract(company: CompanyKey = 'arya'): Omit<ContractRecord, 'id'> {
  return {
    number: '',
    supplierName: '',
    supplierId: 0,
    product: 'دیزل',
    productCode: 'DIESEL',
    unit: 'تن',
    totalQty: 0,
    arrived: 0,
    unloaded: 0,
    sold: 0,
    shortage: 0,
    waste: 0,
    sellable: 0,
    transit: 0,
    location: '',
    company,
    pricePerUnit: 0,
    paidAmount: 0,
    status: 'draft',
    wagons: 0,
    notes: '',
  };
}
