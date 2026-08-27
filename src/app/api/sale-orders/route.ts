import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { salesOrders } from '@/db/schema';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { parseListParams, paginateSlice } from '@/lib/server/master-data/base';
import { resolveCompanyScope } from '@/lib/server/master-data/company-scope';
import { jsonCreated, jsonList } from '@/lib/server/master-data/responses';

/** Sale Order = commercial agreement (not physical movement, not AR invoice). */
export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'sale.create');
    requireDb();
    const params = parseListParams(new URL(request.url).searchParams);
    const scope = resolveCompanyScope(user, params.companyKey);
    const rows = await db
      .select()
      .from(salesOrders)
      .where(eq(salesOrders.companyId, scope.companyId))
      .orderBy(desc(salesOrders.id));
    return jsonList(paginateSlice(rows, params.page, params.pageSize));
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'sale.create');
    requireDb();
    const body = (await request.json()) as Record<string, unknown>;
    const scope = resolveCompanyScope(user, body.companyKey as string);
    const qty = Number(body.quantity || 0);
    const price = Number(body.pricePerUnit || 0);
    const [row] = await db
      .insert(salesOrders)
      .values({
        orderNumber: String(body.orderNumber || `SO-${Date.now()}`),
        orderDate: String(body.orderDate || new Date().toISOString().slice(0, 10)),
        companyId: scope.companyId,
        customerId: Number(body.customerId),
        productId: Number(body.productId),
        quantity: String(qty),
        pricePerUnit: String(price),
        totalAmount: String(qty * price),
        currency: String(body.currency || 'USD'),
        warehouseId: body.warehouseId ? Number(body.warehouseId) : undefined,
        status: 'pending',
        notes: body.notes ? String(body.notes) : undefined,
        createdBy: user.userId,
      })
      .returning();
    return jsonCreated(row);
  } catch (err) {
    return jsonError(err);
  }
}
