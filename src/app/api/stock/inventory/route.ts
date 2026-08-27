import { NextRequest, NextResponse } from 'next/server';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { queryInventory } from '@/lib/server/stock-service';

export async function GET(request: NextRequest) {
  try {
    requireApiUser(request);
    requireDb();

    const { searchParams } = new URL(request.url);
    const warehouseId = searchParams.get('warehouseId');
    const productCode = searchParams.get('productCode');
    const companyKey = searchParams.get('companyKey');

    const balances = await queryInventory({
      warehouseId: warehouseId ? Number(warehouseId) : undefined,
      productCode: productCode || undefined,
      companyKey: companyKey === 'arya' || companyKey === 'turkmen' ? companyKey : undefined,
    });

    return NextResponse.json({ data: balances });
  } catch (err) {
    return jsonError(err);
  }
}
