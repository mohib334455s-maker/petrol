import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { postTransferAtomic } from '@/lib/server/stock-service';

const bodySchema = z.object({
  companyKey: z.enum(['arya', 'turkmen']),
  companyId: z.number().int().positive(),
  date: z.string().min(8),
  sourceWarehouseId: z.number().int().positive(),
  destWarehouseId: z.number().int().positive(),
  productCode: z.string().min(1),
  productName: z.string().optional(),
  unit: z.string().optional(),
  qty: z.number().positive(),
  stockLotId: z.number().int().positive().optional(),
  status: z.enum(['dispatched', 'in_transit']).optional(),
  notes: z.string().optional(),
  vehicle: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'stock.adjust');
    requireDb();

    const body = bodySchema.parse(await request.json());
    const result = await postTransferAtomic({
      ...body,
      userId: user.userId,
      userName: user.email,
      ipAddress: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
    });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    return jsonError(err);
  }
}
