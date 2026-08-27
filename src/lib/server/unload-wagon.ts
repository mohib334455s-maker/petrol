import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  businessTransactions,
  stockLots,
  wagons,
  warehouses,
} from '@/db/schema';
import { buildVoucherLines } from '@/lib/accounting/posting';
import { assertWarehouseCapacity } from '@/lib/server/business-guards';
import {
  insertAccountingVoucher,
  insertAuditEvent,
  insertStockMovement,
  nextDocNumber,
} from '@/lib/server/transaction-engine';
import { canStartUnload, isWagonAlreadyUnloaded } from '@/lib/wagon-lifecycle';
import { ApiError } from '@/lib/server/api-helpers';

export type UnloadWagonInput = {
  wagonId: number;
  unloadedWeight: number;
  warehouseId: number;
  date: string;
  companyKey: string;
  companyId: number;
  userId: number;
  userName?: string;
  notes?: string;
  unitPrice?: number;
  adminOverrideCapacity?: boolean;
  overrideReason?: string;
  ipAddress?: string;
  userAgent?: string;
};

/**
 * Atomic wagon unload: status + stock lot + movement + txn + accounting + audit.
 * Hard-blocks double unload and capacity overflow (unless admin override + reason).
 */
export async function unloadWagonAtomic(input: UnloadWagonInput) {
  if (!process.env.DATABASE_URL) {
    throw new ApiError(503, 'DATABASE_URL الزامی است');
  }
  if (input.unloadedWeight <= 0) {
    throw new ApiError(400, 'وزن تخلیه باید بزرگ‌تر از صفر باشد');
  }

  return db.transaction(async (tx) => {
    const wagonRows = await tx
      .select()
      .from(wagons)
      .where(eq(wagons.id, input.wagonId))
      .for('update');
    const wagon = wagonRows[0];
    if (!wagon) throw new ApiError(404, 'واگن یافت نشد');

    if (isWagonAlreadyUnloaded(wagon.status) || wagon.unloadTransactionId) {
      throw new ApiError(
        409,
        'واگن قبلاً تخلیه شده است؛ تخلیه مجدد ممنوع است مگر پس از Reverse تراکنش.'
      );
    }

    const unloadCheck = canStartUnload(wagon.status);
    if (!unloadCheck.ok) throw new ApiError(400, unloadCheck.error);

    const whRows = await tx.select().from(warehouses).where(eq(warehouses.id, input.warehouseId));
    const wh = whRows[0];
    if (!wh) throw new ApiError(404, 'انبار یافت نشد');

    const stockAgg = await tx
      .select({
        qty: sql<string>`coalesce(sum(${stockLots.qty}), 0)`,
      })
      .from(stockLots)
      .where(
        and(eq(stockLots.warehouseId, input.warehouseId), eq(stockLots.status, 'active'))
      );
    const currentQty = Number(stockAgg[0]?.qty || 0);

    try {
      assertWarehouseCapacity({
        capacity: wh.capacity != null ? Number(wh.capacity) : null,
        currentPhysicalQty: currentQty,
        incomingQty: input.unloadedWeight,
        adminOverride: !!input.adminOverrideCapacity,
      });
    } catch (e) {
      throw new ApiError(400, e instanceof Error ? e.message : 'ظرفیت پر است');
    }

    if (input.adminOverrideCapacity && !input.overrideReason?.trim()) {
      throw new ApiError(400, 'برای Override ظرفیت، دلیل الزامی است');
    }

    const origin = Number(wagon.originWeight || 0);
    const shortage = Math.max(0, round3(origin - input.unloadedWeight));
    const unitPrice = input.unitPrice ?? 0;
    const amount = round2(input.unloadedWeight * unitPrice);

    const txnNumber = await nextDocNumber(tx, input.companyKey, 'TXN');
    const idempotencyKey = `unload:wagon:${wagon.id}`;

    const dupRows = await tx
      .select()
      .from(businessTransactions)
      .where(eq(businessTransactions.idempotencyKey, idempotencyKey));
    const dup = dupRows[0];
    if (dup && dup.status !== 'reversed' && dup.status !== 'voided') {
      throw new ApiError(409, 'تخلیه این واگن قبلاً ثبت شده است (Idempotency).');
    }

    const [txn] = await tx
      .insert(businessTransactions)
      .values({
        transactionNumber: txnNumber,
        companyId: input.companyId,
        companyKey: input.companyKey,
        transactionType: 'WAGON_UNLOAD',
        transactionDate: input.date,
        status: 'posted',
        description: `تخلیه واگن ${wagon.wagonNumber}`,
        currency: 'USD',
        amount: String(amount),
        supplierId: wagon.supplierId,
        contractId: wagon.contractId,
        partyId: wagon.partyId,
        warehouseId: input.warehouseId,
        sourceModule: 'wagons',
        sourceEntityType: 'wagon',
        sourceEntityId: wagon.id,
        idempotencyKey,
        createdBy: input.userId,
        postedAt: new Date(),
        payload: {
          unloadedWeight: input.unloadedWeight,
          shortage,
          originWeight: origin,
          adminOverrideCapacity: !!input.adminOverrideCapacity,
          overrideReason: input.overrideReason,
        },
      })
      .returning();

    const [lot] = await tx
      .insert(stockLots)
      .values({
        companyKey: input.companyKey,
        warehouseId: input.warehouseId,
        productCode: wagon.productCode || 'UNKNOWN',
        productName: wagon.productName || wagon.productCode || 'UNKNOWN',
        unit: wagon.unit || 'تن',
        qty: String(input.unloadedWeight),
        qtyOriginal: String(input.unloadedWeight),
        soldQty: '0',
        reserved: '0',
        unitPrice: String(unitPrice),
        contractId: wagon.contractId,
        partyId: wagon.partyId,
        wagonId: wagon.id,
        shipmentId: wagon.shipmentId,
        supplierId: wagon.supplierId,
        sourceTransactionId: txn.id,
        status: 'active',
        receivedDate: input.date,
        notes: input.notes,
      })
      .returning();

    await insertStockMovement(tx, {
      transactionId: txn.id,
      companyKey: input.companyKey,
      movementType: 'WAGON_UNLOAD',
      warehouseId: input.warehouseId,
      stockLotId: lot.id,
      productCode: wagon.productCode || 'UNKNOWN',
      productName: wagon.productName ?? undefined,
      quantityIn: input.unloadedWeight,
      unit: wagon.unit || 'تن',
      sourceType: 'wagon',
      sourceId: wagon.id,
      userId: input.userId,
      notes: `Unload wagon ${wagon.wagonNumber}`,
      skipNegativeCheck: true,
    });

    const timeline = Array.isArray(wagon.timeline) ? [...wagon.timeline] : [];
    timeline.push({
      at: new Date().toISOString(),
      status: 'unloaded',
      note: input.notes || `Unload ${input.unloadedWeight}`,
    });

    await tx
      .update(wagons)
      .set({
        status: 'unloaded',
        unloadedWeight: String(input.unloadedWeight),
        wasteWeight: String(shortage),
        warehouseId: input.warehouseId,
        unloadedAt: input.date,
        unloadTransactionId: txn.id,
        timeline,
        updatedAt: new Date(),
      })
      .where(eq(wagons.id, wagon.id));

    const voucherDraft = buildVoucherLines({
      type: 'WAGON_UNLOAD',
      amount: amount > 0 ? amount : input.unloadedWeight,
      shortageAmount:
        shortage > 0 && amount > 0 && origin > 0 ? round2((shortage / origin) * amount) : 0,
      description: `تخلیه ${wagon.wagonNumber}`,
    });

    const { voucherId, voucherNumber } = await insertAccountingVoucher(tx, {
      companyKey: input.companyKey,
      companyId: input.companyId,
      voucherDate: input.date,
      transactionId: txn.id,
      transactionNumber: txn.transactionNumber,
      description: txn.description,
      currency: 'USD',
      createdBy: input.userId,
      lines: voucherDraft.lines,
    });

    await insertAuditEvent(tx, {
      userId: input.userId,
      userName: input.userName,
      action: 'wagon.unload',
      entityType: 'wagon',
      entityId: wagon.id,
      entityName: wagon.wagonNumber,
      oldValue: { status: wagon.status },
      newValue: {
        status: 'unloaded',
        unloadedWeight: input.unloadedWeight,
        stockLotId: lot.id,
        shortage,
        capacityOverride: !!input.adminOverrideCapacity,
      },
      transactionId: txn.id,
      reason: input.overrideReason || input.notes,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      companyKey: input.companyKey,
    });

    return {
      transactionId: txn.id,
      transactionNumber: txn.transactionNumber,
      voucherId,
      voucherNumber,
      stockLotId: lot.id,
      shortage,
      wagonId: wagon.id,
    };
  });
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
function round3(n: number) {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}
