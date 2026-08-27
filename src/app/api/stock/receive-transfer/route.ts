import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { receiveTransferAtomic } from '@/lib/server/stock-service';

const bodySchema = z.object({
  transferTransactionId: z.number().int().positive(),
  companyKey: z.enum(['arya', 'turkmen']),
  companyId: z.number().int().positive(),
  date: z.string().min(8),
  notes: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'stock.adjust');
    requireDb();

    const body = bodySchema.parse(await request.json());
    const result = await receiveTransferAtomic({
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
