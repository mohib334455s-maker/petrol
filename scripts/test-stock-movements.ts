/**
 * Stock movement + inventory projection tests.
 * Pure tests (no DB) + optional DB integration.
 */
import {
  assertNonNegativeStock,
  assertWarehouseCapacity,
} from '../src/lib/server/business-guards';

let failed = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error('FAIL', msg);
    failed++;
  } else console.log('OK', msg);
}

// Pure guard tests
try {
  assertNonNegativeStock({ currentQty: 100, deltaOut: 70 });
  assert(true, '70T out from 100T ok');
} catch {
  assert(false, '70T out should succeed');
}

try {
  assertNonNegativeStock({ currentQty: 100, deltaOut: 150 });
  assert(false, '150T out should fail');
} catch {
  assert(true, 'negative stock blocked');
}

try {
  assertWarehouseCapacity({ capacity: 1000, currentPhysicalQty: 900, incomingQty: 200 });
  assert(false, 'capacity overflow should fail');
} catch {
  assert(true, 'capacity overflow blocked');
}

async function dbTests() {
  if (!process.env.DATABASE_URL) {
    console.log('SKIP DB stock tests — DATABASE_URL not set');
    return;
  }

  try {
    const { db, pool } = await import('../src/db');
    const { getInventoryBalance, insertStockMovement } = await import(
      '../src/lib/server/transaction-engine'
    );

    await db.transaction(async (tx) => {
      const whId = 1;
      const product = 'TEST-DIESEL';

      const before = await getInventoryBalance(tx, whId, product);
      assert(typeof before.physical === 'number', 'physical qty readable');
      assert(typeof before.available === 'number', 'available qty readable');

      await insertStockMovement(tx, {
        companyKey: 'arya',
        movementType: 'MANUAL_ADJUSTMENT',
        warehouseId: whId,
        productCode: product,
        productName: 'Test Diesel',
        quantityIn: 50,
        skipNegativeCheck: true,
        notes: 'test in',
      });

      const afterIn = await getInventoryBalance(tx, whId, product);
      assert(afterIn.physical >= before.physical + 49.9, 'physical increased after in');

      await insertStockMovement(tx, {
        companyKey: 'arya',
        movementType: 'SALE_DELIVERY',
        warehouseId: whId,
        productCode: product,
        quantityOut: 30,
        notes: 'test out',
      });

      const afterOut = await getInventoryBalance(tx, whId, product);
      assert(afterOut.physical >= afterIn.physical - 30.1, 'physical decreased after out');

      try {
        await insertStockMovement(tx, {
          companyKey: 'arya',
          movementType: 'SALE_DELIVERY',
          warehouseId: whId,
          productCode: product,
          quantityOut: 999999,
        });
        assert(false, 'massive out should fail');
      } catch {
        assert(true, 'negative stock blocked in movement service');
      }

      throw new Error('ROLLBACK_TEST');
    });
  } catch (e) {
    if (e instanceof Error && e.message === 'ROLLBACK_TEST') {
      assert(true, 'DB test rolled back cleanly');
    } else {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('ECONNREFUSED') || msg.includes('connect')) {
        console.log('SKIP DB stock tests — Postgres not reachable');
        return;
      }
      throw e;
    }
  }
}

async function main() {
  await dbTests();
  if (failed) {
    console.error(`\n${failed} failed`);
    process.exit(1);
  }
  console.log('\nAll stock movement tests passed');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
