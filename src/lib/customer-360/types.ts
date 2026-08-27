import type { CompanyKey } from '@/lib/demo-data';

export type CreditStatus = 'good' | 'attention' | 'overdue' | 'blocked';

export type CustomerListRow = {
  id: number;
  code: string;
  name: string;
  phone: string;
  address?: string;
  companyLabel: string;
  status: string;
  cashPosition: number;
  /** Positive = customer owes us (receivable). */
  receivable: number;
  advance: number;
  goodsRemainingQty: number;
  goodsRemainingValue: number;
  lastTxn: string;
  lastPayment: string | null;
  creditStatus: CreditStatus;
  creditLimit: number;
};

/** Commodity exposure — one row per customer × product (± warehouse). */
export type GoodsPositionRow = {
  key: string;
  customerId: number;
  customerName: string;
  customerCode: string;
  productCode: string;
  productName: string;
  company: CompanyKey;
  warehouseId?: number;
  warehouseName?: string;
  purchasedQty: number;
  deliveredQty: number;
  remainingQty: number;
  unit: string;
  unitPrice: number;
  remainingValue: number;
  lastMoveDate: string | null;
};

export type ExposureRow = {
  customerId: number;
  customerName: string;
  customerCode: string;
  cashReceivable: number;
  advance: number;
  goodsRemainingQty: number;
  goodsRemainingValue: number;
  goodsSummary: string;
  creditStatus: CreditStatus;
  riskTone: 'normal' | 'attention' | 'overdue' | 'severe';
};

export type AgingBucket = {
  notDue: number;
  d1_30: number;
  d31_60: number;
  d61_90: number;
  d90plus: number;
};

export type ArAgingRow = {
  customerId: number;
  customerName: string;
  customerCode: string;
  currency: string;
  totalReceivable: number;
  overdue: number;
  lastPayment: string | null;
  creditStatus: CreditStatus;
} & AgingBucket;

export type OpenReceivableLine = {
  key: string;
  kind: 'sale' | 'invoice';
  id: number;
  code: string;
  date: string;
  dueDate?: string;
  currency: string;
  amount: number;
  paid: number;
  outstanding: number;
  description: string;
  company: CompanyKey;
  saleOrderId?: number;
  invoiceId?: number;
};

export type CustomerOverview = {
  customerId: number;
  totalSales: number;
  totalPaid: number;
  outstanding: number;
  advance: number;
  overdue: number;
  purchasedQty: number;
  deliveredQty: number;
  remainingQty: number;
  remainingValue: number;
  openSales: number;
  pendingDeliveryQty: number;
  lastSale: string | null;
  lastDelivery: string | null;
  lastReceipt: string | null;
  creditStatus: CreditStatus;
  creditLimit: number;
};

export type CashLedgerLine = {
  date: string;
  txnId?: number;
  txnNumber?: string;
  type: string;
  reference: string;
  debit: number;
  credit: number;
  currency: string;
  runningBalance: number;
  saleOrInvoice?: string;
  description: string;
};

export type GoodsLedgerLine = {
  date: string;
  productCode: string;
  productName: string;
  type: string;
  qtyIn: number;
  qtyOut: number;
  remaining: number;
  saleCode?: string;
  deliveryCode?: string;
  warehouseName?: string;
  lotId?: number;
  reference: string;
};

export type TimelineEvent = {
  id: string;
  date: string;
  kind: string;
  title: string;
  detail?: string;
  href?: string;
};

export type CustomerStatement = {
  customerId: number;
  customerName: string;
  from: string;
  to: string;
  company: CompanyKey | 'both';
  cash: {
    opening: number;
    sales: number;
    payments: number;
    returns: number;
    adjustments: number;
    closing: number;
  };
  goods: {
    openingQty: number;
    purchased: number;
    delivered: number;
    resold: number;
    returned: number;
    closingQty: number;
  };
  lines: CashLedgerLine[];
  goodsLines: GoodsLedgerLine[];
};
