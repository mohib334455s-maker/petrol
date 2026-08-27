import { getAdminStore, mutateAdminStore, newId, pushAudit } from '@/lib/admin/file-store';
import type { RecycledItem } from '@/lib/admin/types';

const FINANCIAL_POSTED_TYPES = new Set([
  'payment',
  'invoice',
  'journal',
  'accounting_voucher',
  'receipt',
  'stock_movement',
  'business_transaction',
]);

export function isFinancialPostedEntity(entityType: string, status?: string) {
  if (!FINANCIAL_POSTED_TYPES.has(entityType)) return false;
  const s = (status ?? '').toLowerCase();
  return ['posted', 'confirmed', 'approved', 'completed'].includes(s);
}

export async function softDelete(input: {
  entityType: string;
  entityId: string;
  entityLabel: string;
  module: string;
  companyKey?: string;
  snapshot: unknown;
  deletedBy: string;
  reason?: string;
  status?: string;
}) {
  if (isFinancialPostedEntity(input.entityType, input.status)) {
    throw new Error(
      'اسناد مالی ثبت‌شده قابل حذف نیستند. از Reverse / Void / Cancel استفاده کنید.'
    );
  }

  return mutateAdminStore((store) => {
    const row: RecycledItem = {
      id: newId('rec'),
      entityType: input.entityType,
      entityId: String(input.entityId),
      entityLabel: input.entityLabel,
      module: input.module,
      companyKey: input.companyKey,
      snapshot: input.snapshot,
      deletedBy: input.deletedBy,
      deletedAt: new Date().toISOString(),
      reason: input.reason ?? '',
      permanentlyDeleted: false,
    };
    store.recycle.unshift(row);
    pushAudit(store, {
      userName: input.deletedBy,
      action: 'soft_delete',
      entityType: input.entityType,
      entityId: String(input.entityId),
      entityName: input.entityLabel,
      newValue: { recycleId: row.id },
      reason: input.reason,
      companyKey: input.companyKey,
    });
    return row;
  });
}

export async function listRecycleBin(includePermanent = false) {
  const store = await getAdminStore();
  return store.recycle.filter((r) => includePermanent || !r.permanentlyDeleted);
}

export type RestoreCheck = {
  ok: boolean;
  warnings: string[];
};

export function checkRestoreReferences(item: RecycledItem): RestoreCheck {
  const warnings: string[] = [];
  const snap = (item.snapshot ?? {}) as Record<string, unknown>;
  if (item.entityType === 'customer' && snap.companyKey == null && snap.companyId == null) {
    warnings.push('شرکت مرتبط در snapshot مشخص نیست');
  }
  if (snap._companyDeleted === true) {
    warnings.push('شرکت مربوطه حذف شده است — بازیابی ممکن است ناقص باشد');
  }
  if (snap._parentMissing === true) {
    warnings.push('مرجع والد یافت نشد');
  }
  return { ok: warnings.length === 0, warnings };
}

export async function restoreRecycled(input: {
  id: string;
  restoredBy: string;
}) {
  return mutateAdminStore((store) => {
    const item = store.recycle.find((r) => r.id === input.id);
    if (!item) throw new Error('مورد یافت نشد');
    if (item.permanentlyDeleted) throw new Error('این مورد برای همیشه حذف شده است');
    if (item.restoredAt) throw new Error('قبلاً بازیابی شده است');

    const check = checkRestoreReferences(item);
    item.restoredAt = new Date().toISOString();
    item.restoredBy = input.restoredBy;

    pushAudit(store, {
      userName: input.restoredBy,
      action: 'recycle.restore',
      entityType: item.entityType,
      entityId: item.entityId,
      entityName: item.entityLabel,
      newValue: { snapshot: item.snapshot, warnings: check.warnings },
      companyKey: item.companyKey,
    });

    return { item, check };
  });
}

export async function permanentDelete(input: { id: string; deletedBy: string; reason?: string }) {
  return mutateAdminStore((store) => {
    const item = store.recycle.find((r) => r.id === input.id);
    if (!item) throw new Error('مورد یافت نشد');
    item.permanentlyDeleted = true;
    pushAudit(store, {
      userName: input.deletedBy,
      action: 'recycle.permanent_delete',
      entityType: item.entityType,
      entityId: item.entityId,
      entityName: item.entityLabel,
      reason: input.reason ?? 'Permanent delete',
      companyKey: item.companyKey,
    });
    return item;
  });
}
