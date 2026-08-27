import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { businessTransactions } from '@/db/schema';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    requireDb();
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'accounting.post');
    const { id } = await params;
    const txnId = Number(id);
    if (!txnId) return NextResponse.json({ error: 'شناسه نامعتبر است' }, { status: 400 });

    const body = (await request.json().catch(() => ({}))) as {
      description?: string;
      transactionDate?: string;
    };

    const [existing] = await db
      .select()
      .from(businessTransactions)
      .where(eq(businessTransactions.id, txnId))
      .limit(1);
    if (!existing) return NextResponse.json({ error: 'تراکنش یافت نشد' }, { status: 404 });
    if (existing.status === 'voided' || existing.status === 'reversed') {
      return NextResponse.json({ error: 'این تراکنش قبلاً باطل شده است' }, { status: 409 });
    }

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (typeof body.description === 'string') patch.description = body.description;
    if (body.transactionDate && /^\d{4}-\d{2}-\d{2}$/.test(body.transactionDate)) {
      patch.transactionDate = body.transactionDate;
    }

    const [row] = await db
      .update(businessTransactions)
      .set(patch)
      .where(eq(businessTransactions.id, txnId))
      .returning();

    return NextResponse.json({ ok: true, data: row });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    requireDb();
    const user = requireApiUser(_request);
    requireActionPermission(user.role, 'payment.reverse');
    const { id } = await params;
    const txnId = Number(id);
    if (!txnId) return NextResponse.json({ error: 'شناسه نامعتبر است' }, { status: 400 });

    const [existing] = await db
      .select()
      .from(businessTransactions)
      .where(eq(businessTransactions.id, txnId))
      .limit(1);
    if (!existing) return NextResponse.json({ error: 'تراکنش یافت نشد' }, { status: 404 });
    if (existing.status === 'voided' || existing.status === 'reversed') {
      return NextResponse.json({ ok: true, data: existing });
    }

    const [row] = await db
      .update(businessTransactions)
      .set({
        status: 'voided',
        description: `${existing.description || ''} [حذف‌شده]`.trim(),
        updatedAt: new Date(),
      })
      .where(eq(businessTransactions.id, txnId))
      .returning();

    return NextResponse.json({ ok: true, data: row });
  } catch (err) {
    return jsonError(err);
  }
}
