import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  businessTransactions,
  contracts,
  purchaseInvoicesDb,
  suppliers,
} from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { assertRecordCompanyAccess } from '@/lib/server/master-data/company-scope';
import { auditMasterDataChange } from '@/lib/server/master-data/audit';
import { jsonArchived, jsonItem } from '@/lib/server/master-data/responses';

type RouteCtx = { params: Promise<{ id: string }> };

async function supplierRelations(supplierId: number, companyId: number) {
  const contractRows = await db
    .select({ id: contracts.id })
    .from(contracts)
    .where(and(eq(contracts.supplierId, supplierId), eq(contracts.companyId, companyId)));

  const invoiceRows = await db
    .select({ id: purchaseInvoicesDb.id })
    .from(purchaseInvoicesDb)
    .where(eq(purchaseInvoicesDb.supplierId, supplierId));

  const paymentRows = await db
    .select({ id: businessTransactions.id })
    .from(businessTransactions)
    .where(
      and(
        eq(businessTransactions.supplierId, supplierId),
        eq(businessTransactions.companyId, companyId)
      )
    );

  return {
    contractsCount: contractRows.length,
    invoicesCount: invoiceRows.length,
    paymentsCount: paymentRows.length,
  };
}

export async function GET(request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'supplier.view');
    requireDb();
    const id = Number((await ctx.params).id);
    const [row] = await db.select().from(suppliers).where(eq(suppliers.id, id)).limit(1);
    if (!row) throw new LocalizedApiError(404, { code: 'SUPPLIER_NOT_FOUND', messageFa: 'تأمین‌کننده یافت نشد', messageEn: 'Supplier not found' });
    assertRecordCompanyAccess(user, row.companyId);
    const relations = await supplierRelations(row.id, row.companyId);
    return jsonItem({ ...row, relations });
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function PATCH(request: NextRequest, ctx: RouteCtx) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'supplier.edit');
    requireDb();
    const id = Number((await ctx.params).id);
    const body = (await request.json()) as Record<string, unknown>;
    const [existing] = await db.select().from(suppliers).where(eq(suppliers.id, id)).limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'SUPPLIER_NOT_FOUND', messageFa: 'تأمین‌کننده یافت نشد', messageEn: 'Supplier not found' });
    assertRecordCompanyAccess(user, existing.companyId);

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    for (const key of [
      'name',
      'nameEn',
      'country',
      'phone',
      'email',
      'address',
      'contactPerson',
      'notes',
      'status',
    ] as const) {
      if (body[key] != null) patch[key] = body[key];
    }
    if (body.isActive != null) patch.isActive = body.isActive;

    const [row] = await db
      .update(suppliers)
      .set(patch)
      .where(and(eq(suppliers.id, id), eq(suppliers.companyId, existing.companyId)))
      .returning();

    await auditMasterDataChange({
      user,
      action: 'update',
      entityType: 'supplier',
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
    requireActionPermission(user.role || 'user', 'supplier.delete');
    requireDb();
    const id = Number((await ctx.params).id);
    const [existing] = await db.select().from(suppliers).where(eq(suppliers.id, id)).limit(1);
    if (!existing) throw new LocalizedApiError(404, { code: 'SUPPLIER_NOT_FOUND', messageFa: 'تأمین‌کننده یافت نشد', messageEn: 'Supplier not found' });
    assertRecordCompanyAccess(user, existing.companyId);

    const [row] = await db
      .update(suppliers)
      .set({ isActive: false, status: 'archived', updatedAt: new Date() })
      .where(and(eq(suppliers.id, id), eq(suppliers.companyId, existing.companyId)))
      .returning();

    await auditMasterDataChange({
      user,
      action: 'archive',
      entityType: 'supplier',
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
