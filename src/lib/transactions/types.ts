import type { CompanyKey } from '@/lib/demo-data';

export type TransactionStatus =
  | 'draft'
  | 'pending_approval'
  | 'posted'
  | 'reversed'
  | 'voided';

export type TransactionType =
  | 'CUSTOMER_RECEIPT'
  | 'CUSTOMER_PAYMENT'
  | 'CUSTOMER_SALE'
  | 'CUSTOMER_DELIVERY'
  | 'CUSTOMER_RETURN'
  | 'CUSTOMER_RESALE'
  | 'CASH_SALE'
  | 'SUPPLIER_PAYMENT'
  | 'SUPPLIER_RECEIPT'
  | 'SUPPLIER_PURCHASE'
  | 'CONTRACT_PAYMENT'
  | 'CONTRACT_EXPENSE'
  | 'STOCK_IN'
  | 'STOCK_OUT'
  | 'WAREHOUSE_TRANSFER'
  | 'STOCK_ADJUSTMENT'
  | 'EXPENSE'
  | 'INCOME'
  | 'CASH_TRANSFER'
  | 'BANK_TRANSFER'
  | 'EXCHANGE_RECEIPT'
  | 'EXCHANGE_PAYMENT'
  | 'CURRENCY_EXCHANGE'
  | 'PURCHASE_ORDER'
  | 'COMPANY_PURCHASE'
  | 'PURCHASE_INVOICE'
  | 'GOODS_RECEIPT'
  | 'SUPPLIER_INVOICE'
  | 'GENERAL_JOURNAL'
  | 'WAGON_UNLOAD';

export type TxnTypeMeta = {
  type: TransactionType;
  fa: string;
  en: string;
  group: 'customer' | 'supplier' | 'contract' | 'inventory' | 'finance' | 'exchange' | 'purchase' | 'general';
  needsApproval?: boolean;
  journalOp: string;
};

