import type { CompanyKey } from '@/lib/demo-data';
import { todayIso } from '@/lib/purchase-flow';

export type SaleStatus = 'draft' | 'confirmed' | 'partially_delivered' | 'delivered' | 'cancelled';
export type DeliveryStatus = 'draft' | 'dispatched' | 'delivered' | 'cancelled';

export type SaleOrder = {
  id: number;
  code: string;
  date: string;
  customerId: number;
  customerName: string;
  productCode: string;
  productName: string;
  unit: string;
  qty: number;
  deliveredQty: number;
  unitPrice: number;
  amount: number;
  /** Settlement currency (default USD). */
  currency?: string;
  /** Cash/receipts allocated to this sale (receivable settlement). */
  paidAmount?: number;
  company: CompanyKey;
  contractId?: number;
  contractNumber?: string;
  partyId?: number;
  partyNumber?: string;
  stockLotId?: number;
  warehouseId?: number;
  warehouseName?: string;
  status: SaleStatus;
  notes: string;
  chainRef: string;
};

export type SaleDelivery = {
  id: number;
  code: string;
  saleOrderId: number;
  saleCode: string;
  chainRef: string;
  date: string;
  qty: number;
  customerId: number;
  customerName: string;
  productCode: string;
  productName: string;
  unit: string;
  stockLotId?: number;
  warehouseId?: number;
  warehouseName?: string;
  vehicle?: string;
  company: CompanyKey;
  status: DeliveryStatus;
  notes: string;
};

export function saleRemaining(s: Pick<SaleOrder, 'qty' | 'deliveredQty'>) {
  return Math.max(0, (Number(s.qty) || 0) - (Number(s.deliveredQty) || 0));
}

export function deriveSaleStatus(s: Pick<SaleOrder, 'qty' | 'deliveredQty' | 'status'>): SaleStatus {
  if (s.status === 'cancelled' || s.status === 'draft') return s.status;
  const rem = saleRemaining(s);
  if (rem <= 0.0001) return 'delivered';
  if ((Number(s.deliveredQty) || 0) > 0) return 'partially_delivered';
  return 'confirmed';
}

export function emptySaleOrder(partial?: Partial<SaleOrder>): Omit<SaleOrder, 'id'> {
  const date = todayIso();
  return {
    code: '',
    date,
    customerId: 0,
    customerName: '',
    productCode: '',
    productName: '',
    unit: 'تن',
    qty: 0,
    deliveredQty: 0,
    unitPrice: 0,
    amount: 0,
    company: 'arya',
    status: 'draft',
    notes: '',
    chainRef: '',
    ...partial,
  };
}

/** Inventory three-number model */
export function lotPhysical(qty: number) {
  return Math.max(0, Number(qty) || 0);
}

export function lotAvailable(qty: number, reserved: number) {
  return Math.max(0, lotPhysical(qty) - (Number(reserved) || 0));
}

export function canSellQty(available: number, want: number) {
  return want > 0 && want <= available + 0.0001;
}

export function canDeliverQty(reservedOrRemaining: number, want: number) {
  return want > 0 && want <= reservedOrRemaining + 0.0001;
}

/** Financial receivable document — separate from commercial Sale Order. */
export type SalesInvoiceStatus = 'draft' | 'posted' | 'partial' | 'paid' | 'cancelled';

export type SalesInvoice = {
  id: number;
  code: string;
  date: string;
  dueDate?: string;
  customerId: number;
  customerName: string;
  saleOrderId?: number;
  saleCode?: string;
  amount: number;
  paidAmount: number;
  currency: string;
  company: CompanyKey;
  status: SalesInvoiceStatus;
  notes: string;
  chainRef: string;
};

export function invoiceOutstanding(inv: Pick<SalesInvoice, 'amount' | 'paidAmount'>) {
  return Math.max(0, Math.round(((Number(inv.amount) || 0) - (Number(inv.paidAmount) || 0)) * 100) / 100);
}

export function deriveInvoiceStatus(inv: Pick<SalesInvoice, 'amount' | 'paidAmount' | 'status'>): SalesInvoiceStatus {
  if (inv.status === 'cancelled' || inv.status === 'draft') return inv.status;
  const due = invoiceOutstanding(inv);
  if (due <= 0.01) return 'paid';
  if ((Number(inv.paidAmount) || 0) > 0.01) return 'partial';
  return 'posted';
}

export function emptySalesInvoice(partial?: Partial<SalesInvoice>): Omit<SalesInvoice, 'id'> {
  return {
    code: '',
    date: todayIso(),
    customerId: 0,
    customerName: '',
    amount: 0,
    paidAmount: 0,
    currency: 'USD',
    company: 'arya',
    status: 'draft',
    notes: '',
    chainRef: '',
    ...partial,
  };
}
