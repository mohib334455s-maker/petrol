import { NextRequest } from 'next/server';
import { db } from '@/db';
import { goodsReceipts, stockLots } from '@/db/schema';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { insertStockMovement, nextDocNumber } from '@/lib/server/transaction-engine';
import { jsonCreated } from '@/lib/server/master-data/responses';

/** Goods Receipt → Stock Movement GOODS_RECEIPT → Stock Lot */
export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'stock.adjust');
    requireDb();
    const body = (await request.json()) as Record<string, unknown>;
    const qty = Number(body.receivedQty || 0);
    const companyKey = String(body.companyKey || 'arya');

    const result = await db.transaction(async (tx) => {
      const txnNumber = await nextDocNumber(tx, 'TXN', companyKey);
      const [lot] = await tx
        .insert(stockLots)
        .values({
          companyKey,
          warehouseId: Number(body.warehouseId),
          productCode: String(body.productCode),
          productName: String(body.productName || body.productCode),
          unit: String(body.unit || 'ton'),
          qty: String(qty),
          qtyOriginal: String(qty),
          supplierId: Number(body.supplierId),
          status: 'active',
          receivedDate: String(body.receiptDate || new Date().toISOString().slice(0, 10)),
        })
        .returning();

      await insertStockMovement(tx, {
        companyKey,
        movementType: 'GOODS_RECEIPT',
        warehouseId: Number(body.warehouseId),
        stockLotId: lot.id,
        productCode: String(body.productCode),
        productName: String(body.productName || body.productCode),
        quantityIn: qty,
        notes: body.notes ? String(body.notes) : 'Goods receipt',
      });

      const [gr] = await tx
        .insert(goodsReceipts)
        .values({
          number: String(body.number || `GR-${Date.now()}`),
          purchaseOrderId: Number(body.purchaseOrderId),
          companyKey,
          supplierId: Number(body.supplierId),
          warehouseId: Number(body.warehouseId),
          receivedQty: String(qty),
          receiptDate: String(body.receiptDate || new Date().toISOString().slice(0, 10)),
          stockLotId: lot.id,
          status: 'approved',
          notes: body.notes ? String(body.notes) : undefined,
        })
        .returning();

      return { goodsReceipt: gr, stockLot: lot, transactionNumber: txnNumber };
    });

    return jsonCreated(result);
  } catch (err) {
    return jsonError(err);
  }
}
