import { NextRequest } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { exchangeHouses } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { auditMasterDataChange } from '@/lib/server/master-data/audit';
import { jsonArchived, jsonItem } from '@/lib/server/master-data/responses';

type RouteCtx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(_request);
    requireActionPermission(user.role || 'user', 'exchange.view');
    requireDb();
    const id = Number((await ctx.params).id);
    const [row] = await db.select().from(exchangeHouses).where(eq(exchangeHouses.id, id)).limit(1);
    if (!row) throw new LocalizedApiError(404, { code: 'EXCHANGE_HOUSE_NOT_FOUND', messageFa: 'صرافی یافت نشد', messageEn: 'Exchange house not found' });
    return jsonItem(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function PATCH(request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'exchange.edit');
    requireDb();
    const id = Number((await ctx.params).id);
    const body = (await request.json()) as Record<string, unknown>;
    const [existing] = await db.select().from(exchangeHouses).where(eq(exchangeHouses.id, id)).limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'EXCHANGE_HOUSE_NOT_FOUND', messageFa: 'صرافی یافت نشد', messageEn: 'Exchange house not found' });
    const patch: Record<string, unknown> = {};
    for (const key of [
      'name',
      'phone',
      'whatsapp',
      'contactPerson',
      'address',
      'kind',
      'location',
      'notes',
    ] as const) {
      if (body[key] != null) patch[key] = body[key];
    }
    if (body.isActive != null) patch.isActive = body.isActive;
    const [row] = await db.update(exchangeHouses).set(patch).where(eq(exchangeHouses.id, id)).returning();
    await auditMasterDataChange({
      user,
      action: 'update',
      entityType: 'exchange_house',
      entityId: row.id,
      entityName: row.name,
      oldValue: existing,
      newValue: row,
      companyKey: 'arya',
    });
    return jsonItem(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(_request);
    requireActionPermission(user.role || 'user', 'exchange.delete');
    requireDb();
    const id = Number((await ctx.params).id);
    const [existing] = await db.select().from(exchangeHouses).where(eq(exchangeHouses.id, id)).limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'EXCHANGE_HOUSE_NOT_FOUND', messageFa: 'صرافی یافت نشد', messageEn: 'Exchange house not found' });
    const [row] = await db
      .update(exchangeHouses)
      .set({ isActive: false })
      .where(eq(exchangeHouses.id, id))
      .returning();
    await auditMasterDataChange({
      user,
      action: 'archive',
      entityType: 'exchange_house',
      entityId: row.id,
      entityName: row.name,
      oldValue: existing,
      newValue: row,
      companyKey: 'arya',
    });
    return jsonArchived(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}
