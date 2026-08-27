import { db } from '@/db';
import type { ApiUser } from '@/lib/server/api-helpers';
import { insertAuditEvent } from '@/lib/server/transaction-engine/audit';
import type { CompanyKey } from '@/lib/demo-data';

export async function auditMasterDataChange(input: {
  user: ApiUser;
  action: 'create' | 'update' | 'archive';
  entityType: string;
  entityId: number;
  entityName?: string;
  oldValue?: unknown;
  newValue?: unknown;
  companyKey: CompanyKey | string;
}) {
  await db.transaction(async (tx) => {
    await insertAuditEvent(tx, {
      userId: input.user.userId,
      userName: input.user.email,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      entityName: input.entityName,
      oldValue: input.oldValue,
      newValue: input.newValue,
      companyKey: input.companyKey,
    });
  });
}
