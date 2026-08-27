import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { accountingVoucherLines, accountingVouchers } from '@/db/schema';
import { buildBalanceSheetFromLedger } from '@/lib/accounting/ledger';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';

export async function GET(request: NextRequest) {
  try {
    requireApiUser(request);
    requireDb();
    const { searchParams } = new URL(request.url);
    const companyKey = searchParams.get('companyKey');

    const vouchers = companyKey
      ? await db
          .select()
          .from(accountingVouchers)
          .where(eq(accountingVouchers.companyKey, companyKey))
      : await db.select().from(accountingVouchers);

    if (!vouchers.length) {
      return NextResponse.json({
        empty: true,
        code: 'BALANCE_SHEET_EMPTY',
        messageFa: 'هنوز تراکنش حسابداری ثبت نشده است.',
        messageEn: 'No accounting transactions have been recorded yet.',
        message: ({ fa: 'هنوز تراکنش حسابداری ثبت نشده است.', en: 'No accounting transactions have been recorded yet.' }).fa,
        balanced: true,
        totalAssets: 0,
        totalLiabilities: 0,
        totalEquity: 0,
        assets: [],
        liabilities: [],
        equity: [],
      });
    }

    const voucherIds = new Set(vouchers.map((v) => v.id));
    const lines = await db.select().from(accountingVoucherLines);
    const filtered = lines
      .filter((l) => voucherIds.has(l.voucherId))
      .map((l) => ({
        accountCode: l.accountCode,
        debit: Number(l.debit),
        credit: Number(l.credit),
      }));

    const sheet = buildBalanceSheetFromLedger(filtered);
    const responseMessage = sheet.empty
      ? {
          code: 'BALANCE_SHEET_EMPTY',
          messageFa: 'هنوز تراکنش حسابداری ثبت نشده است.',
          messageEn: 'No accounting transactions have been recorded yet.',
        }
      : sheet.balanced
        ? undefined
        : {
            code: 'BALANCE_SHEET_UNBALANCED',
            messageFa: 'خطای یکپارچگی سیستم: دارایی‌ها با مجموع بدهی‌ها و حقوق صاحبان سهام برابر نیست',
            messageEn: 'System integrity error: Assets do not equal liabilities plus equity',
          };
    return NextResponse.json({
      ...sheet,
      ...responseMessage,
      message: responseMessage?.messageFa,
    });
  } catch (err) {
    return jsonError(err);
  }
}
