import {
  ACCOUNT_BY_CODE,
  accountName,
  type VoucherLineDraft,
} from '@/lib/accounting/chart-of-accounts';
import type { TransactionType } from '@/lib/transactions/types';

const EPS = 0.005;

export type PostingInput = {
  type: TransactionType;
  amount: number;
  currency?: string;
  /** Optional overrides for cash/bank/expense mapping */
  cashAccountCode?: string;
  bankAccountCode?: string;
  expenseAccountCode?: string;
  shortageAmount?: number;
  exchangeGainLoss?: number;
  description?: string;
};

export type BalancedVoucher = {
  lines: VoucherLineDraft[];
  totalDebit: number;
  totalCredit: number;
};

export function assertBalanced(lines: VoucherLineDraft[]): BalancedVoucher {
  const totalDebit = round2(lines.reduce((s, l) => s + (l.debit || 0), 0));
  const totalCredit = round2(lines.reduce((s, l) => s + (l.credit || 0), 0));
  if (lines.length < 2) {
    throw new Error('هر سند حسابداری باید حداقل دو خط داشته باشد (بدهکار و بستانکار).');
  }
  if (Math.abs(totalDebit - totalCredit) > EPS) {
    throw new Error(
      `عدم تراز سند حسابداری: بدهکار=${totalDebit} بستانکار=${totalCredit}`
    );
  }
  for (const line of lines) {
    if ((line.debit || 0) > 0 && (line.credit || 0) > 0) {
      throw new Error(`خط حساب ${line.accountCode} نمی‌تواند همزمان بدهکار و بستانکار باشد.`);
    }
    if (!ACCOUNT_BY_CODE[line.accountCode] && !line.accountCode.startsWith('11') && !line.accountCode.startsWith('12')) {
      // allow cash/bank subcodes later; require known parent buckets for core
      if (!['1100', '1200', '1300', '1400', '1500', '1600', '2100', '2200', '3100', '3200', '3300', '4100', '4200', '5100', '5200', '5300', '5400', '5500', '5600', '5700', '5800', '5900'].includes(line.accountCode)) {
        throw new Error(`کد حساب ناشناخته: ${line.accountCode}`);
      }
    }
  }
  return { lines, totalDebit, totalCredit };
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function line(accountCode: string, debit: number, credit: number, memo?: string, currency = 'USD'): VoucherLineDraft {
  return {
    accountCode,
    debit: round2(Math.max(0, debit)),
    credit: round2(Math.max(0, credit)),
    memo,
    currency,
  };
}

/**
 * Map business transaction → balanced double-entry voucher lines.
 * GENERAL_JOURNAL must supply lines externally (not via this mapper).
 */
export function buildVoucherLines(input: PostingInput): BalancedVoucher {
  const amt = round2(Math.abs(input.amount || 0));
  const cur = input.currency || 'USD';
  const cash = input.cashAccountCode || '1100';
  const bank = input.bankAccountCode || '1200';
  const memo = input.description;

  let lines: VoucherLineDraft[] = [];

  switch (input.type) {
    case 'CUSTOMER_RECEIPT':
      lines = [line(cash, amt, 0, memo, cur), line('1300', 0, amt, memo, cur)];
      break;
    case 'CUSTOMER_PAYMENT':
      lines = [line('1300', amt, 0, memo, cur), line(cash, 0, amt, memo, cur)];
      break;
    case 'CUSTOMER_SALE':
    case 'CASH_SALE':
      lines = [line('1300', amt, 0, memo, cur), line('4100', 0, amt, memo, cur)];
      break;
    case 'CUSTOMER_RETURN':
      lines = [line('4100', amt, 0, memo, cur), line('1300', 0, amt, memo, cur)];
      break;
    case 'SUPPLIER_PAYMENT':
    case 'CONTRACT_PAYMENT':
      lines = [line('2100', amt, 0, memo, cur), line(cash, 0, amt, memo, cur)];
      break;
    case 'SUPPLIER_INVOICE':
    case 'PURCHASE_INVOICE':
    case 'SUPPLIER_PURCHASE':
      lines = [line('1500', amt, 0, memo, cur), line('2100', 0, amt, memo, cur)];
      break;
    case 'GOODS_RECEIPT':
    case 'COMPANY_PURCHASE':
    case 'STOCK_IN':
    case 'WAGON_UNLOAD': {
      const shortage = round2(Math.abs(input.shortageAmount || 0));
      const inventory = round2(amt - shortage);
      if (shortage > 0) {
        lines = [
          line('1500', inventory, 0, memo, cur),
          line('5900', shortage, 0, 'کسری تخلیه', cur),
          line('2100', 0, amt, memo, cur),
        ];
      } else {
        lines = [line('1500', amt, 0, memo, cur), line('2100', 0, amt, memo, cur)];
      }
      break;
    }
    case 'STOCK_OUT':
    case 'CUSTOMER_DELIVERY':
      lines = [line('5100', amt, 0, memo, cur), line('1500', 0, amt, memo, cur)];
      break;
    case 'EXPENSE':
    case 'CONTRACT_EXPENSE': {
      const exp = input.expenseAccountCode || '5700';
      lines = [line(exp, amt, 0, memo, cur), line(cash, 0, amt, memo, cur)];
      break;
    }
    case 'CASH_TRANSFER':
    case 'BANK_TRANSFER':
    case 'WAREHOUSE_TRANSFER':
      // Net-zero transfer between same-class accounts — caller should pass two legs via amount split;
      // default: bank ↔ cash
      lines = [line(bank, amt, 0, memo, cur), line(cash, 0, amt, memo, cur)];
      break;
    case 'CURRENCY_EXCHANGE': {
      const gl = round2(input.exchangeGainLoss || 0);
      if (gl >= 0) {
        lines = [
          line(cash, amt + gl, 0, memo, cur),
          line('1600', 0, amt, memo, cur),
          ...(gl > 0 ? [line('4200', 0, gl, 'سود تسعیر', cur)] : []),
        ];
      } else {
        const loss = Math.abs(gl);
        lines = [
          line(cash, amt, 0, memo, cur),
          line('5800', loss, 0, 'زیان تسعیر', cur),
          line('1600', 0, amt + loss, memo, cur),
        ];
      }
      break;
    }
    case 'INCOME':
      lines = [line(cash, amt, 0, memo, cur), line('4100', 0, amt, memo, cur)];
      break;
    case 'STOCK_ADJUSTMENT':
      // positive amount = increase inventory
      if ((input.amount || 0) >= 0) {
        lines = [line('1500', amt, 0, memo, cur), line('3300', 0, amt, memo, cur)];
      } else {
        lines = [line('3300', amt, 0, memo, cur), line('1500', 0, amt, memo, cur)];
      }
      break;
    case 'GENERAL_JOURNAL':
      throw new Error('GENERAL_JOURNAL باید خطوط دستی داشته باشد؛ از buildVoucherLines استفاده نکنید.');
    default:
      // Conservative fallback: expense vs cash
      lines = [line('5700', amt, 0, memo, cur), line(cash, 0, amt, memo, cur)];
  }

  // Drop zero lines
  lines = lines.filter((l) => (l.debit || 0) > 0 || (l.credit || 0) > 0);
  return assertBalanced(lines);
}

export function enrichLineNames(lines: VoucherLineDraft[], locale: 'fa' | 'en' = 'fa') {
  return lines.map((l) => ({
    ...l,
    accountName: accountName(l.accountCode, locale),
  }));
}
