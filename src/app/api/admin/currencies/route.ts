import { NextRequest, NextResponse } from 'next/server';
import { jsonError, requireApiUser } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { getDefaultRate, listCurrencies, upsertCurrency } from '@/lib/admin/currency-service';
import type { CurrencyRateConfig } from '@/lib/admin/types';

function userName(user: { fullName?: string; email?: string }) {
  return user.fullName || user.email || 'user';
}

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'currency.manage');
    const code = new URL(request.url).searchParams.get('defaultRate');
    if (code) {
      return NextResponse.json({ code, defaultRate: await getDefaultRate(code) });
    }
    return NextResponse.json(await listCurrencies());
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'currency.manage');
    const body = (await request.json()) as CurrencyRateConfig;
    const row = await upsertCurrency(body, userName(user));
    return NextResponse.json({ currency: row });
  } catch (err) {
    return jsonError(err);
  }
}
