import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '@/db/schema';
import { auditEvents } from '@/db/schema';

type Tx = NodePgDatabase<typeof schema>;

export type AuditInput = {
  userId: number;
  userName?: string;
  action: string;
  entityType: string;
  entityId?: number;
  entityName?: string;
  oldValue?: unknown;
  newValue?: unknown;
  transactionId?: number;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
  companyKey: string;
};

export async function insertAuditEvent(tx: Tx, input: AuditInput) {
  const [row] = await tx
    .insert(auditEvents)
    .values({
      userId: input.userId,
      userName: input.userName,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      entityName: input.entityName,
      oldValue: input.oldValue ?? null,
      newValue: input.newValue ?? null,
      transactionId: input.transactionId,
      reason: input.reason,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      companyKey: input.companyKey,
    })
    .returning();
  return row;
}
