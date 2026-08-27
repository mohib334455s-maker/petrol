/**
 * Postgres runtime smoke: requires DATABASE_URL and a reachable server.
 * Skips gracefully when DB not configured or not running (exit 0 with SKIP).
 */
async function main() {
  if (!process.env.DATABASE_URL) {
    console.log('SKIP test:postgres-runtime — DATABASE_URL not set');
    return;
  }
  try {
    const { db, pool } = await import('../src/db');
    const { chartOfAccounts, businessTransactions } = await import('../src/db/schema');
    const { STANDARD_CHART_OF_ACCOUNTS } = await import(
      '../src/lib/accounting/chart-of-accounts'
    );
    const { eq } = await import('drizzle-orm');

    for (const a of STANDARD_CHART_OF_ACCOUNTS.slice(0, 3)) {
      const existing = await db
        .select()
        .from(chartOfAccounts)
        .where(eq(chartOfAccounts.code, a.code))
        .limit(1);
      if (!existing[0]) {
        await db.insert(chartOfAccounts).values({
          code: a.code,
          name: a.name,
          nameEn: a.nameEn,
          type: a.type,
          parentCode: a.parentCode,
        });
      }
    }

    const accounts = await db.select().from(chartOfAccounts).limit(5);
    if (!accounts.length) throw new Error('chart_of_accounts empty after seed');

    const txns = await db.select().from(businessTransactions).limit(1);
    console.log('OK postgres connected; CoA rows sample', accounts.length, 'txns peek', txns.length);
    await pool.end();
    console.log('\nPostgres runtime smoke passed');
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const cause =
      e && typeof e === 'object' && 'cause' in e
        ? String((e as { cause?: unknown }).cause)
        : '';
    if (
      msg.includes('ECONNREFUSED') ||
      cause.includes('ECONNREFUSED') ||
      msg.includes('connect') ||
      msg.includes('does not exist')
    ) {
      console.log('SKIP test:postgres-runtime — Postgres not reachable / schema not pushed yet');
      console.log('Hint: npm run db:up && npm run db:push');
      return;
    }
    throw e;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
