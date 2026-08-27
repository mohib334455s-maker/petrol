import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { unloadWagonAtomic } from '@/lib/server/unload-wagon';

const bodySchema = z.object({
  unloadedWeight: z.number().positive(),
  warehouseId: z.number().int().positive(),
  date: z.string().min(8),
  companyKey: z.enum(['arya', 'turkmen']),
  companyId: z.number().int().positive(),
  notes: z.string().optional(),
  unitPrice: z.number().nonnegative().optional(),
  adminOverrideCapacity: z.boolean().optional(),
  overrideReason: z.string().optional(),
});

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'wagon.unload');
    requireDb();
    const { id } = await ctx.params;
    const wagonId = Number(id);
    if (!wagonId) {
      return NextResponse.json({ code: 'INVALID_WAGON_ID', messageFa: 'شناسه واگن نامعتبر', messageEn: 'Invalid wagon ID', error: 'شناسه واگن نامعتبر' }, { status: 400 });
    }

    const body = bodySchema.parse(await request.json());
    if (body.adminOverrideCapacity) {
      requireActionPermission(user.role, 'wagon.unload.override_capacity');
    }

    const result = await unloadWagonAtomic({
      wagonId,
      unloadedWeight: body.unloadedWeight,
      warehouseId: body.warehouseId,
      date: body.date,
      companyKey: body.companyKey,
      companyId: body.companyId,
      userId: user.userId,
      userName: user.email,
      notes: body.notes,
      unitPrice: body.unitPrice,
      adminOverrideCapacity: body.adminOverrideCapacity,
      overrideReason: body.overrideReason,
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
