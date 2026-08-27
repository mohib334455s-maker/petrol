import { NextRequest } from 'next/server';
import { desc } from 'drizzle-orm';
import { db } from '@/db';
import { purchaseOrdersDb } from '@/db/schema';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { resolveCompanyScope } from '@/lib/server/master-data/company-scope';
import { jsonCreated } from '@/lib/server/master-data/responses';

export async function GET() {
  try {
    requireDb();
    const rows = await db.select().from(purchaseOrdersDb).orderBy(desc(purchaseOrdersDb.id)).limit(100);
    return Response.json({ items: rows, source: 'postgres' });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'invoice.post');
    requireDb();
    const body = (await request.json()) as Record<string, unknown>;
    const scope = resolveCompanyScope(user, body.companyKey as string);
    const qty = Number(body.qty || 0);
    const unitPrice = Number(body.unitPrice || 0);
    const [row] = await db
      .insert(purchaseOrdersDb)
      .values({
        code: String(body.code || `PO-${Date.now()}`),
        companyKey: scope.companyKey,
        companyId: scope.companyId,
        supplierId: Number(body.supplierId),
        productCode: String(body.productCode),
        productName: body.productName ? String(body.productName) : undefined,
        qty: String(qty),
        unit: String(body.unit || 'ton'),
        unitPrice: String(unitPrice),
        amount: String(qty * unitPrice),
        currency: String(body.currency || 'USD'),
        orderDate: String(body.orderDate || new Date().toISOString().slice(0, 10)),
        status: 'pending',
        contractId: body.contractId ? Number(body.contractId) : undefined,
        notes: body.notes ? String(body.notes) : undefined,
      })
      .returning();
    return jsonCreated(row);
  } catch (err) {
    return jsonError(err);
  }
}
