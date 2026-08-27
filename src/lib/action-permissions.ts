/**
 * Action-level permissions (beyond page access).
 * Used by Business APIs and UI guards.
 */
import type { UserRole } from '@/lib/auth-store';

export const ACTION_PERMISSIONS = [
  'customer.view',
  'customer.create',
  'customer.edit',
  'customer.delete',
  'customer.receive_payment',
  'customer.credit_adjust',
  'customer.goods_adjust',
  'supplier.view',
  'supplier.create',
  'supplier.edit',
  'supplier.delete',
  'product.view',
  'product.create',
  'product.edit',
  'product.delete',
  'warehouse.view',
  'warehouse.create',
  'warehouse.edit',
  'warehouse.delete',
  'bank.view',
  'bank.create',
  'bank.edit',
  'bank.delete',
  'exchange.view',
  'exchange.create',
  'exchange.edit',
  'exchange.delete',
  'company.view',
  'company.create',
  'company.edit',
  'branch.view',
  'branch.create',
  'branch.edit',
  'sale.create',
  'sale.confirm',
  'delivery.create',
  'invoice.post',
  'payment.create',
  'payment.reverse',
  'accounting.post',
  'audit.view',
  'contract.create',
  'contract.approve',
  'party.create',
  'wagon.create',
  'wagon.transition',
  'wagon.unload',
  'wagon.unload.override_capacity',
  'shipment.create',
  'stock.adjust',
  'inventory.adjust',
  'supplier.payment.create',
  'supplier.payment.reverse',
  'profit.view',
  'report.export',
  'backup.view',
  'backup.create',
  'backup.restore',
  'deleted_data.view',
  'deleted_data.restore',
  'deleted_data.permanent_delete',
  'user.password_reset',
  'report_template.manage',
  'sms.send',
  'currency.manage',
  'system_settings.manage',
  'approval.view',
  'approval.decide',
  'approval.bulk',
] as const;

export type ActionPermission = (typeof ACTION_PERMISSIONS)[number];
/** @deprecated use ActionPermission */
export type CustomerAction = ActionPermission;

const ROLE_ACTIONS: Record<UserRole, ActionPermission[] | '*'> = {
  admin: '*',
  manager: [
    'customer.view',
    'customer.create',
    'customer.edit',
    'customer.delete',
    'supplier.view',
    'supplier.create',
    'supplier.edit',
    'supplier.delete',
    'product.view',
    'product.create',
    'product.edit',
    'warehouse.view',
    'warehouse.create',
    'warehouse.edit',
    'bank.view',
    'bank.create',
    'bank.edit',
    'exchange.view',
    'exchange.create',
    'exchange.edit',
    'company.view',
    'branch.view',
    'customer.receive_payment',
    'customer.credit_adjust',
    'sale.create',
    'sale.confirm',
    'delivery.create',
    'payment.create',
    'payment.reverse',
    'invoice.post',
    'accounting.post',
    'audit.view',
    'contract.create',
    'contract.approve',
    'party.create',
    'wagon.create',
    'wagon.transition',
    'wagon.unload',
    'shipment.create',
    'stock.adjust',
    'inventory.adjust',
    'supplier.payment.create',
    'supplier.payment.reverse',
    'profit.view',
    'report.export',
    'backup.view',
    'deleted_data.view',
    'approval.view',
    'approval.decide',
    'sms.send',
    'report_template.manage',
  ],
  accountant: [
    'customer.view',
    'customer.receive_payment',
    'customer.credit_adjust',
    'payment.create',
    'payment.reverse',
    'invoice.post',
    'accounting.post',
    'audit.view',
    'approval.view',
    'supplier.payment.create',
    'profit.view',
    'report.export',
  ],
  sales: [
    'customer.view',
    'customer.create',
    'customer.edit',
    'customer.receive_payment',
    'sale.create',
    'sale.confirm',
    'delivery.create',
  ],
  warehouse: [
    'customer.view',
    'delivery.create',
    'stock.adjust',
    'inventory.adjust',
    'customer.goods_adjust',
    'wagon.create',
    'wagon.transition',
    'wagon.unload',
    'shipment.create',
  ],
  user: ['customer.view', 'audit.view'],
};

export function canPerformAction(role: string | undefined, action: ActionPermission): boolean {
  if (!role) return false;
  if (role === 'admin') return true;
  const list = ROLE_ACTIONS[role as UserRole];
  if (!list) return false;
  if (list === '*') return true;
  return list.includes(action);
}

export function requireActionPermission(role: string | undefined, action: ActionPermission) {
  if (!canPerformAction(role, action)) {
    const err = new Error(`دسترسی مجاز نیست: ${action}`) as Error & { status?: number };
    err.status = 403;
    throw err;
  }
}

export const CUSTOMER_ACTIONS = ACTION_PERMISSIONS;

/** Highly sensitive — admin only regardless of custom roles. */
export const ADMIN_ONLY_ACTIONS: ActionPermission[] = [
  'backup.restore',
  'deleted_data.permanent_delete',
  'user.password_reset',
  'currency.manage',
  'approval.bulk',
  'system_settings.manage',
];
