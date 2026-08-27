import { and, eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '@/db/schema';
import { stockLots, stockMovements } from '@/db/schema';
import { assertNonNegativeStock } from '@/lib/server/business-guards';
import { ApiError } from '@/lib/server/api-helpers';

type Tx = NodePgDatabase<typeof schema>;

export type StockMovementType =
  | 'WAGON_UNLOAD'
  | 'GOODS_RECEIPT'
  | 'SALE_DELIVERY'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN'
  | 'PURCHASE_RETURN'
  | 'SALES_RETURN'
  | 'STOCKTAKE_ADJUSTMENT'
  | 'MANUAL_ADJUSTMENT'
  | 'RESERVE'
  | 'UNRESERVE'
  | 'REVERSAL';

export type InsertStockMovementInput = {
  transactionId?: number;
  companyKey: string;
  companyId?: number;
  movementType: StockMovementType;
  warehouseId: number;
  stockLotId?: number;
  productCode: string;
  productName?: string;
  productId?: number;
  sourceType?: string;
  sourceId?: number;
  quantityIn?: number;
  quantityOut?: number;
  unit?: string;
  cost?: number;
  movementDate?: string;
  userId?: number;
  status?: string;
  notes?: string;
  /** Skip negative stock check (admin override flows) */
  skipNegativeCheck?: boolean;
};

function round3(n: number) {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}

/** Physical qty = Σ(in) - Σ(out) for warehouse+product */
export async function getPhysicalQty(
  tx: Tx,
  warehouseId: number,
  productCode: string
): Promise<number> {
  const inRows = await tx
    .select({ qty: sql<string>`coalesce(sum(${stockMovements.qty}), 0)` })
    .from(stockMovements)
    .where(
      and(
        eq(stockMovements.warehouseId, warehouseId),
        eq(stockMovements.productCode, productCode),
        eq(stockMovements.direction, 'in')
      )
    );
  const outRows = await tx
    .select({ qty: sql<string>`coalesce(sum(${stockMovements.qty}), 0)` })
    .from(stockMovements)
    .where(
      and(
        eq(stockMovements.warehouseId, warehouseId),
        eq(stockMovements.productCode, productCode),
        eq(stockMovements.direction, 'out')
      )
    );
  return round3(Number(inRows[0]?.qty || 0) - Number(outRows[0]?.qty || 0));
}

/** Reserved qty from stock_lots.reserved sum */
export async function getReservedQty(
  tx: Tx,
  warehouseId: number,
  productCode: string
): Promise<number> {
  const rows = await tx
    .select({ qty: sql<string>`coalesce(sum(${stockLots.reserved}), 0)` })
    .from(stockLots)
    .where(
      and(
        eq(stockLots.warehouseId, warehouseId),
        eq(stockLots.productCode, productCode),
        eq(stockLots.status, 'active')
      )
    );
  return round3(Number(rows[0]?.qty || 0));
}

export type InventoryBalance = {
  warehouseId: number;
  productCode: string;
  physical: number;
  reserved: number;
  available: number;
  inTransit: number;
  value: number;
};

/** Qty dispatched from warehouse (TRANSFER_OUT) not yet received (TRANSFER_IN). */
export async function getInTransitQty(
  tx: Tx,
  warehouseId: number,
  productCode: string
): Promise<number> {
  const outAgg = await tx
    .select({
      transactionId: stockMovements.transactionId,
      qty: sql<string>`coalesce(sum(${stockMovements.qty}), 0)`,
    })
    .from(stockMovements)
    .where(
      and(
        eq(stockMovements.warehouseId, warehouseId),
        eq(stockMovements.productCode, productCode),
        eq(stockMovements.movementType, 'transfer_out')
      )
    )
    .groupBy(stockMovements.transactionId);

  let inTransit = 0;
  for (const row of outAgg) {
    const outQty = Number(row.qty);
    if (!row.transactionId) {
      inTransit += outQty;
      continue;
    }
    const inRows = await tx
      .select({ qty: sql<string>`coalesce(sum(${stockMovements.qty}), 0)` })
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.transactionId, row.transactionId),
          eq(stockMovements.movementType, 'transfer_in')
        )
      );
    const received = Number(inRows[0]?.qty || 0);
    inTransit += Math.max(0, outQty - received);
  }
  return round3(inTransit);
}

