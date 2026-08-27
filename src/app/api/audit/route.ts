import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { auditEvents } from '@/db/schema';
import { desc } from 'drizzle-orm';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'audit.view');
    requireDb();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get('pageSize') || 50)));
    const offset = (page - 1) * pageSize;

    const rows = await db
      .select()
      .from(auditEvents)
      .orderBy(desc(auditEvents.createdAt))
      .limit(pageSize)
      .offset(offset);

    return NextResponse.json({ data: rows, page, pageSize });
  } catch (err) {
    return jsonError(err);
  }
}
