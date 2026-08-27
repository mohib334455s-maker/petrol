import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { contracts, parties } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { assertContractPartyAllocation } from '@/lib/server/business-guards';
import { canAddPartyToContract } from '@/lib/ops-lifecycle';

const createSchema = z.object({
  partyNumber: z.string().min(1),
  contractId: z.number().int().positive(),
  unloadLocation: z.string().optional(),
  numberOfWagons: z.number().int().optional(),
  quantity: z.number().positive(),
  arrivalDate: z.string().optional(),
  notes: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'party.create');
    requireDb();

    const body = createSchema.parse(await request.json());

    const [contract] = await db.select().from(contracts).where(eq(contracts.id, body.contractId));
    if (!contract) throw new LocalizedApiError(404, { code: 'CONTRACT_NOT_FOUND', messageFa: 'قرارداد یافت نشد', messageEn: 'Contract not found' });
    if (!canAddPartyToContract(contract.status)) {
      throw new LocalizedApiError(400, { code: 'CONTRACT_NOT_OPEN_FOR_PARTIES', messageFa: 'قرارداد برای افزودن پارتی باز نیست', messageEn: 'Contract is not open for adding a party' });
    }

    const dup = await db
      .select()
      .from(parties)
      .where(eq(parties.partyNumber, body.partyNumber))
      .limit(1);
    if (dup[0]) throw new LocalizedApiError(409, { code: 'DUPLICATE_PARTY_NUMBER', messageFa: 'شماره پارتی تکراری است', messageEn: 'Party number already exists' });

    const allocated = await db
      .select({ qty: sql<string>`coalesce(sum(${parties.quantity}), 0)` })
      .from(parties)
      .where(and(eq(parties.contractId, body.contractId)));

    assertContractPartyAllocation({
      contractQty: Number(contract.totalQuantity),
      allocatedOtherParties: Number(allocated[0]?.qty || 0),
      newPartyQty: body.quantity,
    });

    const [row] = await db
      .insert(parties)
      .values({
        partyNumber: body.partyNumber,
        contractId: body.contractId,
        unloadLocation: body.unloadLocation,
        numberOfWagons: body.numberOfWagons,
        quantity: String(body.quantity),
        status: 'scheduled',
        arrivalDate: body.arrivalDate,
        notes: body.notes,
      })
      .returning();

    return NextResponse.json({ data: row }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    return localizedJsonError(err);
  }
}
