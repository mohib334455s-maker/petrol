import { NextRequest, NextResponse } from 'next/server';
import { and, eq, gte, lte } from 'drizzle-orm';
import { db } from '@/db';
import { accountingVoucherLines, accountingVouchers } from '@/db/schema';
import { buildGeneralLedgerRows } from '@/lib/accounting/ledger';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';

export async function GET(request: NextRequest) {
  try {
    requireApiUser(request);
    requireDb();
    const { searchParams } = new URL(request.url);
    const companyKey = searchParams.get('companyKey') || undefined;
    const accountCode = searchParams.get('account');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const pageSize = Math.min(200, Math.max(1, Number(searchParams.get('pageSize') || 50)));

    if (!accountCode) {
      return NextResponse.json({ code: 'ACCOUNT_REQUIRED', messageFa: 'پارامتر account الزامی است', messageEn: 'The account parameter is required', error: 'پارامتر account الزامی است' }, { status: 400 });
    }

    const voucherConds = [];
    if (companyKey) voucherConds.push(eq(accountingVouchers.companyKey, companyKey));
    if (from) voucherConds.push(gte(accountingVouchers.voucherDate, from));
    if (to) voucherConds.push(lte(accountingVouchers.voucherDate, to));

    const vouchers = await db
      .select()
      .from(accountingVouchers)
      .where(voucherConds.length ? and(...voucherConds) : undefined);

    const voucherIds = vouchers.map((v) => v.id);
    if (!voucherIds.length) {
      return NextResponse.json({
        data: [],
        openingBalance: 0,
        closingBalance: 0,
        page,
        pageSize,
        empty: true,
        code: 'ACCOUNTING_LEDGER_EMPTY',
        messageFa: 'هنوز تراکنش حسابداری ثبت نشده است.',
        messageEn: 'No accounting transactions have been recorded yet.',
        message: ({ fa: 'هنوز تراکنش حسابداری ثبت نشده است.', en: 'No accounting transactions have been recorded yet.' }).fa,
      });
    }

    const lines = await db
      .select({
        id: accountingVoucherLines.id,
        voucherId: accountingVoucherLines.voucherId,
        accountCode: accountingVoucherLines.accountCode,
        debit: accountingVoucherLines.debit,
        credit: accountingVoucherLines.credit,
        memo: accountingVoucherLines.memo,
      })
      .from(accountingVoucherLines)
      .where(eq(accountingVoucherLines.accountCode, accountCode));

    const voucherById = Object.fromEntries(vouchers.map((v) => [v.id, v]));
    const joined = lines
      .filter((l) => voucherById[l.voucherId])
      .map((l) => {
        const v = voucherById[l.voucherId];
        return {
          date: v.voucherDate,
          voucherNumber: v.voucherNumber,
          accountCode: l.accountCode,
          debit: Number(l.debit),
          credit: Number(l.credit),
          memo: l.memo || undefined,
          transactionType: v.voucherType,
          reference: v.transactionNumber || undefined,
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.voucherNumber.localeCompare(b.voucherNumber));

    const { rows, openingBalance, closingBalance } = buildGeneralLedgerRows(joined, 0);
    const offset = (page - 1) * pageSize;
    const pageRows = rows.slice(offset, offset + pageSize);

    return NextResponse.json({
      data: pageRows,
      openingBalance,
      closingBalance,
      total: rows.length,
      page,
      pageSize,
      empty: rows.length === 0,
    });
  } catch (err) {
    return jsonError(err);
  }
}
