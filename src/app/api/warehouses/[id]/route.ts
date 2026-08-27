import { NextRequest } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { warehouses } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { assertRecordCompanyAccess } from '@/lib/server/master-data/company-scope';
import { auditMasterDataChange } from '@/lib/server/master-data/audit';
import { jsonArchived, jsonItem } from '@/lib/server/master-data/responses';

type RouteCtx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(_request);
    requireActionPermission(user.role || 'user', 'warehouse.view');
    requireDb();
    const id = Number((await ctx.params).id);
    const [row] = await db.select().from(warehouses).where(eq(warehouses.id, id)).limit(1);
    if (!row) throw new LocalizedApiError(404, { code: 'WAREHOUSE_NOT_FOUND', messageFa: 'گدام یافت نشد', messageEn: 'Warehouse not found' });
    assertRecordCompanyAccess(user, row.companyId);
    return jsonItem(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function PATCH(request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'warehouse.edit');
    requireDb();
    const id = Number((await ctx.params).id);
    const body = (await request.json()) as Record<string, unknown>;
    const [existing] = await db.select().from(warehouses).where(eq(warehouses.id, id)).limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'WAREHOUSE_NOT_FOUND', messageFa: 'گدام یافت نشد', messageEn: 'Warehouse not found' });
    assertRecordCompanyAccess(user, existing.companyId);
    const patch: Record<string, unknown> = {};
    for (const key of ['name', 'code', 'type', 'location', 'unit'] as const) {
      if (body[key] != null) patch[key] = body[key];
    }
    if (body.capacity != null) patch.capacity = String(body.capacity);
    if (body.isActive != null) patch.isActive = body.isActive;
    const [row] = await db
      .update(warehouses)
      .set(patch)
      .where(and(eq(warehouses.id, id), eq(warehouses.companyId, existing.companyId)))
      .returning();
    await auditMasterDataChange({
      user,
      action: 'update',
      entityType: 'warehouse',
      entityId: row.id,
      entityName: row.name,
      oldValue: existing,
      newValue: row,
      companyKey: existing.companyId === 2 ? 'turkmen' : 'arya',
    });
    return jsonItem(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(_request);
    requireActionPermission(user.role || 'user', 'warehouse.delete');
    requireDb();
    const id = Number((await ctx.params).id);
    const [existing] = await db.select().from(warehouses).where(eq(warehouses.id, id)).limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'WAREHOUSE_NOT_FOUND', messageFa: 'گدام یافت نشد', messageEn: 'Warehouse not found' });
    assertRecordCompanyAccess(user, existing.companyId);
    const [row] = await db
      .update(warehouses)
      .set({ isActive: false })
      .where(and(eq(warehouses.id, id), eq(warehouses.companyId, existing.companyId)))
      .returning();
    await auditMasterDataChange({
      user,
      action: 'archive',
      entityType: 'warehouse',
      entityId: row.id,
      entityName: row.name,
      oldValue: existing,
      newValue: row,
      companyKey: existing.companyId === 2 ? 'turkmen' : 'arya',
    });
    return jsonArchived(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}
