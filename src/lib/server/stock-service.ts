import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { businessTransactions, stockLots, warehouses } from '@/db/schema';
import { ApiError } from '@/lib/server/api-helpers';
import {
  getInventoryBalance,
  insertAuditEvent,
  insertStockMovement,
  nextDocNumber,
  postDeliveryMovement,
  reverseStockMovement,
} from '@/lib/server/transaction-engine';

function round3(n: number) {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}

type TransferPayload = {
  destWarehouseId: number;
  transferStatus: 'draft' | 'dispatched' | 'in_transit' | 'received' | 'cancelled';
  qty: number;
  productCode: string;
  productName?: string;
  unit?: string;
  stockLotId?: number;
  sourceWarehouseId?: number;
};

export type StockDeliveryInput = {
  companyKey: string;
  companyId: number;
  date: string;
  warehouseId: number;
  stockLotId: number;
  productCode: string;
  productName?: string;
  qty: number;
  userId: number;
  userName?: string;
  saleOrderId?: number;
  customerId?: number;
  notes?: string;
  ipAddress?: string;
  userAgent?: string;
};

export type StockTransferInput = {
  companyKey: string;
  companyId: number;
  date: string;
  sourceWarehouseId: number;
  destWarehouseId: number;
  productCode: string;
  productName?: string;
  unit?: string;
  qty: number;
  stockLotId?: number;
  status?: 'dispatched' | 'in_transit';
  userId: number;
  userName?: string;
  notes?: string;
  vehicle?: string;
  ipAddress?: string;
  userAgent?: string;
};

export type ReceiveTransferInput = {
  transferTransactionId: number;
  companyKey: string;
  companyId: number;
  date: string;
  userId: number;
  userName?: string;
  notes?: string;
  ipAddress?: string;
  userAgent?: string;
};

export type StockAdjustmentInput = {
  companyKey: string;
  companyId: number;
  date: string;
  warehouseId: number;
  stockLotId: number;
  productCode: string;
  productName?: string;
  adjustmentDelta: number;
  reason: string;
  userId: number;
  userName?: string;
  ipAddress?: string;
  userAgent?: string;
};

export type ReverseMovementInput = {
  originalMovementId: number;
  companyKey: string;
  companyId: number;
  userId: number;
  userName?: string;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
};

export type InventoryQuery = {
  warehouseId?: number;
  productCode?: string;
  companyKey?: string;
};

async function assertWarehouse(tx: typeof db, warehouseId: number) {
  const rows = await tx.select().from(warehouses).where(eq(warehouses.id, warehouseId));
  const wh = rows[0];
  if (!wh) throw new ApiError(404, 'انبار یافت نشد');
  return wh;
}

