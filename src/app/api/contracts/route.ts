import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { contracts } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';

const createSchema = z.object({
  contractNumber: z.string().min(1),
  companyId: z.number().int().positive(),
  companyKey: z.enum(['arya', 'turkmen']),
  supplierId: z.number().int().positive(),
  productId: z.number().int().positive(),
  contractDate: z.string().min(8),
  location: z.string().optional(),
  totalQuantity: z.number().positive(),
  pricePerUnit: z.number().nonnegative(),
  currency: z.string().min(2).max(10),
  numberOfWagons: z.number().int().optional(),
  notes: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    requireApiUser(request);
    requireDb();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get('pageSize') || 25)));
    const offset = (page - 1) * pageSize;

    const rows = await db.select().from(contracts).limit(pageSize).offset(offset);
    return NextResponse.json({ data: rows, page, pageSize });
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'contract.create');
    requireDb();

    const body = createSchema.parse(await request.json());
    const totalAmount = body.totalQuantity * body.pricePerUnit;

    const existing = await db
      .select()
      .from(contracts)
      .where(eq(contracts.contractNumber, body.contractNumber))
      .limit(1);
    if (existing[0]) throw new LocalizedApiError(409, { code: 'DUPLICATE_CONTRACT_NUMBER', messageFa: 'شماره قرارداد تکراری است', messageEn: 'Contract number already exists' });

    const [row] = await db
      .insert(contracts)
      .values({
        contractNumber: body.contractNumber,
        companyId: body.companyId,
        supplierId: body.supplierId,
        productId: body.productId,
        contractDate: body.contractDate,
        location: body.location,
        totalQuantity: String(body.totalQuantity),
        pricePerUnit: String(body.pricePerUnit),
        totalAmount: String(totalAmount),
        currency: body.currency,
        numberOfWagons: body.numberOfWagons,
        status: 'active',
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