export const TRANSACTION_TYPE_CATALOG: TxnTypeMeta[] = [
  { type: 'CUSTOMER_RECEIPT', fa: 'دریافت از مشتری', en: 'Customer receipt', group: 'customer', journalOp: 'receipt' },
  { type: 'CUSTOMER_PAYMENT', fa: 'پرداخت به مشتری', en: 'Customer payment', group: 'customer', journalOp: 'payment' },
  { type: 'CUSTOMER_SALE', fa: 'فروش به مشتری', en: 'Customer sale', group: 'customer', journalOp: 'sale' },
  { type: 'CUSTOMER_DELIVERY', fa: 'تحویل به مشتری', en: 'Customer delivery', group: 'customer', journalOp: 'loading' },
  { type: 'CUSTOMER_RETURN', fa: 'برگشت مشتری', en: 'Customer return', group: 'customer', journalOp: 'sale' },
  { type: 'CUSTOMER_RESALE', fa: 'فروش مجدد مشتری', en: 'Customer resale', group: 'customer', journalOp: 'sale' },
  { type: 'CASH_SALE', fa: 'فروش نقدی سریع', en: 'Cash sale', group: 'customer', journalOp: 'sale' },
  { type: 'SUPPLIER_PAYMENT', fa: 'پرداخت به تأمین‌کننده', en: 'Supplier payment', group: 'supplier', needsApproval: true, journalOp: 'payment' },
  { type: 'SUPPLIER_RECEIPT', fa: 'دریافت از تأمین‌کننده', en: 'Supplier receipt', group: 'supplier', journalOp: 'receipt' },
  { type: 'SUPPLIER_PURCHASE', fa: 'خرید از تأمین‌کننده', en: 'Supplier purchase', group: 'supplier', journalOp: 'purchase' },
  { type: 'CONTRACT_PAYMENT', fa: 'پرداخت قرارداد', en: 'Contract payment', group: 'contract', needsApproval: true, journalOp: 'payment' },
  { type: 'CONTRACT_EXPENSE', fa: 'مصرف قرارداد', en: 'Contract expense', group: 'contract', journalOp: 'expense' },
  { type: 'STOCK_IN', fa: 'ورود موجودی', en: 'Stock in', group: 'inventory', journalOp: 'unload' },
  { type: 'STOCK_OUT', fa: 'خروج موجودی', en: 'Stock out', group: 'inventory', journalOp: 'loading' },
  { type: 'WAREHOUSE_TRANSFER', fa: 'انتقال ذخیره', en: 'Warehouse transfer', group: 'inventory', journalOp: 'transfer' },
  { type: 'STOCK_ADJUSTMENT', fa: 'تعدیل موجودی', en: 'Stock adjustment', group: 'inventory', needsApproval: true, journalOp: 'other' },
  { type: 'EXPENSE', fa: 'مصرف', en: 'Expense', group: 'finance', needsApproval: true, journalOp: 'expense' },
  { type: 'INCOME', fa: 'درآمد', en: 'Income', group: 'finance', journalOp: 'receipt' },
  { type: 'CASH_TRANSFER', fa: 'انتقال نقد', en: 'Cash transfer', group: 'finance', journalOp: 'transfer' },
  { type: 'BANK_TRANSFER', fa: 'انتقال بانکی', en: 'Bank transfer', group: 'finance', journalOp: 'transfer' },
  { type: 'EXCHANGE_RECEIPT', fa: 'دریافت صرافی', en: 'Exchange receipt', group: 'exchange', journalOp: 'receipt' },
  { type: 'EXCHANGE_PAYMENT', fa: 'پرداخت صرافی', en: 'Exchange payment', group: 'exchange', journalOp: 'payment' },
  { type: 'CURRENCY_EXCHANGE', fa: 'تبدیل ارز', en: 'Currency exchange', group: 'exchange', journalOp: 'settlement' },
  { type: 'PURCHASE_ORDER', fa: 'سفارش خرید', en: 'Purchase order', group: 'purchase', journalOp: 'purchase' },
  { type: 'COMPANY_PURCHASE', fa: 'دریافت خرید', en: 'Goods receipt', group: 'purchase', journalOp: 'purchase' },
  { type: 'PURCHASE_INVOICE', fa: 'بل خرید', en: 'Purchase invoice', group: 'purchase', journalOp: 'purchase' },
  { type: 'GOODS_RECEIPT', fa: 'رسید کالا', en: 'Goods receipt', group: 'purchase', journalOp: 'unload' },
  { type: 'SUPPLIER_INVOICE', fa: 'بل تأمین‌کننده', en: 'Supplier invoice', group: 'supplier', journalOp: 'purchase' },
  { type: 'GENERAL_JOURNAL', fa: 'ثبت عمومی', en: 'General journal', group: 'general', needsApproval: true, journalOp: 'other' },
  { type: 'WAGON_UNLOAD', fa: 'تخلیه واگن', en: 'Wagon unload', group: 'inventory', journalOp: 'unload' },
];

export function txnTypeMeta(type: TransactionType): TxnTypeMeta {
  return (
    TRANSACTION_TYPE_CATALOG.find((t) => t.type === type) || {
      type,
      fa: type,
      en: type,
      group: 'general',
      journalOp: 'other',
    }
  );
}

export type PaymentMethod = 'cash' | 'bank' | 'exchange';

export type TransactionPaymentLine = {
  id: number;
  method: PaymentMethod;
  accountLabel: string;
  accountId?: number;
  currency: string;
  amount: number;
  exchangeRate?: number;
  baseAmount?: number;
};

export type TransactionAllocationLine = {
  id: number;
  contractId?: number;
  contractNumber?: string;
  invoiceId?: number;
  invoiceNumber?: string;
  /** Customer receivable target (sale order today; sales invoice later). */
  saleOrderId?: number;
  saleOrderCode?: string;
  partyId?: number;
  amount: number;
  isOnAccount: boolean;
  /** advance | on_account | contract | invoice | sale */
  kind?: 'contract' | 'invoice' | 'on_account' | 'advance' | 'sale';
  notes?: string;
};

