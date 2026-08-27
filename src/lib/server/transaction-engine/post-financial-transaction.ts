import { and, desc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '@/db/schema';
import {
  businessTransactions,
  customerLedger,
  customers,
  purchaseInvoicesDb,
  suppliers,
  supplierLedger,
  transactionAllocations,
  transactionPaymentLines,
} from '@/db/schema';
import {
  assertInvoiceAllocation,
  assertPaymentAllocations,
} from '@/lib/server/business-guards';
import { ApiError } from '@/lib/server/api-helpers';
import { txnTypeMeta } from '@/lib/transactions/types';
import type { TransactionType } from '@/lib/transactions/types';
import { insertAccountingVoucher } from './accounting-voucher';
import { insertAuditEvent } from './audit';
import { nextDocNumber } from './document-sequence';
import type { PostFinancialTransactionInput, PostFinancialTransactionResult } from './types';

type Tx = NodePgDatabase<typeof schema>;

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

async function lastCustomerCashBalance(tx: Tx, customerId: number, companyId: number) {
  const rows = await tx
    .select({ cashBalance: customerLedger.cashBalance })
    .from(customerLedger)
    .where(and(eq(customerLedger.customerId, customerId), eq(customerLedger.companyId, companyId)))
    .orderBy(desc(customerLedger.id))
    .limit(1);
  return Number(rows[0]?.cashBalance || 0);
}

async function lastSupplierCashBalance(tx: Tx, supplierId: number, companyId: number) {
  const rows = await tx
    .select({ cashBalance: supplierLedger.cashBalance })
    .from(supplierLedger)
    .where(and(eq(supplierLedger.supplierId, supplierId), eq(supplierLedger.companyId, companyId)))
    .orderBy(desc(supplierLedger.id))
    .limit(1);
  return Number(rows[0]?.cashBalance || 0);
}

function permissionForType(type: TransactionType): string {
  switch (type) {
    case 'CUSTOMER_RECEIPT':
      return 'customer.receive_payment';
    case 'CUSTOMER_PAYMENT':
      return 'payment.create';
    case 'SUPPLIER_PAYMENT':
    case 'CONTRACT_PAYMENT':
      return 'supplier.payment.create';
    case 'GENERAL_JOURNAL':
      return 'accounting.post';
    case 'EXPENSE':
    case 'CONTRACT_EXPENSE':
      return 'payment.create';
    default:
      return 'payment.create';
  }
}

export { permissionForType };

/**
 * Post a financial business transaction atomically:
 * TXN → payment lines → allocations → sub-ledgers → GL voucher → audit
 */
export async function postFinancialTransaction(
  tx: Tx,
  input: PostFinancialTransactionInput
): Promise<PostFinancialTransactionResult> {
  const amount = round2(Number(input.amount || 0));
  if (amount <= 0 && input.type !== 'GENERAL_JOURNAL') {
    throw new ApiError(400, 'مبلغ باید بزرگ‌تر از صفر باشد');
  }

  if (input.idempotencyKey) {
    const dup = await tx
      .select()
      .from(businessTransactions)
      .where(eq(businessTransactions.idempotencyKey, input.idempotencyKey))
      .limit(1);
    if (dup[0] && dup[0].status !== 'reversed' && dup[0].status !== 'voided') {
      const vouchers = await tx
        .select()
        .from(schema.accountingVouchers)
        .where(eq(schema.accountingVouchers.transactionId, dup[0].id))
        .limit(1);
      return {
        transactionId: dup[0].id,
        transactionNumber: dup[0].transactionNumber,
        voucherId: vouchers[0]?.id || 0,
        voucherNumber: vouchers[0]?.voucherNumber || '',
      };
    }
  }

  const meta = txnTypeMeta(input.type);
  const needsApproval = meta.needsApproval && input.type !== 'GENERAL_JOURNAL';
  const status = needsApproval ? 'pending_approval' : 'posted';

  const txnNumber = await nextDocNumber(tx, input.companyKey, 'TXN');

  if (input.customerId != null) {
    const cust = await tx
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.id, input.customerId))
      .limit(1);
    if (!cust[0]) {
      throw new ApiError(
        400,
        'مشتری انتخاب‌شده در سرور یافت نشد. از لیست مشتریان PostgreSQL استفاده کنید.'
      );
    }
  }
  if (input.supplierId != null) {
    const sup = await tx
      .select({ id: suppliers.id })
      .from(suppliers)
      .where(eq(suppliers.id, input.supplierId))
      .limit(1);
    if (!sup[0]) {
      throw new ApiError(
        400,
        'تأمین‌کننده انتخاب‌شده در سرور یافت نشد. از لیست PostgreSQL استفاده کنید.'
      );
    }
  }

  const paymentLines =
    input.paymentLines?.length && input.paymentLines.length > 0
      ? input.paymentLines
      : amount > 0
        ? [{ method: 'cash' as const, accountLabel: 'صندوق اصلی', amount, currency: input.currency || 'USD' }]
        : [];

  if (paymentLines.length) {
    assertPaymentAllocations({
      paymentAmount: amount,
      allocations: (input.allocations || []).map((a) => ({ amount: a.amount })),
    });
  }

  // Invoice allocation concurrency: lock invoice rows
  for (const a of input.allocations || []) {
    if (a.invoiceId != null) {
      const invRows = await tx
        .select()
        .from(purchaseInvoicesDb)
        .where(eq(purchaseInvoicesDb.id, a.invoiceId))
        .for('update');
      const inv = invRows[0];
      if (!inv) throw new ApiError(404, `بل ${a.invoiceId} یافت نشد`);
      const outstanding = a.invoiceOutstanding ?? Number(inv.balance);
      assertInvoiceAllocation({
        invoiceOutstanding: outstanding,
        allocateAmount: a.amount,
        allowAdvance: input.allowAdvance,
      });
    }
  }

  const [txn] = await tx
    .insert(businessTransactions)
    .values({
      transactionNumber: txnNumber,
      companyId: input.companyId,
      companyKey: input.companyKey,
      transactionType: input.type,
      transactionDate: input.date,
      status,
      description: input.description || meta.fa,
      currency: input.currency || 'USD',
      amount: String(amount),
      customerId: input.customerId,
      supplierId: input.supplierId,
      contractId: input.contractId,
      partyId: input.partyId,
      warehouseId: input.warehouseId,
      idempotencyKey: input.idempotencyKey,
      createdBy: input.userId,
      postedAt: status === 'posted' ? new Date() : undefined,
      payload: input.payload ?? null,
      sourceModule: 'transaction-engine',
    })
    .returning();

  let sort = 0;
  for (const pl of paymentLines) {
    await tx.insert(transactionPaymentLines).values({
      transactionId: txn.id,
      method: pl.method,
      accountLabel: pl.accountLabel,
      accountId: pl.accountId,
      currency: pl.currency || input.currency || 'USD',
      amount: String(pl.amount),
      sortOrder: sort++,
    });
  }

  for (const a of input.allocations || []) {
    const kind =
      a.kind ||
      (a.isOnAccount ? 'on_account' : a.invoiceId ? 'invoice' : a.contractId ? 'contract' : 'on_account');
    await tx.insert(transactionAllocations).values({
      transactionId: txn.id,
      contractId: a.contractId,
      contractNumber: a.contractNumber,
      invoiceId: a.invoiceId,
      invoiceNumber: a.invoiceNumber,
      partyId: a.partyId,
      amount: String(a.amount),
      isOnAccount: a.isOnAccount ?? kind === 'on_account',
      allocationKind: kind,
      notes: a.notes,
    });

    if (a.invoiceId != null && status === 'posted') {
      const invRows = await tx
        .select()
        .from(purchaseInvoicesDb)
        .where(eq(purchaseInvoicesDb.id, a.invoiceId))
        .for('update');
      const inv = invRows[0];
      if (inv) {
        const paid = round2(Number(inv.paid) + a.amount);
        const balance = round2(Math.max(0, Number(inv.amount) - paid));
        await tx
          .update(purchaseInvoicesDb)
          .set({ paid: String(paid), balance: String(balance) })
          .where(eq(purchaseInvoicesDb.id, a.invoiceId));
      }
    }
  }

  if (status === 'posted') {
    await applySubLedgerPostings(tx, input, txn.id, txn.transactionNumber, amount);
  }

  let voucherResult = { voucherId: 0, voucherNumber: '' };
  if (status === 'posted') {
    if (input.type === 'GENERAL_JOURNAL') {
      if (!input.gjLines?.length) {
        throw new ApiError(400, 'GENERAL_JOURNAL نیاز به خطوط دستی دارد');
      }
      voucherResult = await insertAccountingVoucher(tx, {
        companyKey: input.companyKey,
        companyId: input.companyId,
        voucherDate: input.date,
        transactionId: txn.id,
        transactionNumber: txn.transactionNumber,
        description: input.description,
        currency: input.currency,
        createdBy: input.userId,
        voucherType: 'general_journal',
        lines: input.gjLines.map((l) => ({
          accountCode: l.accountCode,
          debit: l.debit,
          credit: l.credit,
          currency: l.currency,
          memo: l.memo,
        })),
      });
    } else {
      voucherResult = await insertAccountingVoucher(tx, {
        companyKey: input.companyKey,
        companyId: input.companyId,
        voucherDate: input.date,
        transactionId: txn.id,
        transactionNumber: txn.transactionNumber,
        description: input.description || meta.fa,
        currency: input.currency,
        createdBy: input.userId,
        posting: {
          type: input.type,
          amount,
          currency: input.currency,
          cashAccountCode: input.cashAccountCode,
          bankAccountCode: input.bankAccountCode,
          description: input.description,
        },
      });
    }
  }

  await insertAuditEvent(tx, {
    userId: input.userId,
    userName: input.userName,
    action: `transaction.${input.type.toLowerCase()}`,
    entityType: 'business_transaction',
    entityId: txn.id,
    entityName: txn.transactionNumber,
    newValue: { type: input.type, amount, status, voucherNumber: voucherResult.voucherNumber },
    transactionId: txn.id,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    companyKey: input.companyKey,
  });

  return {
    transactionId: txn.id,
    transactionNumber: txn.transactionNumber,
    voucherId: voucherResult.voucherId,
    voucherNumber: voucherResult.voucherNumber,
  };
}

