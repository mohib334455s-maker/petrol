export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';

export type ChartAccount = {
  code: string;
  name: string;
  nameEn: string;
  type: AccountType;
  parentCode?: string;
};

/** Standard Chart of Accounts — production mapping for business events. */
export const STANDARD_CHART_OF_ACCOUNTS: ChartAccount[] = [
  // Assets
  { code: '1000', name: 'دارایی‌ها', nameEn: 'Assets', type: 'asset' },
  { code: '1100', name: 'صندوق', nameEn: 'Cash', type: 'asset', parentCode: '1000' },
  { code: '1200', name: 'بانک‌ها', nameEn: 'Banks', type: 'asset', parentCode: '1000' },
  { code: '1300', name: 'طلب مشتریان', nameEn: 'Customer Receivables', type: 'asset', parentCode: '1000' },
  { code: '1400', name: 'پیش‌پرداخت تأمین‌کننده', nameEn: 'Supplier Advances', type: 'asset', parentCode: '1000' },
  { code: '1500', name: 'موجودی کالا', nameEn: 'Inventory', type: 'asset', parentCode: '1000' },
  { code: '1600', name: 'مانده صرافی', nameEn: 'Exchange Balances', type: 'asset', parentCode: '1000' },

  // Liabilities
  { code: '2000', name: 'بدهی‌ها', nameEn: 'Liabilities', type: 'liability' },
  { code: '2100', name: 'بدهی تأمین‌کنندگان', nameEn: 'Supplier Payables', type: 'liability', parentCode: '2000' },
  { code: '2200', name: 'مصارف معوق', nameEn: 'Accrued Expenses', type: 'liability', parentCode: '2000' },

  // Equity
  { code: '3000', name: 'حقوق صاحبان سهام', nameEn: 'Equity', type: 'equity' },
  { code: '3100', name: 'سرمایه', nameEn: 'Capital', type: 'equity', parentCode: '3000' },
  { code: '3200', name: 'سود انباشته', nameEn: 'Retained Earnings', type: 'equity', parentCode: '3000' },
  { code: '3300', name: 'سود/زیان دوره', nameEn: 'Current P&L', type: 'equity', parentCode: '3000' },

  // Revenue
  { code: '4000', name: 'درآمدها', nameEn: 'Revenue', type: 'revenue' },
  { code: '4100', name: 'درآمد فروش', nameEn: 'Sales Revenue', type: 'revenue', parentCode: '4000' },
  { code: '4200', name: 'سود تسعیر ارز', nameEn: 'Exchange Gain', type: 'revenue', parentCode: '4000' },

  // Expenses
  { code: '5000', name: 'هزینه‌ها', nameEn: 'Expenses', type: 'expense' },
  { code: '5100', name: 'بهای تمام‌شده خرید', nameEn: 'Purchase Costs / COGS', type: 'expense', parentCode: '5000' },
  { code: '5200', name: 'کرایه حمل', nameEn: 'Freight', type: 'expense', parentCode: '5000' },
  { code: '5300', name: 'گمرک', nameEn: 'Customs', type: 'expense', parentCode: '5000' },
  { code: '5400', name: 'تخلیه', nameEn: 'Unloading', type: 'expense', parentCode: '5000' },
  { code: '5500', name: 'انبارداری', nameEn: 'Storage', type: 'expense', parentCode: '5000' },
  { code: '5600', name: 'حقوق و دستمزد', nameEn: 'Salaries', type: 'expense', parentCode: '5000' },
  { code: '5700', name: 'مصارف اداری', nameEn: 'Administrative Expenses', type: 'expense', parentCode: '5000' },
  { code: '5800', name: 'زیان تسعیر ارز', nameEn: 'Exchange Loss', type: 'expense', parentCode: '5000' },
  { code: '5900', name: 'کسری / Shortage Loss', nameEn: 'Shortage Loss', type: 'expense', parentCode: '5000' },
];

export const ACCOUNT_BY_CODE = Object.fromEntries(
  STANDARD_CHART_OF_ACCOUNTS.map((a) => [a.code, a])
) as Record<string, ChartAccount>;

export type VoucherLineDraft = {
  accountCode: string;
  debit: number;
  credit: number;
  memo?: string;
  currency?: string;
};

export function accountName(code: string, locale: 'fa' | 'en' = 'fa') {
  const a = ACCOUNT_BY_CODE[code];
  if (!a) return code;
  return locale === 'en' ? a.nameEn : a.name;
}