export type BusinessTransaction = {
  id: number;
  transactionNumber: string;
  company: CompanyKey;
  transactionType: TransactionType;
  transactionDate: string;
  status: TransactionStatus;
  description: string;
  currency: string;
  amount: number;
  settlementCurrency?: string;
  settlementAmount?: number;
  exchangeRate?: number;
  baseCurrencyAmount?: number;
  exchangeGainLoss?: number;
  customerId?: number;
  customerName?: string;
  supplierId?: number;
  supplierName?: string;
  contractId?: number;
  contractNumber?: string;
  partyId?: number;
  partyNumber?: string;
  warehouseId?: number;
  warehouseName?: string;
  exchangeHouseId?: number;
  saleOrderId?: number;
  productCode?: string;
  productName?: string;
  unit?: string;
  qty?: number;
  unitPrice?: number;
  sourceModule?: string;
  sourceEntityType?: string;
  sourceEntityId?: number;
  idempotencyKey?: string;
  reversedTransactionId?: number;
  journalEntryId?: number;
  paymentLines: TransactionPaymentLine[];
  allocations: TransactionAllocationLine[];
  createdBy: string;
  approvedBy?: string;
  postedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateTxnInput = {
  type: TransactionType;
  company: CompanyKey;
  date: string;
  description?: string;
  amount: number;
  currency?: string;
  settlementCurrency?: string;
  settlementAmount?: number;
  exchangeRate?: number;
  customerId?: number;
  customerName?: string;
  supplierId?: number;
  supplierName?: string;
  contractId?: number;
  contractNumber?: string;
  partyId?: number;
  partyNumber?: string;
  warehouseId?: number;
  warehouseName?: string;
  exchangeHouseId?: number;
  saleOrderId?: number;
  stockLotId?: number;
  productCode?: string;
  productName?: string;
  unit?: string;
  qty?: number;
  unitPrice?: number;
  vehicle?: string;
  cashAccountLabel?: string;
  sourceModule?: string;
  sourceEntityId?: number;
  idempotencyKey?: string;
  createdBy?: string;
  autoPost?: boolean;
  /** When true, sensitive types stay pending_approval instead of posting. */
  requireApproval?: boolean;
  paymentLines?: Array<Omit<TransactionPaymentLine, 'id'>>;
  allocations?: Array<Omit<TransactionAllocationLine, 'id'>>;
  /** Extra domain payload */
  meta?: Record<string, unknown>;
};

export type SequencePrefix =
  | 'TXN'
  | 'JR'
  | 'RC'
  | 'PAY'
  | 'SALE'
  | 'DEL'
  | 'EXP'
  | 'TRF'
  | 'PO'
  | 'INV';

export function sequencePrefixForType(type: TransactionType): SequencePrefix {
  switch (type) {
    case 'CUSTOMER_RECEIPT':
    case 'SUPPLIER_RECEIPT':
    case 'EXCHANGE_RECEIPT':
      return 'RC';
    case 'CUSTOMER_PAYMENT':
    case 'SUPPLIER_PAYMENT':
    case 'CONTRACT_PAYMENT':
    case 'EXCHANGE_PAYMENT':
      return 'PAY';
    case 'CUSTOMER_SALE':
    case 'CASH_SALE':
      return 'SALE';
    case 'CUSTOMER_DELIVERY':
      return 'DEL';
    case 'EXPENSE':
    case 'CONTRACT_EXPENSE':
      return 'EXP';
    case 'WAREHOUSE_TRANSFER':
      return 'TRF';
    case 'PURCHASE_ORDER':
      return 'PO';
    case 'PURCHASE_INVOICE':
    case 'COMPANY_PURCHASE':
      return 'INV';
    default:
      return 'JR';
  }
}