async function applySubLedgerPostings(
  tx: Tx,
  input: PostFinancialTransactionInput,
  transactionId: number,
  transactionNumber: string,
  amount: number
) {
  switch (input.type) {
    case 'CUSTOMER_RECEIPT': {
      if (!input.customerId) throw new ApiError(400, 'customerId الزامی است');
      const prevCash = await lastCustomerCashBalance(tx, input.customerId, input.companyId);
      const nextCash = round2(prevCash + amount);
      await tx.insert(customerLedger).values({
        transactionDate: input.date,
        companyId: input.companyId,
        customerId: input.customerId,
        counterparty: input.customerName,
        description: input.description || `دریافت ${amount}`,
        totalAmount: String(amount),
        cashBalance: String(nextCash),
        txnType: 'receipt',
        notes: transactionNumber,
        createdBy: input.userId,
      });
      break;
    }
    case 'CUSTOMER_PAYMENT': {
      if (!input.customerId) throw new ApiError(400, 'customerId الزامی است');
      const prevCash = await lastCustomerCashBalance(tx, input.customerId, input.companyId);
      const nextCash = round2(prevCash - amount);
      await tx.insert(customerLedger).values({
        transactionDate: input.date,
        companyId: input.companyId,
        customerId: input.customerId,
        counterparty: input.customerName,
        description: input.description || `پرداخت ${amount}`,
        totalAmount: String(amount),
        cashBalance: String(nextCash),
        txnType: 'payment',
        notes: transactionNumber,
        createdBy: input.userId,
      });
      break;
    }
    case 'SUPPLIER_PAYMENT':
    case 'CONTRACT_PAYMENT':
    case 'SUPPLIER_RECEIPT': {
      if (!input.supplierId) throw new ApiError(400, 'supplierId الزامی است');
      const isPayment = input.type !== 'SUPPLIER_RECEIPT';
      const prevCash = await lastSupplierCashBalance(tx, input.supplierId, input.companyId);
      const credit = isPayment ? amount : 0;
      const debit = isPayment ? 0 : amount;
      const nextCash = round2(prevCash + credit - debit);
      await tx.insert(supplierLedger).values({
        transactionDate: input.date,
        companyId: input.companyId,
        supplierId: input.supplierId,
        counterparty: input.supplierName,
        description: input.description || txnTypeMeta(input.type).fa,
        contractNumber: input.allocations?.[0]?.contractNumber,
        amount: String(amount),
        payment: String(isPayment ? amount : 0),
        cashBalance: String(nextCash),
        notes: transactionNumber,
        createdBy: input.userId,
      });
      break;
    }
    case 'SUPPLIER_INVOICE':
    case 'PURCHASE_INVOICE':
    case 'COMPANY_PURCHASE':
    case 'SUPPLIER_PURCHASE': {
      if (!input.supplierId) throw new ApiError(400, 'supplierId الزامی است');
      const prevCash = await lastSupplierCashBalance(tx, input.supplierId, input.companyId);
      const nextCash = round2(prevCash - amount);
      await tx.insert(supplierLedger).values({
        transactionDate: input.date,
        companyId: input.companyId,
        supplierId: input.supplierId,
        counterparty: input.supplierName,
        description: input.description || txnTypeMeta(input.type).fa,
        amount: String(amount),
        cashBalance: String(nextCash),
        notes: transactionNumber,
        createdBy: input.userId,
      });
      break;
    }
    default:
      break;
  }
}

/** Wrap postFinancialTransaction in a DB transaction */
export async function postFinancialTransactionAtomic(
  db: NodePgDatabase<typeof schema>,
  input: PostFinancialTransactionInput
) {
  return db.transaction(async (tx) => postFinancialTransaction(tx, input));
}
