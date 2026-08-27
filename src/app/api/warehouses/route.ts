import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { warehouses } from '@/db/schema';
import { ApiError, jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import {
  matchesSearch,
  paginateSlice,
  parseListParams,
} from '@/lib/server/master-data/base';
import {
  assertRecordCompanyAccess,
  resolveCompanyScope,
} from '@/lib/server/master-data/company-scope';
import { auditMasterDataChange } from '@/lib/server/master-data/audit';
import { jsonCreated, jsonList } from '@/lib/server/master-data/responses';

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'warehouse.view');
    requireDb();
    const params = parseListParams(new URL(request.url).searchParams);
    const scope = resolveCompanyScope(user, params.companyKey);
    const rows = await db
      .select()
      .from(warehouses)
      .where(eq(warehouses.companyId, scope.companyId));
    const filtered = rows.filter((w) => {
      if (params.isActive != null && w.isActive !== params.isActive) return false;
      return matchesSearch(params.search, [w.name, w.code, w.location, w.type]);
    });
    return jsonList(paginateSlice(filtered, params.page, params.pageSize));
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'warehouse.create');
    requireDb();
    const body = (await request.json()) as {
      companyKey?: string;
      code?: string;
      name: string;
      type?: string;
      location?: string;
      capacity?: number | string;
      unit?: string;
      branchId?: number;
    };
    if (!body.name?.trim()) {
      return NextResponse.json({ code: 'NAME_REQUIRED', messageFa: 'نام الزامی است', messageEn: 'Name is required', error: 'name required' }, { status: 400 });
    }
    const scope = resolveCompanyScope(user, body.companyKey);
    const code = body.code?.trim() || `WH-${Date.now()}`;
    const [row] = await db
      .insert(warehouses)
      .values({
        companyId: scope.companyId,
        branchId: body.branchId,
        code,
        name: body.name.trim(),
        type: body.type || 'warehouse',
        location: body.location,
        capacity: body.capacity != null ? String(body.capacity) : null,
        unit: body.unit || 'ton',
        isActive: true,
      })
      .returning();
    await auditMasterDataChange({
      user,
      action: 'create',
      entityType: 'warehouse',
      entityId: row.id,
      entityName: row.name,
      newValue: row,
      companyKey: scope.companyKey,
    });
    return jsonCreated(row);
  } catch (err) {
    return jsonError(err);
  }
}
