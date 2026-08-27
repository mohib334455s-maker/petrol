import type { CompanyKey } from '@/lib/demo-data';
import type { PurchaseKind } from '@/lib/purchase-architecture';

export type PurchaseStatus = 'pending' | 'approved' | 'completed' | 'cancelled';

export const PURCHASE_STATUSES: PurchaseStatus[] = [
  'pending',
  'approved',
  'completed',
  'cancelled',
];

export const PURCHASE_STATUS_META: Record<
  PurchaseStatus,
  { fa: string; en: string; variant: 'warning' | 'info' | 'success' | 'danger' }
> = {
  pending: { fa: 'در انتظار', en: 'Pending', variant: 'warning' },
  approved: { fa: 'تأیید شده', en: 'Approved', variant: 'info' },
  completed: { fa: 'تکمیل', en: 'Completed', variant: 'success' },
  cancelled: { fa: 'لغو', en: 'Cancelled', variant: 'danger' },
};

export type PurchaseOrder = {
  id: number;
  code: string;
  /** Shared reference across PO → Goods Receipt → Invoice */
  chainRef: string;
  /** normal = ad-hoc; contract_import_ref = internal reference only */
  purchaseKind: PurchaseKind;
  date: string;
  expectedDate: string;
  supplier: string;
  supplierId: number;
  product: string;
  productCode: string;
  qty: number;
  unit: string;
  unitPrice: number;
  amount: number;
  currency: string;
  company: CompanyKey;
  status: PurchaseStatus;
  notes: string;
  contractId?: number;
  contractNumber?: string;
};

export type PurchaseInvoice = {
  id: number;
  purchaseOrderId?: number;
  companyPurchaseId?: number;
  goodsReceiptId?: number;
  poCode: string;
  chainRef: string;
  code: string;
  date: string;
  dueDate: string;
  supplier: string;
  supplierId: number;
  product: string;
  qty: number;
  amount: number;
  paid: number;
  balance: number;
  currency: string;
  company: CompanyKey;
  status: PurchaseStatus;
  notes: string;
  journalEntryId?: number;
  contractId?: number;
  contractNumber?: string;
  partyId?: number;
  partyNumber?: string;
  transactionId?: number;
};

/** Goods Receipt (UI: دریافت خرید) — inventory on confirm */
export type CompanyPurchase = {
  id: number;
  purchaseOrderId: number;
  invoiceId: number;
  poCode: string;
  chainRef: string;
  number: string;
  date: string;
  seller: string;
  supplierId: number;
  product: string;
  productCode: string;
  qty: number;
  receivedQty?: number;
  rejectedQty?: number;
  unit: string;
  rate: number;
  amount: number;
  currency: string;
  freight: number;
  otherCosts: number;
  paid: number;
  balance: number;
  location: string;
  warehouseId?: number;
  warehouseName?: string;
  stockLotId?: number;
  contract: string;
  company: CompanyKey;
  status: PurchaseStatus;
  notes: string;
  journalEntryId?: number;
  isGoodsReceipt?: boolean;
};

export type GoodsStat = {
  qty: number;
  unit: string;
  amount: number;
  paid: number;
  lastDate: string;
  txnCount: number;
};

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}
