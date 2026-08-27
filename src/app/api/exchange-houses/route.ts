import { NextRequest, NextResponse } from 'next/server';
import { LocalizedApiError, localizedJsonError } from '@/lib/i18n/api-errors';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { exchangeHouses } from '@/db/schema';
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
    requireActionPermission(user.role || 'user', 'exchange.view');
    requireDb();
    const params = parseListParams(new URL(request.url).searchParams);
    const rows = await db.select().from(exchangeHouses);
    const filtered = rows.filter((h) => {
      if (params.isActive != null && h.isActive !== params.isActive) return false;
      return matchesSearch(params.search, [h.name, h.code, h.location]);
    });
    return jsonList(paginateSlice(filtered, params.page, params.pageSize));
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'exchange.create');
    requireDb();
    const body = (await request.json()) as {
      code?: string;
      name: string;
      phone?: string;
      whatsapp?: string;
      contactPerson?: string;
      address?: string;
      kind?: string;
      location?: string;
      notes?: string;
    };
    if (!body.name?.trim()) {
      return NextResponse.json({ code: 'NAME_REQUIRED', messageFa: 'نام الزامی است', messageEn: 'Name is required', error: 'name required' }, { status: 400 });
    }
    const code = body.code?.trim() || `EX-${Date.now()}`;
    const existing = await db
      .select()
      .from(exchangeHouses)
      .where(eq(exchangeHouses.code, code))
      .limit(1);
    if (existing[0]) throw new LocalizedApiError(409, { code: 'DUPLICATE_EXCHANGE_HOUSE_CODE', messageFa: 'کد صرافی تکراری است', messageEn: 'Exchange house code already exists' });

    const [row] = await db
      .insert(exchangeHouses)
      .values({
        code,
        name: body.name.trim(),
        phone: body.phone,
        whatsapp: body.whatsapp,
        contactPerson: body.contactPerson,
        address: body.address,
        kind: body.kind || 'exchanger',
        location: body.location,
        notes: body.notes,
        isActive: true,
      })
      .returning();

    await auditMasterDataChange({
      user,
      action: 'create',
      entityType: 'exchange_house',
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
