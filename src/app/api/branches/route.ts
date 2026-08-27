import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { branches } from '@/db/schema';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import {
  matchesSearch,
  paginateSlice,
  parseListParams,
} from '@/lib/server/master-data/base';
import { auditMasterDataChange } from '@/lib/server/master-data/audit';
import { jsonCreated, jsonList } from '@/lib/server/master-data/responses';

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'branch.view');
    requireDb();
    const params = parseListParams(new URL(request.url).searchParams);
    const companyId = params.companyId;
    let rows = await db.select().from(branches);
    if (companyId) rows = rows.filter((b) => b.companyId === companyId);
    const filtered = rows.filter((b) => {
      if (params.isActive != null && b.isActive !== params.isActive) return false;
      return matchesSearch(params.search, [b.name, b.location]);
    });
    return jsonList(paginateSlice(filtered, params.page, params.pageSize));
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'branch.create');
    requireDb();
    const body = (await request.json()) as {
      companyId: number;
      name: string;
      location?: string;
      phone?: string;
    };
    if (!body.companyId || !body.name?.trim()) {
      return NextResponse.json({ code: 'COMPANY_AND_NAME_REQUIRED', messageFa: 'شناسه شرکت و نام الزامی است', messageEn: 'Company ID and name are required', error: 'companyId and name required' }, { status: 400 });
    }
    const [row] = await db
      .insert(branches)
      .values({
        companyId: body.companyId,
        name: body.name.trim(),
        location: body.location,
        phone: body.phone,
        isActive: true,
      })
      .returning();
    await auditMasterDataChange({
      user,
      action: 'create',
      entityType: 'branch',
      entityId: row.id,
      entityName: row.name,
      newValue: row,
      companyKey: 'arya',
    });
    return jsonCreated(row);
  } catch (err) {
    return jsonError(err);
  }
}
