import { NextRequest, NextResponse } from 'next/server';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { runReconciliation } from '@/lib/server/reconciliation';

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role || 'user', 'audit.view');
    requireDb();
    const { searchParams } = new URL(request.url);
    const companyKey = searchParams.get('companyKey') || undefined;
    const checks = await runReconciliation(companyKey || undefined);
    const failed = checks.filter((c) => c.status === 'fail').length;
    const warnings = checks.filter((c) => c.status === 'warn').length;
    return NextResponse.json({
      checks,
      summary: {
        total: checks.length,
        passed: checks.filter((c) => c.status === 'pass').length,
        failed,
        warnings,
        ok: failed === 0,
      },
      source: 'postgres',
    });
  } catch (err) {
    return jsonError(err);
  }
}
