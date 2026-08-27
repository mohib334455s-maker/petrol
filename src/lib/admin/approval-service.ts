import { getAdminStore, mutateAdminStore, newId, pushAudit } from '@/lib/admin/file-store';
import type { ApprovalRow } from '@/lib/admin/types';

export async function listApprovals(status?: ApprovalRow['status']) {
  const store = await getAdminStore();
  if (!status) return store.approvals;
  return store.approvals.filter((a) => a.status === status);
}

export async function createApproval(
  input: Omit<ApprovalRow, 'id' | 'status' | 'requestedAt'> & { requestedAt?: string }
) {
  return mutateAdminStore((store) => {
    const row: ApprovalRow = {
      ...input,
      id: newId('apr'),
      status: 'pending_approval',
      requestedAt: input.requestedAt ?? new Date().toISOString(),
      notes: input.notes ?? '',
      riskLevel: input.riskLevel ?? 'normal',
    };
    store.approvals.unshift(row);
    pushAudit(store, {
      userName: row.requestedBy,
      action: 'approval.request',
      entityType: row.entityType,
      entityId: row.entityId,
      entityName: row.entityName,
      newValue: row,
      companyKey: row.companyKey,
    });
    return row;
  });
}

export async function decideApproval(input: {
  id: string;
  decision: 'approved' | 'rejected' | 'returned';
  decidedBy: string;
  decisionNotes?: string;
}) {
  return mutateAdminStore((store) => {
    const row = store.approvals.find((a) => a.id === input.id);
    if (!row) throw new Error('درخواست تأیید یافت نشد');
    if (row.status !== 'pending_approval') throw new Error('این درخواست قبلاً تصمیم‌گیری شده');
    row.status = input.decision;
    row.decidedBy = input.decidedBy;
    row.decidedAt = new Date().toISOString();
    row.decisionNotes = input.decisionNotes;
    pushAudit(store, {
      userName: input.decidedBy,
      action: `approval.${input.decision}`,
      entityType: row.entityType,
      entityId: row.entityId,
      entityName: row.entityName,
      newValue: { status: row.status, notes: input.decisionNotes },
      companyKey: row.companyKey,
    });
    return row;
  });
}

export async function bulkApprove(input: {
  ids: string[];
  decidedBy: string;
  allowHighRisk?: boolean;
}) {
  const results: Array<{ id: string; ok: boolean; error?: string }> = [];
  for (const id of input.ids) {
    try {
      const store = await getAdminStore();
      const row = store.approvals.find((a) => a.id === id);
      if (!row) throw new Error('یافت نشد');
      if (row.riskLevel === 'critical') {
        throw new Error('عملیات بحرانی باید جداگانه تأیید شود');
      }
      if (row.riskLevel === 'high' && !input.allowHighRisk) {
        throw new Error('ریسک بالا — تأیید تکی لازم است');
      }
      if ((row.amount ?? 0) >= 100_000) {
        throw new Error('پرداخت‌های بزرگ باید جداگانه تأیید شوند');
      }
      await decideApproval({ id, decision: 'approved', decidedBy: input.decidedBy });
      results.push({ id, ok: true });
    } catch (err) {
      results.push({ id, ok: false, error: err instanceof Error ? err.message : 'error' });
    }
  }
  return results;
}
