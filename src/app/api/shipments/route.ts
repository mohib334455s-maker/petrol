import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { shipments } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';

const createSchema = z.object({
  cmrNumber: z.string().min(1),
  companyId: z.number().int().positive(),
  companyKey: z.enum(['arya', 'turkmen']),
  contractId: z.number().int().positive(),
  partyId: z.number().int().optional(),
  supplierId: z.number().int().positive(),
  productId: z.number().int().optional(),
  productCode: z.string().optional(),
  origin: z.string().optional(),
  border: z.string().optional(),
  shipmentDate: z.string().optional(),
  expectedArrival: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    requireApiUser(request);
    requireDb();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get('pageSize') || 25)));
    const contractId = searchParams.get('contractId');
    const offset = (page - 1) * pageSize;

    const rows = contractId
      ? await db
          .select()
          .from(shipments)
          .where(eq(shipments.contractId, Number(contractId)))
          .limit(pageSize)
          .offset(offset)
      : await db.select().from(shipments).limit(pageSize).offset(offset);

    return NextResponse.json({ data: rows, page, pageSize });
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'shipment.create');
    requireDb();
    const body = createSchema.parse(await request.json());

    const dup = await db
      .select()
      .from(shipments)
      .where(and(eq(shipments.companyKey, body.companyKey), eq(shipments.cmrNumber, body.cmrNumber)))
      .limit(1);
    if (dup[0]) throw new LocalizedApiError(409, { code: 'DUPLICATE_CMR_NUMBER', messageFa: 'شماره CMR در این شرکت تکراری است', messageEn: 'CMR number already exists for this company' });

    const [row] = await db
      .insert(shipments)
      .values({
        cmrNumber: body.cmrNumber,
        companyId: body.companyId,
        companyKey: body.companyKey,
        contractId: body.contractId,
        partyId: body.partyId,
        supplierId: body.supplierId,
        productId: body.productId,
        productCode: body.productCode,
        origin: body.origin,
        border: body.border,
        shipmentDate: body.shipmentDate,
        expectedArrival: body.expectedArrival,
        status: 'planned',
        notes: body.notes,
        createdBy: user.userId,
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
