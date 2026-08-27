import type { LucideIcon } from 'lucide-react';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  ClipboardList,
  FileText,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Train,
  Truck,
  Users,
  Wallet,
  Warehouse,
} from 'lucide-react';

export type QuickAccessId =
  | 'journal'
  | 'contracts'
  | 'wagons'
  | 'purchases'
  | 'sales'
  | 'warehouses'
  | 'customers'
  | 'suppliers'
  | 'customer-receipt'
  | 'supplier-payment'
  | 'wagon-unload'
  | 'stock-transfer'
  | 'expenses'
  | 'reports'
  | 'notifications'
  | 'settings';

export type QuickAccessItem = {
  id: QuickAccessId;
  href: string;
  icon: LucideIcon;
  color: string;
  fa: string;
  en: string;
  /** Permission module key — hidden if role lacks access */
  module?: string;
};

export const QUICK_ACCESS_CATALOG: QuickAccessItem[] = [
  { id: 'journal', href: '/dashboard/journal', icon: BookOpen, color: '#2563eb', fa: 'روزنامچه', en: 'Journal' },
  { id: 'contracts', href: '/dashboard/contracts', icon: FileText, color: '#0ea5e9', fa: 'قرارداد', en: 'Contracts' },
  { id: 'wagons', href: '/dashboard/wagons', icon: Train, color: '#6366f1', fa: 'واگن', en: 'Wagons' },
  { id: 'purchases', href: '/dashboard/purchases', icon: ShoppingCart, color: '#f59e0b', fa: 'خرید', en: 'Purchases' },
  { id: 'sales', href: '/dashboard/sales', icon: ClipboardList, color: '#10b981', fa: 'فروش', en: 'Sales' },
  { id: 'warehouses', href: '/dashboard/warehouses', icon: Warehouse, color: '#14b8a6', fa: 'انبار', en: 'Warehouse' },
  { id: 'customers', href: '/dashboard/customers', icon: Users, color: '#8b5cf6', fa: 'مشتریان', en: 'Customers' },
  { id: 'suppliers', href: '/dashboard/suppliers', icon: Truck, color: '#64748b', fa: 'تأمین‌کنندگان', en: 'Suppliers' },
  {
    id: 'customer-receipt',
    href: '/dashboard/journal?type=CUSTOMER_RECEIPT',
    icon: Receipt,
    color: '#059669',
    fa: 'دریافت مشتری',
    en: 'Customer receipt',
  },
  {
    id: 'supplier-payment',
    href: '/dashboard/journal?type=SUPPLIER_PAYMENT',
    icon: Wallet,
    color: '#d97706',
    fa: 'پرداخت Supplier',
    en: 'Supplier payment',
  },
  {
    id: 'wagon-unload',
    href: '/dashboard/wagons/unload',
    icon: Package,
    color: '#0891b2',
    fa: 'تخلیه واگن',
    en: 'Wagon unload',
  },
  {
    id: 'stock-transfer',
    href: '/dashboard/warehouses/transfers',
    icon: ArrowLeftRight,
    color: '#0d9488',
    fa: 'انتقال ذخیره',
    en: 'Stock transfer',
  },
  {
    id: 'expenses',
    href: '/dashboard/finance/expenses',
    icon: Wallet,
    color: '#e11d48',
    fa: 'مصارف',
    en: 'Expenses',
  },
  { id: 'reports', href: '/dashboard/reports', icon: BarChart3, color: '#475569', fa: 'گزارش‌ها', en: 'Reports' },
  {
    id: 'notifications',
    href: '/dashboard/notifications',
    icon: Bell,
    color: '#f43f5e',
    fa: 'اعلان‌ها',
    en: 'Notifications',
  },
  { id: 'settings', href: '/dashboard/settings', icon: Settings, color: '#334155', fa: 'تنظیمات', en: 'Settings' },
];

export const DEFAULT_QUICK_ACCESS_ORDER: QuickAccessId[] = QUICK_ACCESS_CATALOG.map((i) => i.id);

export const MAX_QUICK_ACCESS = 16;

export function resolveQuickAccess(ids: QuickAccessId[], allowedModules?: Set<string>) {
  const byId = new Map(QUICK_ACCESS_CATALOG.map((i) => [i.id, i]));
  const picked = ids
    .map((id) => byId.get(id))
    .filter((i): i is QuickAccessItem => !!i)
    .filter((i) => !i.module || !allowedModules || allowedModules.has(i.module));

  if (picked.length >= MAX_QUICK_ACCESS) return picked.slice(0, MAX_QUICK_ACCESS);

  const used = new Set(picked.map((i) => i.id));
  for (const item of QUICK_ACCESS_CATALOG) {
    if (picked.length >= MAX_QUICK_ACCESS) break;
    if (used.has(item.id)) continue;
    if (item.module && allowedModules && !allowedModules.has(item.module)) continue;
    picked.push(item);
    used.add(item.id);
  }
  return picked.slice(0, MAX_QUICK_ACCESS);
}