/** Sale delivery: reservation check → physical out → movement → txn → audit. */
export async function postDeliveryAtomic(input: StockDeliveryInput) {
  if (input.qty <= 0) throw new ApiError(400, 'مقدار تحویل باید بزرگ‌تر از صفر باشد');

  return db.transaction(async (tx) => {
    await assertWarehouse(tx, input.warehouseId);

    const txnNumber = await nextDocNumber(tx, input.companyKey, 'TXN');
    const idempotencyKey = input.saleOrderId
      ? `delivery:sale:${input.saleOrderId}:${input.stockLotId}:${input.qty}`
      : `delivery:lot:${input.stockLotId}:${input.date}:${input.qty}`;

    const dupRows = await tx
      .select()
      .from(businessTransactions)
      .where(eq(businessTransactions.idempotencyKey, idempotencyKey));
    if (dupRows[0] && dupRows[0].status !== 'reversed' && dupRows[0].status !== 'voided') {
      throw new ApiError(409, 'تحویل تکراری — Idempotency');
    }

    const [txn] = await tx
      .insert(businessTransactions)
      .values({
        transactionNumber: txnNumber,
        companyId: input.companyId,
        companyKey: input.companyKey,
        transactionType: 'CUSTOMER_DELIVERY',
        transactionDate: input.date,
        status: 'posted',
        description: input.notes || `تحویل ${input.qty} ${input.productCode}`,
        currency: 'USD',
        amount: '0',
        customerId: input.customerId,
        warehouseId: input.warehouseId,
        saleOrderId: input.saleOrderId,
        sourceModule: 'stock',
        sourceEntityType: 'stock_lot',
        sourceEntityId: input.stockLotId,
        idempotencyKey,
        createdBy: input.userId,
        postedAt: new Date(),
        payload: { qty: input.qty, stockLotId: input.stockLotId },
      })
      .returning();

    const movement = await postDeliveryMovement(tx, {
      transactionId: txn.id,
      companyKey: input.companyKey,
      warehouseId: input.warehouseId,
      stockLotId: input.stockLotId,
      productCode: input.productCode,
      productName: input.productName,
      qty: input.qty,
      userId: input.userId,
    });

    const balance = await getInventoryBalance(tx, input.warehouseId, input.productCode);

    await insertAuditEvent(tx, {
      userId: input.userId,
      userName: input.userName,
      action: 'delivery',
      entityType: 'stock_movement',
      entityId: movement.id,
      entityName: input.productCode,
      transactionId: txn.id,
      newValue: { qty: input.qty, balance },
      companyKey: input.companyKey,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });

    return { transaction: txn, movement, balance };
  });
}

/** Warehouse transfer dispatch: TRANSFER_OUT + source lot decrease. */
export async function postTransferAtomic(input: StockTransferInput) {
  if (input.qty <= 0) throw new ApiError(400, 'مقدار انتقال باید بزرگ‌تر از صفر باشد');
  if (input.sourceWarehouseId === input.destWarehouseId) {
    throw new ApiError(400, 'ذخیره مبدأ و مقصد نمی‌تواند یکسان باشد');
  }

  const transferStatus = input.status || 'dispatched';

  return db.transaction(async (tx) => {
    await assertWarehouse(tx, input.sourceWarehouseId);
    await assertWarehouse(tx, input.destWarehouseId);

    if (input.stockLotId) {
      const lotRows = await tx
        .select()
        .from(stockLots)
        .where(eq(stockLots.id, input.stockLotId))
        .for('update');
      const lot = lotRows[0];
      if (!lot) throw new ApiError(404, 'Stock lot یافت نشد');
      const available = round3(Number(lot.qty) - Number(lot.reserved));
      if (input.qty > available + 0.0005) {
        throw new ApiError(400, `موجودی کافی نیست: available=${available}`);
      }
    }

    const txnNumber = await nextDocNumber(tx, input.companyKey, 'TXN');
    const idempotencyKey = `transfer:${input.sourceWarehouseId}:${input.destWarehouseId}:${input.date}:${input.productCode}:${input.qty}`;

    const payload: TransferPayload = {
      destWarehouseId: input.destWarehouseId,
      transferStatus,
      qty: input.qty,
      productCode: input.productCode,
      productName: input.productName,
      unit: input.unit || 'تن',
      stockLotId: input.stockLotId,
      sourceWarehouseId: input.sourceWarehouseId,
    };

    const [txn] = await tx
      .insert(businessTransactions)
      .values({
        transactionNumber: txnNumber,
        companyId: input.companyId,
        companyKey: input.companyKey,
        transactionType: 'WAREHOUSE_TRANSFER',
        transactionDate: input.date,
        status: 'posted',
        description: input.notes || `انتقال ${input.qty} ${input.productCode}`,
        currency: 'USD',
        amount: '0',
        warehouseId: input.sourceWarehouseId,
        sourceModule: 'stock',
        sourceEntityType: 'warehouse_transfer',
        idempotencyKey,
        createdBy: input.userId,
        postedAt: new Date(),
        payload,
      })
      .returning();

    if (input.stockLotId) {
      const lotRows = await tx
        .select()
        .from(stockLots)
        .where(eq(stockLots.id, input.stockLotId))
        .for('update');
      const lot = lotRows[0]!;
      const nextQty = round3(Number(lot.qty) - input.qty);
      await tx
        .update(stockLots)
        .set({
          qty: String(Math.max(0, nextQty)),
          status: nextQty <= 0 ? 'depleted' : lot.status,
          updatedAt: new Date(),
        })
        .where(eq(stockLots.id, input.stockLotId));
    }

    const movement = await insertStockMovement(tx, {
      transactionId: txn.id,
      companyKey: input.companyKey,
      movementType: 'TRANSFER_OUT',
      warehouseId: input.sourceWarehouseId,
      stockLotId: input.stockLotId,
      productCode: input.productCode,
      productName: input.productName,
      quantityOut: input.qty,
      unit: input.unit,
      userId: input.userId,
      notes: input.notes || `transfer→${input.destWarehouseId}`,
      sourceType: 'warehouse_transfer',
      sourceId: txn.id,
    });

    const balance = await getInventoryBalance(tx, input.sourceWarehouseId, input.productCode);

    await insertAuditEvent(tx, {
      userId: input.userId,
      userName: input.userName,
      action: 'transfer_dispatch',
      entityType: 'warehouse_transfer',
      entityId: txn.id,
      entityName: txn.transactionNumber,
      transactionId: txn.id,
      newValue: { status: transferStatus, movementId: movement.id },
      companyKey: input.companyKey,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });

    return { transaction: txn, movement, balance };
  });
}

