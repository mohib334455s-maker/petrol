/**
 * Permission matrix definition — enforced via action-permissions on APIs.
 */
import { ACTION_PERMISSIONS, type ActionPermission } from '@/lib/action-permissions';

export const MATRIX_CAPS = [
  'view',
  'create',
  'edit',
  'delete_draft',
  'approve',
  'post',
  'reverse',
  'print',
  'export',
  'import',
  'view_cost',
  'view_profit',
  'view_audit',
] as const;

export type MatrixCap = (typeof MATRIX_CAPS)[number];

export type MatrixModule = {
  id: string;
  titleFa: string;
  titleEn: string;
  /** map cap → action permission (when available) */
  actions: Partial<Record<MatrixCap, ActionPermission>>;
};

export const MATRIX_MODULES: MatrixModule[] = [
  {
    id: 'customer',
    titleFa: 'مشتریان',
    titleEn: 'Customers',
    actions: {
      view: 'customer.view',
      create: 'customer.create',
      edit: 'customer.edit',
      view_audit: 'audit.view',
    },
  },
  {
    id: 'contract',
    titleFa: 'قراردادها',
    titleEn: 'Contracts',
    actions: {
      view: 'contract.create',
      create: 'contract.create',
      approve: 'contract.approve',
    },
  },
  {
    id: 'payment',
    titleFa: 'پرداخت / دریافت',
    titleEn: 'Payments',
    actions: {
      create: 'payment.create',
      reverse: 'payment.reverse',
      post: 'accounting.post',
    },
  },
  {
    id: 'supplier',
    titleFa: 'تأمین‌کنندگان',
    titleEn: 'Suppliers',
    actions: {
      create: 'supplier.payment.create',
      reverse: 'supplier.payment.reverse',
    },
  },
  {
    id: 'inventory',
    titleFa: 'موجودی',
    titleEn: 'Inventory',
    actions: {
      create: 'inventory.adjust',
      edit: 'stock.adjust',
      view_cost: 'profit.view',
    },
  },
  {
    id: 'backup',
    titleFa: 'پشتیبان',
    titleEn: 'Backup',
    actions: {
      view: 'backup.view',
      create: 'backup.create',
      approve: 'backup.restore',
      view_audit: 'audit.view',
    },
  },
  {
    id: 'audit',
    titleFa: 'حسابرسی',
    titleEn: 'Audit',
    actions: {
      view: 'audit.view',
      view_audit: 'audit.view',
      view_profit: 'profit.view',
    },
  },
];

export const ROLE_TEMPLATES = [
  { id: 'admin', titleFa: 'Admin', titleEn: 'Admin', actions: ACTION_PERMISSIONS as unknown as ActionPermission[] },
  {
    id: 'manager',
    titleFa: 'Manager',
    titleEn: 'Manager',
    actions: [
      'customer.view',
      'customer.create',
      'customer.edit',
      'contract.create',
      'contract.approve',
      'payment.create',
      'payment.reverse',
      'audit.view',
      'approval.decide',
    ] as ActionPermission[],
  },
  {
    id: 'accountant',
    titleFa: 'Accountant',
    titleEn: 'Accountant',
    actions: [
      'customer.view',
      'payment.create',
      'payment.reverse',
      'accounting.post',
      'audit.view',
      'invoice.post',
    ] as ActionPermission[],
  },
  {
    id: 'cashier',
    titleFa: 'صندوق‌دار',
    titleEn: 'Cashier',
    actions: ['customer.view', 'customer.receive_payment', 'payment.create'] as ActionPermission[],
  },
  {
    id: 'warehouse',
    titleFa: 'انبار',
    titleEn: 'Warehouse',
    actions: ['stock.adjust', 'inventory.adjust', 'wagon.unload', 'delivery.create'] as ActionPermission[],
  },
  {
    id: 'sales',
    titleFa: 'فروش',
    titleEn: 'Sales',
    actions: ['customer.view', 'customer.create', 'sale.create', 'sale.confirm', 'delivery.create'] as ActionPermission[],
  },
  {
    id: 'viewer',
    titleFa: 'مشاهده‌گر',
    titleEn: 'Viewer',
    actions: ['customer.view', 'audit.view'] as ActionPermission[],
  },
];
