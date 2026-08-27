import { NextRequest } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { companies } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { auditMasterDataChange } from '@/lib/server/master-data/audit';
import { jsonArchived, jsonItem } from '@/lib/server/master-data/responses';

type RouteCtx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(_request);
    requireActionPermission(user.role || 'user', 'company.view');
    requireDb();
    const id = Number((await ctx.params).id);
    const [row] = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
    if (!row) throw new LocalizedApiError(404, { code: 'COMPANY_NOT_FOUND', messageFa: 'شرکت یافت نشد', messageEn: 'Company not found' });
    return jsonItem(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function PATCH(request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'company.edit');
    requireDb();
    const id = Number((await ctx.params).id);
    const body = (await request.json()) as Record<string, unknown>;
    const [existing] = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'COMPANY_NOT_FOUND', messageFa: 'شرکت یافت نشد', messageEn: 'Company not found' });
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    for (const key of [
      'name',
      'nameEn',
      'taxId',
      'registrationNumber',
      'address',
      'phone',
      'email',
    ] as const) {
      if (body[key] != null) patch[key] = body[key];
    }
    if (body.isActive != null) patch.isActive = body.isActive;
    const [row] = await db.update(companies).set(patch).where(eq(companies.id, id)).returning();
    await auditMasterDataChange({
      user,
      action: 'update',
      entityType: 'company',
      entityId: row.id,
      entityName: row.name,
      oldValue: existing,
      newValue: row,
      companyKey: row.key || 'arya',
    });
    return jsonItem(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(_request);
    requireActionPermission(user.role || 'user', 'company.edit');
    requireDb();
    const id = Number((await ctx.params).id);
    const [existing] = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'COMPANY_NOT_FOUND', messageFa: 'شرکت یافت نشد', messageEn: 'Company not found' });
    const [row] = await db
      .update(companies)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(companies.id, id))
      .returning();
    await auditMasterDataChange({
      user,
      action: 'archive',
      entityType: 'company',
      entityId: row.id,
      entityName: row.name,
      oldValue: existing,
      newValue: row,
      companyKey: row.key || 'arya',
    });
    return jsonArchived(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}
