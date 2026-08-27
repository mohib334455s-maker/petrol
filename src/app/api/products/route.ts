import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { products } from '@/db/schema';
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
    requireActionPermission(user.role || 'user', 'product.view');
    requireDb();
    const params = parseListParams(new URL(request.url).searchParams);
    const rows = await db.select().from(products);
    const filtered = rows.filter((p) => {
      if (params.isActive != null && p.isActive !== params.isActive) return false;
      return matchesSearch(params.search, [p.name, p.code, p.category]);
    });
    return jsonList(paginateSlice(filtered, params.page, params.pageSize));
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'product.create');
    requireDb();
    const body = (await request.json()) as {
      code: string;
      name: string;
      nameEn?: string;
      category?: string;
      unit?: string;
      description?: string;
    };
    if (!body.code?.trim() || !body.name?.trim()) {
      return NextResponse.json({ code: 'CODE_AND_NAME_REQUIRED', messageFa: 'کد و نام الزامی است', messageEn: 'Code and name are required', error: 'code and name required' }, { status: 400 });
    }
    const existing = await db
      .select()
      .from(products)
      .where(eq(products.code, body.code.trim()))
      .limit(1);
    if (existing[0]) throw new LocalizedApiError(409, { code: 'DUPLICATE_PRODUCT_CODE', messageFa: 'کد محصول تکراری است', messageEn: 'Product code already exists' });

    const [row] = await db
      .insert(products)
      .values({
        code: body.code.trim(),
        name: body.name.trim(),
        nameEn: body.nameEn,
        category: body.category || 'fuel',
        unit: body.unit || 'ton',
        description: body.description,
        isActive: true,
      })
      .returning();

    await auditMasterDataChange({
      user,
      action: 'create',
      entityType: 'product',
      entityId: row.id,
      entityName: row.name,
      newValue: row,
      companyKey: 'arya',
    });

    return jsonCreated(row);
  } catch (err) {
    return localizedJsonError(err);
  }
}
