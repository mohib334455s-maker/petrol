import type { TransactionType } from '@/lib/transactions/types';

export type AllocationInput = {
  amount: number;
  contractId?: number;
  contractNumber?: string;
  invoiceId?: number;
  invoiceNumber?: string;
  partyId?: number;
  kind?: 'contract' | 'invoice' | 'on_account' | 'advance' | 'sale';
  isOnAccount?: boolean;
  notes?: string;
  /** Required for invoice allocation concurrency check */
  invoiceOutstanding?: number;
};

export type PaymentLineInput = {
  method: 'cash' | 'bank' | 'exchange';
  accountLabel?: string;
  accountId?: number;
  currency?: string;
  amount: number;
};

export type PostFinancialTransactionInput = {
  type: TransactionType;
  companyKey: 'arya' | 'turkmen';
  companyId: number;
  date: string;
  amount: number;
  currency?: string;
  description?: string;
  customerId?: number;
  customerName?: string;
  supplierId?: number;
  supplierName?: string;
  contractId?: number;
  partyId?: number;
  warehouseId?: number;
  idempotencyKey?: string;
  userId: number;
  userName?: string;
  ipAddress?: string;
  userAgent?: string;
  allocations?: AllocationInput[];
  paymentLines?: PaymentLineInput[];
  allowAdvance?: boolean;
  /** GENERAL_JOURNAL manual lines */
  gjLines?: Array<{ accountCode: string; debit: number; credit: number; currency?: string; memo?: string }>;
  cashAccountCode?: string;
  bankAccountCode?: string;
  payload?: Record<string, unknown>;
};

export type PostFinancialTransactionResult = {
  transactionId: number;
  transactionNumber: string;
  voucherId: number;
  voucherNumber: string;
};
