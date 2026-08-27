import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { wagons } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { canTransitionWagon } from '@/lib/wagon-lifecycle';

const createSchema = z.object({
  wagonNumber: z.string().min(1),
  companyKey: z.enum(['arya', 'turkmen']),
  companyId: z.number().int().optional(),
  contractId: z.number().int().positive(),
  partyId: z.number().int().optional(),
  shipmentId: z.number().int().optional(),
  supplierId: z.number().int().optional(),
  productCode: z.string().optional(),
  productName: z.string().optional(),
  unit: z.string().optional(),
  originWeight: z.number().nonnegative().optional(),
  originCountry: z.string().optional(),
  border: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    requireApiUser(request);
    requireDb();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get('pageSize') || 25)));
    const offset = (page - 1) * pageSize;

    const rows = status
      ? await db
          .select()
          .from(wagons)
          .where(eq(wagons.status, status))
          .limit(pageSize)
          .offset(offset)
      : await db.select().from(wagons).limit(pageSize).offset(offset);

    return NextResponse.json({ data: rows, page, pageSize });
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'wagon.create');
    requireDb();
    const body = createSchema.parse(await request.json());

    const dup = await db
      .select()
      .from(wagons)
      .where(and(eq(wagons.companyKey, body.companyKey), eq(wagons.wagonNumber, body.wagonNumber)))
      .limit(1);
    if (dup[0]) throw new LocalizedApiError(409, { code: 'DUPLICATE_WAGON_NUMBER', messageFa: 'شماره واگن در این شرکت تکراری است', messageEn: 'Wagon number already exists for this company' });

    const [row] = await db
      .insert(wagons)
      .values({
        wagonNumber: body.wagonNumber,
        companyKey: body.companyKey,
        companyId: body.companyId,
        contractId: body.contractId,
        partyId: body.partyId,
        shipmentId: body.shipmentId,
        supplierId: body.supplierId,
        productCode: body.productCode,
        productName: body.productName,
        unit: body.unit || ({ fa: 'تن', en: 'ton' }).fa,
        status: 'planned',
        originWeight: String(body.originWeight ?? 0),
        originCountry: body.originCountry,
        border: body.border,
        notes: body.notes,
        timeline: [{ at: new Date().toISOString(), status: 'planned' }],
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
