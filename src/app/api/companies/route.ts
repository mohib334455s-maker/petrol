import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { companies } from '@/db/schema';
import { requireApiUser, requireDb } from '@/lib/server/api-helpers';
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
    requireActionPermission(user.role || 'user', 'company.view');
    requireDb();
    const params = parseListParams(new URL(request.url).searchParams);
    const rows = await db.select().from(companies);
    const filtered = rows.filter((c) => {
      if (params.isActive != null && c.isActive !== params.isActive) return false;
      return matchesSearch(params.search, [c.name, c.nameEn, c.key]);
    });
    return jsonList(paginateSlice(filtered, params.page, params.pageSize));
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'company.create');
    requireDb();
    const body = (await request.json()) as {
      key?: string;
      name: string;
      nameEn?: string;
      taxId?: string;
      registrationNumber?: string;
      address?: string;
      phone?: string;
      email?: string;
    };
    if (!body.name?.trim()) {
      return NextResponse.json({ code: 'NAME_REQUIRED', messageFa: 'نام الزامی است', messageEn: 'Name is required', error: 'name required' }, { status: 400 });
    }
    if (body.key) {
      const existing = await db
        .select()
        .from(companies)
        .where(eq(companies.key, body.key))
        .limit(1);
      if (existing[0]) throw new LocalizedApiError(409, { code: 'DUPLICATE_COMPANY_KEY', messageFa: 'کلید شرکت تکراری است', messageEn: 'Company key already exists' });
    }
    const [row] = await db
      .insert(companies)
      .values({
        key: body.key,
        name: body.name.trim(),
        nameEn: body.nameEn,
        taxId: body.taxId,
        registrationNumber: body.registrationNumber,
        address: body.address,
        phone: body.phone,
        email: body.email,
        isActive: true,
      })
      .returning();
    await auditMasterDataChange({
      user,
      action: 'create',
      entityType: 'company',
      entityId: row.id,
      entityName: row.name,
      newValue: row,
      companyKey: row.key || 'arya',
    });
    return jsonCreated(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}
