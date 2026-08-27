import { NextRequest, NextResponse } from 'next/server';
import { localizedJsonError, LocalizedApiError } from '@/lib/i18n/api-errors';
import { requireApiUser } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import {
  bulkApprove,
  createApproval,
  decideApproval,
  listApprovals,
} from '@/lib/admin/approval-service';

function userName(user: { fullName?: string; email?: string }) {
  return user.fullName || user.email || 'user';
}

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'approval.view');
    const status = new URL(request.url).searchParams.get('status') as
      | 'pending_approval'
      | 'approved'
      | 'rejected'
      | 'returned'
      | null;
    return NextResponse.json({ approvals: await listApprovals(status ?? undefined) });
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    const body = (await request.json()) as {
      action: 'create' | 'decide' | 'bulk_approve';
      ids?: string[];
      id?: string;
      decision?: 'approved' | 'rejected' | 'returned';
      decisionNotes?: string;
      allowHighRisk?: boolean;
      approval?: Parameters<typeof createApproval>[0];
    };

    if (body.action === 'create') {
      requireActionPermission(user.role, 'approval.view');
      const row = await createApproval({
        ...body.approval!,
        requestedBy: body.approval?.requestedBy || userName(user),
      });
      return NextResponse.json({ approval: row });
    }

    if (body.action === 'decide') {
      requireActionPermission(user.role, 'approval.decide');
      const row = await decideApproval({
        id: body.id!,
        decision: body.decision!,
        decidedBy: userName(user),
        decisionNotes: body.decisionNotes,
      });
      return NextResponse.json({ approval: row });
    }

    if (body.action === 'bulk_approve') {
      requireActionPermission(user.role, 'approval.bulk');
      const results = await bulkApprove({
        ids: body.ids ?? [],
        decidedBy: userName(user),
        allowHighRisk: body.allowHighRisk,
      });
      return NextResponse.json({ results });
    }

    throw new LocalizedApiError(500, {
      code: 'INVALID_ACTION',
      messageFa: 'action نامعتبر',
      messageEn: 'Invalid action',
    });
  } catch (err) {
    return localizedJsonError(err);
  }
}
