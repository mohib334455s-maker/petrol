import type { CompanyKey } from '@/lib/demo-data';
import type { TransactionType } from '@/lib/transactions/types';
import type { JournalFormValues } from '@/lib/journal/submit';

/** Default PG company ids from seed — override via env if needed */
const DEFAULT_COMPANY_IDS: Record<CompanyKey, number> = {
  arya: Number(process.env.NEXT_PUBLIC_COMPANY_ID_ARYA || 1),
  turkmen: Number(process.env.NEXT_PUBLIC_COMPANY_ID_TURKMEN || 2),
};

export function companyIdForKey(key: CompanyKey): number {
  return DEFAULT_COMPANY_IDS[key] || 1;
}

export function companyKeyForId(id: number): CompanyKey {
  if (id === DEFAULT_COMPANY_IDS.turkmen) return 'turkmen';
  return 'arya';
}

/** Financial transaction types routed through PostgreSQL API */
export const PG_FINANCIAL_TYPES = new Set([
  'CUSTOMER_RECEIPT',
  'CUSTOMER_PAYMENT',
  'SUPPLIER_PAYMENT',
  'CONTRACT_PAYMENT',
  'SUPPLIER_RECEIPT',
  'SUPPLIER_INVOICE',
  'PURCHASE_INVOICE',
  'EXPENSE',
  'CONTRACT_EXPENSE',
  'INCOME',
  'GENERAL_JOURNAL',
  'CASH_TRANSFER',
  'BANK_TRANSFER',
]);

export type PostTransactionPayload = {
  type: string;
  companyKey: CompanyKey;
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
  allowAdvance?: boolean;
  cashAccountCode?: string;
  bankAccountCode?: string;
  allocations?: Array<{
    amount: number;
    contractId?: number;
    contractNumber?: string;
    invoiceId?: number;
    invoiceNumber?: string;
    invoiceOutstanding?: number;
    partyId?: number;
    kind?: string;
    isOnAccount?: boolean;
    notes?: string;
  }>;
  paymentLines?: Array<{
    method: 'cash' | 'bank' | 'exchange';
    accountLabel?: string;
    accountId?: number;
    currency?: string;
    amount: number;
  }>;
  gjLines?: Array<{
    accountCode: string;
    debit: number;
    credit: number;
    currency?: string;
    memo?: string;
  }>;
};

export type PostTransactionResult = {
  ok: boolean;
  transactionId?: number;
  transactionNumber?: string;
  voucherId?: number;
  voucherNumber?: string;
  error?: string;
};

export function journalValuesToPgPayload(
  type: TransactionType,
  company: CompanyKey,
  date: string,
  values: JournalFormValues,
  idempotencyKey: string
): PostTransactionPayload | null {
  if (!PG_FINANCIAL_TYPES.has(type)) return null;
  const amount = Number(values.amount || 0);
  const payload: PostTransactionPayload = {
    type,
    companyKey: company,
    companyId: companyIdForKey(company),
    date,
    amount,
    currency: values.currency || 'USD',
    description: values.description,
    idempotencyKey,
    allowAdvance: values.keepOnAccount,
  };

  if (values.customerId) {
    payload.customerId = Number(values.customerId);
    payload.customerName = values.customerName;
  }
  if (values.supplierId) {
    payload.supplierId = Number(values.supplierId);
    payload.supplierName = values.supplierName;
  }
  if (values.contractId) payload.contractId = Number(values.contractId);
  if (values.partyId) payload.partyId = Number(values.partyId);

  if (values.cashLabel || values.sourceAccount) {
    payload.paymentLines = [
      {
        method: (values.paymentMethod as 'cash' | 'bank' | 'exchange') || 'cash',
        accountLabel: values.cashLabel || values.sourceAccount,
        amount,
        currency: values.currency || 'USD',
      },
    ];
  }

  if (values.allocations?.length) {
    payload.allocations = values.allocations.map((a) => ({
      amount: a.amount,
      contractId: a.contractId,
      contractNumber: a.contractNumber,
      invoiceId: a.invoiceId,
      invoiceNumber: a.invoiceNumber,
      partyId: a.partyId,
      kind: a.kind,
      isOnAccount: a.isOnAccount,
      notes: a.notes,
    }));
  }

  if (type === 'GENERAL_JOURNAL' && values.gjLines?.length) {
    payload.gjLines = values.gjLines.map((l) => ({
      accountCode: l.account,
      debit: Number(l.debit || 0),
      credit: Number(l.credit || 0),
      currency: l.currency || 'USD',
    }));
  }

  return payload;
}

export async function postTransactionViaApi(
  payload: PostTransactionPayload
): Promise<PostTransactionResult> {
  try {
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, error: data.error || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      transactionId: data.transactionId,
      transactionNumber: data.transactionNumber,
      voucherId: data.voucherId,
      voucherNumber: data.voucherNumber,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error' };
  }
}

export async function patchTransactionViaApi(
  id: number,
  body: { description?: string; transactionDate?: string }
): Promise<PostTransactionResult> {
  try {
    const res = await fetch(`/api/transactions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || `HTTP ${res.status}` };
    return { ok: true, transactionId: id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error' };
  }
}

export async function voidTransactionViaApi(id: number): Promise<PostTransactionResult> {
  try {
    const res = await fetch(`/api/transactions/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || `HTTP ${res.status}` };
    return { ok: true, transactionId: id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error' };
  }
}