/** Receive transfer at destination: TRANSFER_IN + new lot. */
export async function receiveTransferAtomic(input: ReceiveTransferInput) {
  return db.transaction(async (tx) => {
    const txnRows = await tx
      .select()
      .from(businessTransactions)
      .where(eq(businessTransactions.id, input.transferTransactionId))
      .for('update');
    const txn = txnRows[0];
    if (!txn) throw new ApiError(404, 'تراکنش انتقال یافت نشد');
    if (txn.transactionType !== 'WAREHOUSE_TRANSFER') {
      throw new ApiError(400, 'تراکنش انتخاب‌شده انتقال ذخیره نیست');
    }
    if (txn.status === 'reversed' || txn.status === 'voided') {
      throw new ApiError(409, 'تراکنش انتقال باطل شده است');
    }

    const payload = (txn.payload || {}) as TransferPayload;
    if (payload.transferStatus === 'received') {
      throw new ApiError(409, 'این انتقال قبلاً دریافت شده است');
    }
    if (!payload.destWarehouseId || !payload.qty || !payload.productCode) {
      throw new ApiError(400, 'داده انتقال ناقص است');
    }

    const sourceWarehouseId = txn.warehouseId!;
    await assertWarehouse(tx, payload.destWarehouseId);

    let sourceLot = payload.stockLotId
      ? (await tx.select().from(stockLots).where(eq(stockLots.id, payload.stockLotId)))[0]
      : undefined;

    const movement = await insertStockMovement(tx, {
      transactionId: txn.id,
      companyKey: input.companyKey,
      movementType: 'TRANSFER_IN',
      warehouseId: payload.destWarehouseId,
      productCode: payload.productCode,
      productName: payload.productName,
      quantityIn: payload.qty,
      unit: payload.unit || 'تن',
      userId: input.userId,
      notes: input.notes || `transfer←${sourceWarehouseId}`,
      sourceType: 'warehouse_transfer',
      sourceId: txn.id,
    });

    const [destLot] = await tx
      .insert(stockLots)
      .values({
        companyKey: input.companyKey,
        warehouseId: payload.destWarehouseId,
        productCode: payload.productCode,
        productName: payload.productName || payload.productCode,
        unit: payload.unit || 'تن',
        qty: String(payload.qty),
        qtyOriginal: String(payload.qty),
        soldQty: '0',
        reserved: '0',
        unitPrice: sourceLot?.unitPrice || '0',
        landedCostPerUnit: sourceLot?.landedCostPerUnit,
        contractId: sourceLot?.contractId,
        partyId: sourceLot?.partyId,
        wagonId: sourceLot?.wagonId,
        shipmentId: sourceLot?.shipmentId,
        supplierId: sourceLot?.supplierId,
        sourceTransactionId: txn.id,
        status: 'active',
        receivedDate: input.date,
        notes: input.notes || `Transfer ${txn.transactionNumber}`,
      })
      .returning();

    const [updatedTxn] = await tx
      .update(businessTransactions)
      .set({
        payload: { ...payload, transferStatus: 'received' as const },
        updatedAt: new Date(),
      })
      .where(eq(businessTransactions.id, txn.id))
      .returning();

    const sourceBalance = await getInventoryBalance(
      tx,
      sourceWarehouseId,
      payload.productCode
    );
    const destBalance = await getInventoryBalance(
      tx,
      payload.destWarehouseId,
      payload.productCode
    );

    await insertAuditEvent(tx, {
      userId: input.userId,
      userName: input.userName,
      action: 'transfer_receive',
      entityType: 'warehouse_transfer',
      entityId: txn.id,
      entityName: txn.transactionNumber,
      transactionId: txn.id,
      oldValue: payload.transferStatus,
      newValue: 'received',
      companyKey: input.companyKey,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });

    return {
      transaction: updatedTxn,
      movement,
      destLot,
      sourceBalance,
      destBalance,
    };
  });
}

