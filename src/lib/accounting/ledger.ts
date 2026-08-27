import { ACCOUNT_BY_CODE, type AccountType } from '@/lib/accounting/chart-of-accounts';

export type LedgerLine = {
  accountCode: string;
  debit: number;
  credit: number;
};

export type AccountBalance = {
  accountCode: string;
  name: string;
  nameEn: string;
  type: AccountType;
  debit: number;
  credit: number;
  /** signed: assets/expenses natural debit; liabilities/equity/revenue natural credit */
  balance: number;
};

export function aggregateAccountBalances(lines: LedgerLine[]): AccountBalance[] {
  const map = new Map<string, { debit: number; credit: number }>();
  for (const l of lines) {
    const cur = map.get(l.accountCode) || { debit: 0, credit: 0 };
    cur.debit += Number(l.debit) || 0;
    cur.credit += Number(l.credit) || 0;
    map.set(l.accountCode, cur);
  }

  const rows: AccountBalance[] = [];
  for (const [code, v] of map) {
    const meta = ACCOUNT_BY_CODE[code];
    const type: AccountType = meta?.type ?? 'asset';
    const net = v.debit - v.credit;
    const balance =
      type === 'asset' || type === 'expense' ? net : -net;
    rows.push({
      accountCode: code,
      name: meta?.name ?? code,
      nameEn: meta?.nameEn ?? code,
      type,
      debit: round2(v.debit),
      credit: round2(v.credit),
      balance: round2(balance),
    });
  }
  return rows.sort((a, b) => a.accountCode.localeCompare(b.accountCode));
}

export type BalanceSheetResult = {
  assets: AccountBalance[];
  liabilities: AccountBalance[];
  equity: AccountBalance[];
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  balanced: boolean;
  difference: number;
  empty: boolean;
};

export function buildBalanceSheetFromLedger(lines: LedgerLine[]): BalanceSheetResult {
  if (!lines.length) {
    return {
      assets: [],
      liabilities: [],
      equity: [],
      totalAssets: 0,
      totalLiabilities: 0,
      totalEquity: 0,
      balanced: true,
      difference: 0,
      empty: true,
    };
  }

  const all = aggregateAccountBalances(lines);
  // Exclude P&L temporary accounts from BS classification — roll net into equity 3300
  const revenueExpense = all.filter((a) => a.type === 'revenue' || a.type === 'expense');
  const netIncome = round2(
    revenueExpense
      .filter((a) => a.type === 'revenue')
      .reduce((s, a) => s + a.balance, 0) -
      revenueExpense
        .filter((a) => a.type === 'expense')
        .reduce((s, a) => s + a.balance, 0)
  );

  const assets = all.filter((a) => a.type === 'asset');
  const liabilities = all.filter((a) => a.type === 'liability');
  let equity = all.filter((a) => a.type === 'equity');

  if (Math.abs(netIncome) > 0.005) {
    const existing = equity.find((e) => e.accountCode === '3300');
    if (existing) {
      existing.balance = round2(existing.balance + netIncome);
    } else {
      equity = [
        ...equity,
        {
          accountCode: '3300',
          name: 'سود/زیان دوره',
          nameEn: 'Current P&L',
          type: 'equity',
          debit: netIncome < 0 ? Math.abs(netIncome) : 0,
          credit: netIncome > 0 ? netIncome : 0,
          balance: netIncome,
        },
      ];
    }
  }

  const totalAssets = round2(assets.reduce((s, a) => s + a.balance, 0));
  const totalLiabilities = round2(liabilities.reduce((s, a) => s + a.balance, 0));
  const totalEquity = round2(equity.reduce((s, a) => s + a.balance, 0));
  const difference = round2(totalAssets - (totalLiabilities + totalEquity));

  return {
    assets,
    liabilities,
    equity,
    totalAssets,
    totalLiabilities,
    totalEquity,
    balanced: Math.abs(difference) <= 0.02,
    difference,
    empty: false,
  };
}

export type GlRunningRow = {
  date: string;
  voucherNumber: string;
  accountCode: string;
  memo?: string;
  debit: number;
  credit: number;
  runningBalance: number;
  transactionType?: string;
  reference?: string;
};

export function buildGeneralLedgerRows(
  lines: Array<{
    date: string;
    voucherNumber: string;
    accountCode: string;
    debit: number;
    credit: number;
    memo?: string;
    transactionType?: string;
    reference?: string;
  }>,
  openingBalance = 0
): { rows: GlRunningRow[]; openingBalance: number; closingBalance: number } {
  let running = openingBalance;
  const rows: GlRunningRow[] = [];
  for (const l of lines) {
    running = round2(running + (l.debit || 0) - (l.credit || 0));
    rows.push({ ...l, runningBalance: running });
  }
  return {
    rows,
    openingBalance: round2(openingBalance),
    closingBalance: round2(running),
  };
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