/** Inventory value from active lots (qty × landed cost or unit price). */
export async function getInventoryValue(
  tx: Tx,
  warehouseId: number,
  productCode: string
): Promise<number> {
  const rows = await tx
    .select({
      qty: stockLots.qty,
      unitPrice: stockLots.unitPrice,
      landedCostPerUnit: stockLots.landedCostPerUnit,
    })
    .from(stockLots)
    .where(
      and(
        eq(stockLots.warehouseId, warehouseId),
        eq(stockLots.productCode, productCode),
        eq(stockLots.status, 'active')
      )
    );
  let value = 0;
  for (const r of rows) {
    const cost = Number(r.landedCostPerUnit || r.unitPrice || 0);
    value += Number(r.qty) * cost;
  }
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export async function getInventoryBalance(
  tx: Tx,
  warehouseId: number,
  productCode: string
): Promise<InventoryBalance> {
  const physical = await getPhysicalQty(tx, warehouseId, productCode);
  const reserved = await getReservedQty(tx, warehouseId, productCode);
  const inTransit = await getInTransitQty(tx, warehouseId, productCode);
  const value = await getInventoryValue(tx, warehouseId, productCode);
  return {
    warehouseId,
    productCode,
    physical,
    reserved,
    available: round3(physical - reserved),
    inTransit,
    value,
  };
}

/**
 * Insert stock movement + enforce non-negative physical stock on outbound.
 */
export async function insertStockMovement(tx: Tx, input: InsertStockMovementInput) {
  const qtyIn = round3(input.quantityIn || 0);
  const qtyOut = round3(input.quantityOut || 0);
  if (qtyIn <= 0 && qtyOut <= 0) {
    throw new ApiError(400, 'quantityIn یا quantityOut باید بزرگ‌تر از صفر باشد');
  }
  if (qtyIn > 0 && qtyOut > 0) {
    throw new ApiError(400, 'حرکت نمی‌تواند همزمان ورود و خروج داشته باشد');
  }

  if (qtyOut > 0 && !input.skipNegativeCheck) {
    const physical = await getPhysicalQty(tx, input.warehouseId, input.productCode);
    assertNonNegativeStock({
      currentQty: physical,
      deltaOut: qtyOut,
      context: `${input.movementType} · ${input.productCode}`,
    });
  }

  const direction = qtyIn > 0 ? 'in' : 'out';
  const qty = qtyIn > 0 ? qtyIn : qtyOut;

  const [row] = await tx
    .insert(stockMovements)
    .values({
      transactionId: input.transactionId,
      companyKey: input.companyKey,
      movementType: input.movementType.toLowerCase(),
      warehouseId: input.warehouseId,
      stockLotId: input.stockLotId,
      productCode: input.productCode,
      productName: input.productName,
      qty: String(qty),
      unit: input.unit || 'تن',
      direction,
      notes: input.notes || `${input.sourceType || ''}:${input.sourceId || ''}`,
    })
    .returning();

  return row;
}

/** Reserve stock on a lot (sale order) — physical unchanged */
export async function reserveStock(
  tx: Tx,
  input: {
    stockLotId: number;
    qty: number;
    transactionId?: number;
    companyKey: string;
    warehouseId: number;
    productCode: string;
    productName?: string;
    userId?: number;
  }
) {
  const lotRows = await tx
    .select()
    .from(stockLots)
    .where(eq(stockLots.id, input.stockLotId))
    .for('update');
  const lot = lotRows[0];
  if (!lot) throw new ApiError(404, 'Stock lot یافت نشد');

  const available = round3(Number(lot.qty) - Number(lot.reserved));
  if (input.qty > available + 0.0005) {
    throw new ApiError(
      400,
      `رزرو بیش از موجودی قابل استفاده: available=${available}, requested=${input.qty}`
    );
  }

  await tx
    .update(stockLots)
    .set({
      reserved: String(round3(Number(lot.reserved) + input.qty)),
      updatedAt: new Date(),
    })
    .where(eq(stockLots.id, input.stockLotId));

  return insertStockMovement(tx, {
    transactionId: input.transactionId,
    companyKey: input.companyKey,
    movementType: 'RESERVE',
    warehouseId: input.warehouseId,
    stockLotId: input.stockLotId,
    productCode: input.productCode,
    productName: input.productName,
    quantityOut: input.qty,
    userId: input.userId,
    notes: 'reserve',
    skipNegativeCheck: true,
  });
}

/** Release reservation */
export async function unreserveStock(
  tx: Tx,
  input: {
    stockLotId: number;
    qty: number;
    transactionId?: number;
    companyKey: string;
    warehouseId: number;
    productCode: string;
    productName?: string;
    userId?: number;
  }
) {
  const lotRows = await tx
    .select()
    .from(stockLots)
    .where(eq(stockLots.id, input.stockLotId))
    .for('update');
  const lot = lotRows[0];
  if (!lot) throw new ApiError(404, 'Stock lot یافت نشد');

  const reserved = Number(lot.reserved);
  if (input.qty > reserved + 0.0005) {
    throw new ApiError(400, `آزادسازی رزرو بیش از reserved=${reserved}`);
  }

  await tx
    .update(stockLots)
    .set({
      reserved: String(round3(reserved - input.qty)),
      updatedAt: new Date(),
    })
    .where(eq(stockLots.id, input.stockLotId));

  return insertStockMovement(tx, {
    transactionId: input.transactionId,
    companyKey: input.companyKey,
    movementType: 'UNRESERVE',
    warehouseId: input.warehouseId,
    stockLotId: input.stockLotId,
    productCode: input.productCode,
    productName: input.productName,
    quantityIn: input.qty,
    userId: input.userId,
    notes: 'unreserve',
    skipNegativeCheck: true,
  });
}

/** Delivery: physical out + reduce reserved */
export async function postDeliveryMovement(
  tx: Tx,
  input: {
    transactionId: number;
    companyKey: string;
    warehouseId: number;
    stockLotId: number;
    productCode: string;
    productName?: string;
    qty: number;
    userId?: number;
  }
) {
  const lotRows = await tx
    .select()
    .from(stockLots)
    .where(eq(stockLots.id, input.stockLotId))
    .for('update');
  const lot = lotRows[0];
  if (!lot) throw new ApiError(404, 'Stock lot یافت نشد');

  const reserved = Number(lot.reserved);
  const unreserveQty = Math.min(reserved, input.qty);

  await tx
    .update(stockLots)
    .set({
      qty: String(round3(Number(lot.qty) - input.qty)),
      reserved: String(round3(reserved - unreserveQty)),
      soldQty: String(round3(Number(lot.soldQty) + input.qty)),
      updatedAt: new Date(),
    })
    .where(eq(stockLots.id, input.stockLotId));

  return insertStockMovement(tx, {
    transactionId: input.transactionId,
    companyKey: input.companyKey,
    movementType: 'SALE_DELIVERY',
    warehouseId: input.warehouseId,
    stockLotId: input.stockLotId,
    productCode: input.productCode,
    productName: input.productName,
    quantityOut: input.qty,
    userId: input.userId,
    sourceType: 'delivery',
  });
}

/** Reverse movement: create opposite movement, never delete original */
export async function reverseStockMovement(
  tx: Tx,
  originalMovementId: number,
  input: {
    transactionId: number;
    companyKey: string;
    userId?: number;
    reason?: string;
  }
) {
  const origRows = await tx
    .select()
    .from(stockMovements)
    .where(eq(stockMovements.id, originalMovementId));
  const orig = origRows[0];
  if (!orig) throw new ApiError(404, 'حرکت موجودی یافت نشد');

  const qty = Number(orig.qty);
  const isIn = orig.direction === 'in';

  return insertStockMovement(tx, {
    transactionId: input.transactionId,
    companyKey: input.companyKey,
    movementType: 'REVERSAL',
    warehouseId: orig.warehouseId!,
    stockLotId: orig.stockLotId ?? undefined,
    productCode: orig.productCode || 'UNKNOWN',
    productName: orig.productName ?? undefined,
    quantityIn: isIn ? undefined : qty,
    quantityOut: isIn ? qty : undefined,
    userId: input.userId,
    notes: `reverse #${originalMovementId}: ${input.reason || ''}`,
    sourceType: 'reversal',
    sourceId: originalMovementId,
  });
}
