import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { wagons } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { assertWagonTransition } from '@/lib/wagon-lifecycle';

const bodySchema = z.object({
  status: z.string().min(1),
  note: z.string().optional(),
});

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'wagon.transition');
    requireDb();
    const { id } = await ctx.params;
    const wagonId = Number(id);
    if (!wagonId) throw new LocalizedApiError(400, { code: 'INVALID_WAGON_ID', messageFa: 'شناسه واگن نامعتبر', messageEn: 'Invalid wagon ID' });

    const body = bodySchema.parse(await request.json());
    const [wagon] = await db.select().from(wagons).where(eq(wagons.id, wagonId));
    if (!wagon) throw new LocalizedApiError(404, { code: 'WAGON_NOT_FOUND', messageFa: 'واگن یافت نشد', messageEn: 'Wagon not found' });

    assertWagonTransition(wagon.status, body.status);

    const timeline = Array.isArray(wagon.timeline) ? [...wagon.timeline] : [];
    timeline.push({
      at: new Date().toISOString(),
      status: body.status,
      note: body.note,
    });

    const [row] = await db
      .update(wagons)
      .set({
        status: body.status,
        timeline,
        updatedAt: new Date(),
      })
      .where(eq(wagons.id, wagonId))
      .returning();

    return NextResponse.json({ data: row });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    return localizedJsonError(err);
  }
}
