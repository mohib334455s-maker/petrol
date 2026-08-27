/**
 * Journal Quick Operations — action catalog (type-driven hub).
 */
import type { LucideIcon } from 'lucide-react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  FileText,
  Package,
  PackageMinus,
  PackagePlus,
  Scale,
  ShoppingCart,
  Truck,
  Wallet,
  RefreshCw,
} from 'lucide-react';
import type { TransactionType } from '@/lib/transactions/types';

export type JournalActionGroup = 'money' | 'sales' | 'inventory';

export type JournalActionDef = {
  type: TransactionType;
  group: JournalActionGroup;
  icon: LucideIcon;
  fa: string;
  en: string;
  hintFa: string;
  hintEn: string;
  /** Primary measure shown in today's table */
  measure: 'money' | 'qty' | 'mixed';
};

export const JOURNAL_ACTION_GROUPS: Array<{
  id: JournalActionGroup;
  fa: string;
  en: string;
}> = [
  { id: 'money', fa: 'مالی / پولی', en: 'Cash / finance' },
  { id: 'sales', fa: 'فروش و مشتری', en: 'Sales & customer' },
  { id: 'inventory', fa: 'ذخیره', en: 'Inventory' },
];

export const JOURNAL_ACTIONS: JournalActionDef[] = [
  // —— Money ——
  {
    type: 'CUSTOMER_RECEIPT',
    group: 'money',
    icon: ArrowDownLeft,
    fa: 'دریافت مشتری',
    en: 'Customer receipt',
    hintFa: 'ثبت دریافت نقد/بانک از مشتری؛ مانده مشتری به‌روز می‌شود.',
    hintEn: 'Record cash/bank receipt from a customer; updates customer balance.',
    measure: 'money',
  },
  {
    type: 'CUSTOMER_PAYMENT',
    group: 'money',
    icon: ArrowUpRight,
    fa: 'پرداخت مشتری',
    en: 'Customer payment',
    hintFa: 'پرداخت به مشتری (بازپرداخت / تسویه معکوس).',
    hintEn: 'Pay out to a customer (refund / reverse settlement).',
    measure: 'money',
  },
  {
    type: 'SUPPLIER_PAYMENT',
    group: 'money',
    icon: Wallet,
    fa: 'پرداخت تأمین',
    en: 'Supplier payment',
    hintFa: 'پرداخت به تأمین‌کننده با تخصیص به قرارداد / بل / پیش‌پرداخت.',
    hintEn: 'Pay supplier with allocation to contract / invoice / on-account.',
    measure: 'money',
  },
  {
    type: 'SUPPLIER_RECEIPT',
    group: 'money',
    icon: ArrowDownLeft,
    fa: 'دریافت تأمین',
    en: 'Supplier refund',
    hintFa: 'بازگشت وجه / اعتبار از تأمین‌کننده (Refund / Credit).',
    hintEn: 'Cash refund or credit return from a supplier.',
    measure: 'money',
  },
  {
    type: 'CASH_TRANSFER',
    group: 'money',
    icon: ArrowLeftRight,
    fa: 'انتقال نقد',
    en: 'Cash transfer',
    hintFa: 'جابه‌جایی بین دو صندوق نقدی؛ مبدأ و مقصد نباید یکی باشند.',
    hintEn: 'Move cash between two cash accounts; source ≠ destination.',
    measure: 'money',
  },
  {
    type: 'BANK_TRANSFER',
    group: 'money',
    icon: ArrowLeftRight,
    fa: 'انتقال بانکی',
    en: 'Bank transfer',
    hintFa: 'انتقال بین حساب‌های بانکی؛ کارمزد به‌صورت مصرف ثبت می‌شود.',
    hintEn: 'Bank-to-bank transfer; optional fee posts as expense.',
    measure: 'money',
  },
  {
    type: 'EXPENSE',
    group: 'money',
    icon: FileText,
    fa: 'مصرف',
    en: 'Expense',
    hintFa: 'مصرف عمومی شرکت — بدون تخصیص پارتی.',
    hintEn: 'General company expense — no party allocation.',
    measure: 'money',
  },
  {
    type: 'CONTRACT_EXPENSE',
    group: 'money',
    icon: FileText,
    fa: 'مصرف پارتی',
    en: 'Party expense',
    hintFa: 'مصرف روی پارتی/قرارداد (کرایه، گمرک، ...) — به بهای محموله می‌رود.',
    hintEn: 'Expense on party/contract (freight, customs…) — lands on shipment cost.',
    measure: 'money',
  },
  {
    type: 'CONTRACT_PAYMENT',
    group: 'money',
    icon: FileText,
    fa: 'پرداخت قرارداد',
    en: 'Contract payment',
    hintFa: 'پرداخت با تخصیص مستقیم به یک قرارداد (همان موتور پرداخت تأمین).',
    hintEn: 'Payment allocated to one contract (same supplier-payment engine).',
    measure: 'money',
  },
  {
    type: 'GENERAL_JOURNAL',
    group: 'money',
    icon: BookOpen,
    fa: 'ثبت عمومی',
    en: 'General journal',
    hintFa: 'فقط حسابداری؛ بدهکار = بستانکار. برای فروش/پرداخت استفاده نشود.',
    hintEn: 'Accountant-only balanced lines. Do not use for sale/payment.',
    measure: 'money',
  },
  // —— Sales ——
  {
    type: 'CUSTOMER_SALE',
    group: 'sales',
    icon: ShoppingCart,
    fa: 'فروش',
    en: 'Sale',
    hintFa: 'ایجاد سفارش فروش و رزرو ذخیره از Lot انتخاب‌شده.',
    hintEn: 'Create sale order and reserve stock from the selected lot.',
    measure: 'mixed',
  },
  {
    type: 'CUSTOMER_DELIVERY',
    group: 'sales',
    icon: Truck,
    fa: 'تحویل',
    en: 'Delivery',
    hintFa: 'تحویل فقط از فروش باز؛ قیمت دوباره وارد نمی‌شود.',
    hintEn: 'Deliver from an open sale; price comes from the sale order.',
    measure: 'qty',
  },
  {
    type: 'CUSTOMER_RETURN',
    group: 'sales',
    icon: PackageMinus,
    fa: 'برگشت مشتری',
    en: 'Customer return',
    hintFa: 'برگشت کالا از مشتری به ذخیره (ساختاریافته).',
    hintEn: 'Structured goods return from customer into stock.',
    measure: 'qty',
  },
  {
    type: 'CUSTOMER_RESALE',
    group: 'sales',
    icon: RefreshCw,
    fa: 'فروش مجدد',
    en: 'Customer resale',
    hintFa: 'فروش مجدد جنس نزد مشتری به مشتری دیگر.',
    hintEn: 'Resell goods sitting with one customer to another.',
    measure: 'mixed',
  },
  // —— Inventory ——
  {
    type: 'WAREHOUSE_TRANSFER',
    group: 'inventory',
    icon: Package,
    fa: 'انتقال ذخیره',
    en: 'Warehouse transfer',
    hintFa: 'انتقال کالا بین دو گدام؛ ذخیره مقصد پس از دریافت افزایش می‌یابد.',
    hintEn: 'Move goods between warehouses; destination stock rises on receive.',
    measure: 'qty',
  },
  {
    type: 'STOCK_ADJUSTMENT',
    group: 'inventory',
    icon: Scale,
    fa: 'اصلاح ذخیره',
    en: 'Stock adjustment',
    hintFa: 'تعدیل ذخیره Lot با دلیل؛ بدون فیلد پولی.',
    hintEn: 'Adjust lot quantity with a reason; no money fields.',
    measure: 'qty',
  },
  {
    type: 'COMPANY_PURCHASE',
    group: 'inventory',
    icon: PackagePlus,
    fa: 'دریافت خرید',
    en: 'Purchase receipt',
    hintFa: 'رسید کالای خرید عادی به گدام (نه قرارداد/واگن).',
    hintEn: 'Ordinary purchase goods receipt into warehouse (not wagon unload).',
    measure: 'qty',
  },
];

export function journalActionDef(type: TransactionType): JournalActionDef | undefined {
  return JOURNAL_ACTIONS.find((a) => a.type === type);
}

export function actionsByGroup(group: JournalActionGroup): JournalActionDef[] {
  return JOURNAL_ACTIONS.filter((a) => a.group === group);
}