/** Stock adjustment: lot qty change + movement + txn + audit. */
export async function postAdjustmentAtomic(input: StockAdjustmentInput) {
  if (!input.adjustmentDelta) {
    throw new ApiError(400, 'مقدار تعدیل نمی‌تواند صفر باشد');
  }
  if (!input.reason?.trim()) {
    throw new ApiError(400, 'دلیل تعدیل الزامی است');
  }

  return db.transaction(async (tx) => {
    await assertWarehouse(tx, input.warehouseId);

    const lotRows = await tx
      .select()
      .from(stockLots)
      .where(eq(stockLots.id, input.stockLotId))
      .for('update');
    const lot = lotRows[0];
    if (!lot) throw new ApiError(404, 'Stock lot یافت نشد');

    const txnNumber = await nextDocNumber(tx, input.companyKey, 'TXN');
    const idempotencyKey = `adjust:${input.stockLotId}:${input.date}:${input.adjustmentDelta}`;

    const [txn] = await tx
      .insert(businessTransactions)
      .values({
        transactionNumber: txnNumber,
        companyId: input.companyId,
        companyKey: input.companyKey,
        transactionType: 'STOCK_ADJUSTMENT',
        transactionDate: input.date,
        status: 'posted',
        description: input.reason,
        currency: 'USD',
        amount: '0',
        warehouseId: input.warehouseId,
        sourceModule: 'stock',
        sourceEntityType: 'stock_lot',
        sourceEntityId: input.stockLotId,
        idempotencyKey,
        createdBy: input.userId,
        postedAt: new Date(),
        payload: { adjustmentDelta: input.adjustmentDelta },
      })
      .returning();

    const delta = input.adjustmentDelta;
    const movement = await insertStockMovement(tx, {
      transactionId: txn.id,
      companyKey: input.companyKey,
      movementType: delta > 0 ? 'MANUAL_ADJUSTMENT' : 'STOCKTAKE_ADJUSTMENT',
      warehouseId: input.warehouseId,
      stockLotId: input.stockLotId,
      productCode: input.productCode,
      productName: input.productName || lot.productName,
      quantityIn: delta > 0 ? delta : undefined,
      quantityOut: delta < 0 ? Math.abs(delta) : undefined,
      userId: input.userId,
      notes: input.reason,
      skipNegativeCheck: delta > 0,
    });

    const nextQty = round3(Number(lot.qty) + delta);
    if (nextQty < -0.0005) {
      throw new ApiError(400, 'تعدیل منفی بیش از موجودی lot');
    }

    await tx
      .update(stockLots)
      .set({
        qty: String(Math.max(0, nextQty)),
        status: nextQty <= 0 ? 'depleted' : lot.status,
        updatedAt: new Date(),
      })
      .where(eq(stockLots.id, input.stockLotId));

    const balance = await getInventoryBalance(tx, input.warehouseId, input.productCode);

    await insertAuditEvent(tx, {
      userId: input.userId,
      userName: input.userName,
      action: 'stock_adjust',
      entityType: 'stock_lot',
      entityId: input.stockLotId,
      entityName: input.productCode,
      transactionId: txn.id,
      newValue: { delta, balance },
      reason: input.reason,
      companyKey: input.companyKey,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });

    return { transaction: txn, movement, balance };
  });
}

