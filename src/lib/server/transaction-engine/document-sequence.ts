import { and, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '@/db/schema';
import { documentSequences } from '@/db/schema';

type Tx = NodePgDatabase<typeof schema>;

export async function nextDocNumber(tx: Tx, companyKey: string, prefix: string) {
  const year = new Date().getFullYear();
  const rows = await tx
    .select()
    .from(documentSequences)
    .where(
      and(
        eq(documentSequences.companyKey, companyKey),
        eq(documentSequences.prefix, prefix),
        eq(documentSequences.year, year)
      )
    )
    .for('update');

  if (!rows[0]) {
    await tx.insert(documentSequences).values({
      companyKey,
      prefix,
      year,
      lastValue: 1,
    });
    return `${prefix}-${year}-0001`;
  }
  const next = rows[0].lastValue + 1;
  await tx
    .update(documentSequences)
    .set({ lastValue: next })
    .where(eq(documentSequences.id, rows[0].id));
  return `${prefix}-${year}-${String(next).padStart(4, '0')}`;
}
