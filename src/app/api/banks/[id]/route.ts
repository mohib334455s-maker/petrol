import { NextRequest } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { cashAccounts } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { assertRecordCompanyAccess } from '@/lib/server/master-data/company-scope';
import { auditMasterDataChange } from '@/lib/server/master-data/audit';
import { jsonArchived, jsonItem } from '@/lib/server/master-data/responses';

type RouteCtx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(_request);
    requireActionPermission(user.role || 'user', 'bank.view');
    requireDb();
    const id = Number((await ctx.params).id);
    const [row] = await db
      .select()
      .from(cashAccounts)
      .where(and(eq(cashAccounts.id, id), eq(cashAccounts.accountType, 'bank')))
      .limit(1);
    if (!row) throw new LocalizedApiError(404, { code: 'BANK_NOT_FOUND', messageFa: 'بانک یافت نشد', messageEn: 'Bank not found' });
    assertRecordCompanyAccess(user, row.companyId ?? 0);
    return jsonItem(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function PATCH(request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'bank.edit');
    requireDb();
    const id = Number((await ctx.params).id);
    const body = (await request.json()) as Record<string, unknown>;
    const [existing] = await db
      .select()
      .from(cashAccounts)
      .where(and(eq(cashAccounts.id, id), eq(cashAccounts.accountType, 'bank')))
      .limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'BANK_NOT_FOUND', messageFa: 'بانک یافت نشد', messageEn: 'Bank not found' });
    assertRecordCompanyAccess(user, existing.companyId ?? 0);
    const patch: Record<string, unknown> = {};
    for (const key of ['name', 'nameEn', 'code', 'currency'] as const) {
      if (body[key] != null) patch[key] = body[key];
    }
    if (body.isActive != null) patch.isActive = body.isActive;
    const [row] = await db.update(cashAccounts).set(patch).where(eq(cashAccounts.id, id)).returning();
    await auditMasterDataChange({
      user,
      action: 'update',
      entityType: 'bank',
      entityId: row.id,
      entityName: row.name,
      oldValue: existing,
      newValue: row,
      companyKey: row.companyKey,
    });
    return jsonItem(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(_request);
    requireActionPermission(user.role || 'user', 'bank.delete');
    requireDb();
    const id = Number((await ctx.params).id);
    const [existing] = await db
      .select()
      .from(cashAccounts)
      .where(and(eq(cashAccounts.id, id), eq(cashAccounts.accountType, 'bank')))
      .limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'BANK_NOT_FOUND', messageFa: 'بانک یافت نشد', messageEn: 'Bank not found' });
    assertRecordCompanyAccess(user, existing.companyId ?? 0);
    const [row] = await db
      .update(cashAccounts)
      .set({ isActive: false })
      .where(eq(cashAccounts.id, id))
      .returning();
    await auditMasterDataChange({
      user,
      action: 'archive',
      entityType: 'bank',
      entityId: row.id,
      entityName: row.name,
      oldValue: existing,
      newValue: row,
      companyKey: row.companyKey,
    });
    return jsonArchived(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}