/** Reverse a stock movement with opposite movement + audit. */
export async function reverseMovementAtomic(input: ReverseMovementInput) {
  return db.transaction(async (tx) => {
    const txnNumber = await nextDocNumber(tx, input.companyKey, 'TXN');
    const idempotencyKey = `reverse:movement:${input.originalMovementId}`;

    const dupRows = await tx
      .select()
      .from(businessTransactions)
      .where(eq(businessTransactions.idempotencyKey, idempotencyKey));
    if (dupRows[0]) {
      throw new ApiError(409, 'این حرکت قبلاً برگشت داده شده است');
    }

    const [txn] = await tx
      .insert(businessTransactions)
      .values({
        transactionNumber: txnNumber,
        companyId: input.companyId,
        companyKey: input.companyKey,
        transactionType: 'STOCK_ADJUSTMENT',
        transactionDate: new Date().toISOString().slice(0, 10),
        status: 'posted',
        description: input.reason || `برگشت حرکت #${input.originalMovementId}`,
        currency: 'USD',
        amount: '0',
        sourceModule: 'stock',
        sourceEntityType: 'stock_movement',
        sourceEntityId: input.originalMovementId,
        idempotencyKey,
        createdBy: input.userId,
        postedAt: new Date(),
        payload: { reversedMovementId: input.originalMovementId },
      })
      .returning();

    const movement = await reverseStockMovement(tx, input.originalMovementId, {
      transactionId: txn.id,
      companyKey: input.companyKey,
      userId: input.userId,
      reason: input.reason,
    });

    await insertAuditEvent(tx, {
      userId: input.userId,
      userName: input.userName,
      action: 'reverse',
      entityType: 'stock_movement',
      entityId: input.originalMovementId,
      entityName: movement.productCode || undefined,
      transactionId: txn.id,
      reason: input.reason,
      companyKey: input.companyKey,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });

    return { transaction: txn, movement };
  });
}

/** Centralized inventory query — single or all warehouse/product pairs. */
export async function queryInventory(input: InventoryQuery) {
  return db.transaction(async (tx) => {
    if (input.warehouseId && input.productCode) {
      const balance = await getInventoryBalance(tx, input.warehouseId, input.productCode);
      return [balance];
    }

    const lotQuery = tx
      .select({
        warehouseId: stockLots.warehouseId,
        productCode: stockLots.productCode,
      })
      .from(stockLots)
      .where(
        input.warehouseId
          ? and(eq(stockLots.warehouseId, input.warehouseId), eq(stockLots.status, 'active'))
          : input.companyKey
            ? and(eq(stockLots.companyKey, input.companyKey), eq(stockLots.status, 'active'))
            : eq(stockLots.status, 'active')
      );

    const pairs = await lotQuery;
    const seen = new Set<string>();
    const balances = [];
    for (const p of pairs) {
      const key = `${p.warehouseId}:${p.productCode}`;
      if (seen.has(key)) continue;
      seen.add(key);
      balances.push(await getInventoryBalance(tx, p.warehouseId, p.productCode));
    }
    return balances;
  });
}
