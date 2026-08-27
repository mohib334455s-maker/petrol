/**
 * Phase A master data acceptance checks (API-level).
 * Run: npm run test:phase-a
 * Requires: DATABASE_URL + db:push + dev server or direct DB
 */
import { db } from '../src/db';
import { customers, suppliers, products, warehouses } from '../src/db/schema';
import { eq } from 'drizzle-orm';

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('FAIL: DATABASE_URL required');
    process.exit(1);
  }

  let passed = 0;
  let failed = 0;

  const check = (name: string, ok: boolean, detail?: string) => {
    if (ok) {
      passed++;
      console.log(`✅ ${name}${detail ? ` — ${detail}` : ''}`);
    } else {
      failed++;
      console.error(`❌ ${name}${detail ? ` — ${detail}` : ''}`);
    }
  };

  const customerRows = await db.select().from(customers).limit(5);
  check('Customers table readable', true, `${customerRows.length} rows sampled`);

  const supplierRows = await db.select().from(suppliers).limit(5);
  check('Suppliers table readable', true, `${supplierRows.length} rows sampled`);

  const productRows = await db.select().from(products).limit(5);
  check('Products table readable', productRows.length >= 0, `${productRows.length} rows`);

  const whRows = await db.select().from(warehouses).limit(5);
  check('Warehouses table readable', true, `${whRows.length} rows sampled`);

  const testCode = `PHASE-A-${Date.now()}`;
  const [created] = await db
    .insert(customers)
    .values({
      companyId: 1,
      code: testCode,
      name: 'Phase A Test Customer',
      phone: '000',
      isActive: true,
      status: 'active',
    })
    .returning();

  const [refetched] = await db
    .select()
    .from(customers)
    .where(eq(customers.id, created.id))
    .limit(1);
  check('Customer persist + refetch', refetched?.code === testCode);

  await db
    .update(customers)
    .set({ isActive: false, status: 'archived' })
    .where(eq(customers.id, created.id));

  const [archived] = await db
    .select()
    .from(customers)
    .where(eq(customers.id, created.id))
    .limit(1);
  check('Customer soft delete', archived?.isActive === false);

  console.log(`\nPhase A: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
