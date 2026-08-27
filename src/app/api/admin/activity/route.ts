import { NextRequest, NextResponse } from 'next/server';
import { desc } from 'drizzle-orm';
import { db } from '@/db';
import { auditEvents } from '@/db/schema';
import { jsonError, requireApiUser } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { listAudit } from '@/lib/admin/misc-service';
import { isDemoAuth } from '@/lib/demo-auth';

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'audit.view');
    const { searchParams } = new URL(request.url);
    const filters = {
      user: searchParams.get('user') || undefined,
      module: searchParams.get('module') || undefined,
      action: searchParams.get('action') || undefined,
      company: searchParams.get('company') || undefined,
      entity: searchParams.get('entity') || undefined,
      transactionId: searchParams.get('transactionId') || undefined,
      from: searchParams.get('from') || undefined,
      to: searchParams.get('to') || undefined,
    };

    if (process.env.DATABASE_URL && !isDemoAuth()) {
      const rows = await db.select().from(auditEvents).orderBy(desc(auditEvents.createdAt)).limit(500);
      const filtered = rows.filter((a) => {
        if (filters.user && !(a.userName || '').toLowerCase().includes(filters.user.toLowerCase()))
          return false;
        if (filters.action && !a.action.includes(filters.action)) return false;
        if (filters.company && a.companyKey !== filters.company) return false;
        if (filters.entity && a.entityType !== filters.entity) return false;
        return true;
      });
      return NextResponse.json({ data: filtered, source: 'postgres' });
    }

    const data = await listAudit(filters);
    return NextResponse.json({ data, source: 'admin_store' });
  } catch (err) {
    return jsonError(err);
  }
}
