import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '@/db/schema';
import { accountingVoucherLines, accountingVouchers } from '@/db/schema';
import { accountName } from '@/lib/accounting/chart-of-accounts';
import {
  assertBalanced,
  type BalancedVoucher,
  type PostingInput,
  buildVoucherLines,
} from '@/lib/accounting/posting';
import type { VoucherLineDraft } from '@/lib/accounting/chart-of-accounts';
import { nextDocNumber } from './document-sequence';

type Tx = NodePgDatabase<typeof schema>;

export type InsertVoucherInput = {
  companyKey: string;
  companyId: number;
  voucherDate: string;
  transactionId: number;
  transactionNumber: string;
  description?: string | null;
  currency?: string;
  createdBy: number;
  voucherType?: 'auto' | 'general_journal';
  lines?: VoucherLineDraft[];
  posting?: PostingInput;
};

/**
 * Insert balanced accounting voucher + lines. Backend-enforced debit=credit.
 */
export async function insertAccountingVoucher(tx: Tx, input: InsertVoucherInput) {
  let voucher: BalancedVoucher;
  if (input.lines?.length) {
    voucher = assertBalanced(input.lines);
  } else if (input.posting) {
    voucher = buildVoucherLines(input.posting);
  } else {
    throw new Error('خطوط سند یا postingInput الزامی است');
  }

  const voucherNumber = await nextDocNumber(tx, input.companyKey, 'AV');
  const [av] = await tx
    .insert(accountingVouchers)
    .values({
      voucherNumber,
      companyKey: input.companyKey,
      companyId: input.companyId,
      voucherDate: input.voucherDate,
      transactionId: input.transactionId,
      transactionNumber: input.transactionNumber,
      voucherType: input.voucherType || 'auto',
      description: input.description,
      currency: input.currency || 'USD',
      totalDebit: String(voucher.totalDebit),
      totalCredit: String(voucher.totalCredit),
      status: 'posted',
      createdBy: input.createdBy,
    })
    .returning();

  let sort = 0;
  for (const l of voucher.lines) {
    await tx.insert(accountingVoucherLines).values({
      voucherId: av.id,
      accountCode: l.accountCode,
      accountName: accountName(l.accountCode),
      debit: String(l.debit),
      credit: String(l.credit),
      currency: l.currency || input.currency || 'USD',
      memo: l.memo,
      sortOrder: sort++,
    });
  }

  return { voucherId: av.id, voucherNumber: av.voucherNumber, ...voucher };
}
