import { NextRequest } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { deliveries } from '@/db/schema';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { postDeliveryAtomic } from '@/lib/server/stock-service';
import { jsonCreated } from '@/lib/server/master-data/responses';

/** Delivery = physical stock movement linked to sale order. */
export async function GET(request: NextRequest) {
  try {
    requireApiUser(request);
    requireDb();
    const rows = await db.select().from(deliveries).orderBy(desc(deliveries.id)).limit(100);
    return Response.json({ items: rows, source: 'postgres' });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'delivery.create');
    requireDb();
    const body = (await request.json()) as Record<string, unknown>;
    const result = await postDeliveryAtomic({
      companyKey: String(body.companyKey || 'arya'),
      companyId: Number(body.companyId || 1),
      date: String(body.date || new Date().toISOString().slice(0, 10)),
      warehouseId: Number(body.warehouseId),
      stockLotId: Number(body.stockLotId),
      productCode: String(body.productCode),
      productName: body.productName ? String(body.productName) : undefined,
      qty: Number(body.qty),
      userId: user.userId,
      userName: user.email,
      saleOrderId: body.saleOrderId ? Number(body.saleOrderId) : undefined,
      customerId: body.customerId ? Number(body.customerId) : undefined,
      notes: body.notes ? String(body.notes) : undefined,
    });
    const [delivery] = await db
      .insert(deliveries)
      .values({
        deliveryNumber: String(body.deliveryNumber || `DL-${Date.now()}`),
        deliveryDate: String(body.date || new Date().toISOString().slice(0, 10)),
        salesOrderId: body.saleOrderId ? Number(body.saleOrderId) : undefined,
        customerId: Number(body.customerId),
        productId: Number(body.productId),
        warehouseId: Number(body.warehouseId),
        quantity: String(body.qty),
        driverName: body.driverName ? String(body.driverName) : undefined,
        vehiclePlate: body.vehiclePlate ? String(body.vehiclePlate) : undefined,
        notes: body.notes ? String(body.notes) : undefined,
        createdBy: user.userId,
      })
      .returning();
    return jsonCreated({ delivery, stock: result });
  } catch (err) {
    return jsonError(err);
  }
}
