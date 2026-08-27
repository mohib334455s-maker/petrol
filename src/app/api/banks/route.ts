import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { cashAccounts } from '@/db/schema';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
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

const ACCOUNT_TYPE = 'bank';

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'bank.view');
    requireDb();
    const params = parseListParams(new URL(request.url).searchParams);
    const scope = resolveCompanyScope(user, params.companyKey);
    const rows = await db
      .select()
      .from(cashAccounts)
      .where(
        and(
          eq(cashAccounts.companyId, scope.companyId),
          eq(cashAccounts.accountType, ACCOUNT_TYPE)
        )
      );
    const filtered = rows.filter((b) => {
      if (params.isActive != null && b.isActive !== params.isActive) return false;
      return matchesSearch(params.search, [b.name, b.code]);
    });
    return jsonList(paginateSlice(filtered, params.page, params.pageSize));
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'bank.create');
    requireDb();
    const body = (await request.json()) as {
      companyKey?: string;
      code: string;
      name: string;
      nameEn?: string;
      currency?: string;
    };
    if (!body.code?.trim() || !body.name?.trim()) {
      return NextResponse.json({ code: 'CODE_AND_NAME_REQUIRED', messageFa: 'کد و نام الزامی است', messageEn: 'Code and name are required', error: 'code and name required' }, { status: 400 });
    }
    const scope = resolveCompanyScope(user, body.companyKey);
    const [row] = await db
      .insert(cashAccounts)
      .values({
        code: body.code.trim(),
        name: body.name.trim(),
        nameEn: body.nameEn,
        companyKey: scope.companyKey,
        companyId: scope.companyId,
        accountType: ACCOUNT_TYPE,
        currency: body.currency || 'USD',
        balance: '0',
        isActive: true,
      })
      .returning();
    await auditMasterDataChange({
      user,
      action: 'create',
      entityType: 'bank',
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
