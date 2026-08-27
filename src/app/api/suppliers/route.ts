import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { suppliers } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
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
    requireActionPermission(user.role || 'user', 'supplier.view');
    requireDb();
    const params = parseListParams(new URL(request.url).searchParams);
    const scope = resolveCompanyScope(user, params.companyKey);

    const rows = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.companyId, scope.companyId));

    const filtered = rows.filter((s) => {
      if (params.isActive != null && s.isActive !== params.isActive) return false;
      return matchesSearch(params.search, [s.name, s.code, s.phone, s.country]);
    });

    return jsonList(paginateSlice(filtered, params.page, params.pageSize));
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'supplier.create');
    requireDb();
    const body = (await request.json()) as {
      companyKey?: string;
      code?: string;
      name: string;
      nameEn?: string;
      country?: string;
      phone?: string;
      email?: string;
      address?: string;
      contactPerson?: string;
      notes?: string;
      status?: string;
    };
    if (!body.name?.trim()) {
      return NextResponse.json({ code: 'NAME_REQUIRED', messageFa: 'نام الزامی است', messageEn: 'Name is required', error: 'name required' }, { status: 400 });
    }
    const scope = resolveCompanyScope(user, body.companyKey);
    const code = body.code?.trim() || `S-${Date.now()}`;

    const existing = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.companyId, scope.companyId), eq(suppliers.code, code)))
      .limit(1);
    if (existing[0]) throw new LocalizedApiError(409, { code: 'DUPLICATE_SUPPLIER_CODE', messageFa: 'کد تأمین‌کننده تکراری است', messageEn: 'Supplier code already exists' });

    const [row] = await db
      .insert(suppliers)
      .values({
        companyId: scope.companyId,
        code,
        name: body.name.trim(),
        nameEn: body.nameEn,
        country: body.country,
        phone: body.phone || '',
        email: body.email || '',
        address: body.address || '',
        contactPerson: body.contactPerson,
        notes: body.notes,
        status: body.status || 'active',
        isActive: true,
        createdBy: user.userId,
      })
      .returning();

    await auditMasterDataChange({
      user,
      action: 'create',
      entityType: 'supplier',
      entityId: row.id,
      entityName: row.name,
      newValue: row,
      companyKey: scope.companyKey,
    });

    return jsonCreated(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}
