import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { postDeliveryAtomic } from '@/lib/server/stock-service';

const bodySchema = z.object({
  companyKey: z.enum(['arya', 'turkmen']),
  companyId: z.number().int().positive(),
  date: z.string().min(8),
  warehouseId: z.number().int().positive(),
  stockLotId: z.number().int().positive(),
  productCode: z.string().min(1),
  productName: z.string().optional(),
  qty: z.number().positive(),
  saleOrderId: z.number().int().positive().optional(),
  customerId: z.number().int().positive().optional(),
  notes: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'delivery.create');
    requireDb();

    const body = bodySchema.parse(await request.json());
    const result = await postDeliveryAtomic({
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
