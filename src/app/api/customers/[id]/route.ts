import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { customers } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { assertRecordCompanyAccess } from '@/lib/server/master-data/company-scope';
import { auditMasterDataChange } from '@/lib/server/master-data/audit';
import { jsonArchived, jsonItem } from '@/lib/server/master-data/responses';

type RouteCtx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'customer.view');
    requireDb();
    const id = Number((await ctx.params).id);
    if (!id) return NextResponse.json({ code: 'INVALID_ID', messageFa: 'شناسه نامعتبر است', messageEn: 'Invalid ID', error: 'invalid id' }, { status: 400 });

    const [row] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
    if (!row) throw new LocalizedApiError(404, { code: 'CUSTOMER_NOT_FOUND', messageFa: 'مشتری یافت نشد', messageEn: 'Customer not found' });
    assertRecordCompanyAccess(user, row.companyId);
    return jsonItem(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function PATCH(request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'customer.edit');
    requireDb();
    const id = Number((await ctx.params).id);
    const body = (await request.json()) as Record<string, unknown>;

    const [existing] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'CUSTOMER_NOT_FOUND', messageFa: 'مشتری یافت نشد', messageEn: 'Customer not found' });
    assertRecordCompanyAccess(user, existing.companyId);

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    for (const key of [
      'name',
      'nameEn',
      'phone',
      'email',
      'address',
      'contactPerson',
      'notes',
      'status',
    ] as const) {
      if (body[key] != null) patch[key] = body[key];
    }
    if (body.creditLimit != null) patch.creditLimit = String(body.creditLimit);
    if (body.isActive != null) patch.isActive = body.isActive;

    const [row] = await db
      .update(customers)
      .set(patch)
      .where(and(eq(customers.id, id), eq(customers.companyId, existing.companyId)))
      .returning();

    await auditMasterDataChange({
      user,
      action: 'update',
      entityType: 'customer',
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

export async function DELETE(request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'customer.delete');
    requireDb();
    const id = Number((await ctx.params).id);

    const [existing] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'CUSTOMER_NOT_FOUND', messageFa: 'مشتری یافت نشد', messageEn: 'Customer not found' });
    assertRecordCompanyAccess(user, existing.companyId);

    const [row] = await db
      .update(customers)
      .set({ isActive: false, status: 'archived', updatedAt: new Date() })
      .where(and(eq(customers.id, id), eq(customers.companyId, existing.companyId)))
      .returning();

    await auditMasterDataChange({
      user,
      action: 'archive',
      entityType: 'customer',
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
