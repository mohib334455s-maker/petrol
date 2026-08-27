import { NextRequest, NextResponse } from 'next/server';
import { localizedJsonError, LocalizedApiError } from '@/lib/i18n/api-errors';
import { requireApiUser } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import {
  listRecycleBin,
  permanentDelete,
  restoreRecycled,
  softDelete,
  checkRestoreReferences,
} from '@/lib/admin/recycle-service';
import { getAdminStore } from '@/lib/admin/file-store';

function userName(user: { fullName?: string; email?: string }) {
  return user.fullName || user.email || 'user';
}

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'deleted_data.view');
    const items = await listRecycleBin();
    return NextResponse.json({
      items: items.map((item) => ({
        ...item,
        restoreCheck: checkRestoreReferences(item),
      })),
    });
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    const body = (await request.json()) as {
      action: 'soft_delete' | 'restore' | 'permanent_delete';
      id?: string;
      entityType?: string;
      entityId?: string;
      entityLabel?: string;
      module?: string;
      companyKey?: string;
      snapshot?: unknown;
      reason?: string;
      status?: string;
    };

    if (body.action === 'soft_delete') {
      requireActionPermission(user.role, 'deleted_data.view');
      const row = await softDelete({
        entityType: body.entityType!,
        entityId: body.entityId!,
        entityLabel: body.entityLabel!,
        module: body.module!,
        companyKey: body.companyKey,
        snapshot: body.snapshot,
        deletedBy: userName(user),
        reason: body.reason,
        status: body.status,
      });
      return NextResponse.json({ item: row });
    }

    if (body.action === 'restore') {
      requireActionPermission(user.role, 'deleted_data.restore');
      const result = await restoreRecycled({ id: body.id!, restoredBy: userName(user) });
      return NextResponse.json(result);
    }

    if (body.action === 'permanent_delete') {
      requireActionPermission(user.role, 'deleted_data.permanent_delete');
      const item = await permanentDelete({
        id: body.id!,
        deletedBy: userName(user),
        reason: body.reason,
      });
      return NextResponse.json({ item });
    }

    throw new LocalizedApiError(500, {
      code: 'INVALID_ACTION',
      messageFa: 'action نامعتبر',
      messageEn: 'Invalid action',
    });
  } catch (err) {
    return localizedJsonError(err);
  }
}

/** Preview helper for restore UI */
export async function PATCH(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'deleted_data.view');
    const { id } = (await request.json()) as { id: string };
    const store = await getAdminStore();
    const item = store.recycle.find((r) => r.id === id);
    if (!item) {
      throw new LocalizedApiError(500, {
        code: 'RECYCLE_ITEM_NOT_FOUND',
        messageFa: 'یافت نشد',
        messageEn: 'Recycle-bin item not found',
      });
    }
    return NextResponse.json({ item, restoreCheck: checkRestoreReferences(item) });
  } catch (err) {
    return localizedJsonError(err);
  }
}
