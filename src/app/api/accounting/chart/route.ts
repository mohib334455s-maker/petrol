import { NextRequest, NextResponse } from 'next/server';
import { STANDARD_CHART_OF_ACCOUNTS } from '@/lib/accounting/chart-of-accounts';
import { jsonError, requireApiUser } from '@/lib/server/api-helpers';

export async function GET(request: NextRequest) {
  try {
    requireApiUser(request);
    return NextResponse.json({ data: STANDARD_CHART_OF_ACCOUNTS });
  } catch (err) {
    return jsonError(err);
  }
}
