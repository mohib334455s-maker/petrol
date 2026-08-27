import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import {
  permissionForType,
  postFinancialTransactionAtomic,
} from '@/lib/server/transaction-engine';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import type { TransactionType } from '@/lib/transactions/types';

const allocationSchema = z.object({
  amount: z.number().nonnegative(),
  contractId: z.number().int().optional(),
  contractNumber: z.string().optional(),
  invoiceId: z.number().int().optional(),
  invoiceNumber: z.string().optional(),
  invoiceOutstanding: z.number().nonnegative().optional(),
  partyId: z.number().int().optional(),
  kind: z.enum(['contract', 'invoice', 'on_account', 'advance', 'sale']).optional(),
  isOnAccount: z.boolean().optional(),
  notes: z.string().optional(),
});

const bodySchema = z.object({
  type: z.string(),
  companyKey: z.enum(['arya', 'turkmen']),
  companyId: z.number().int().positive(),
  date: z.string().min(8),
  amount: z.number().nonnegative(),
  currency: z.string().default('USD'),
  description: z.string().optional(),
  customerId: z.number().int().optional(),
  customerName: z.string().optional(),
  supplierId: z.number().int().optional(),
  supplierName: z.string().optional(),
  contractId: z.number().int().optional(),
  partyId: z.number().int().optional(),
  warehouseId: z.number().int().optional(),
  idempotencyKey: z.string().optional(),
  allowAdvance: z.boolean().optional(),
  cashAccountCode: z.string().optional(),
  bankAccountCode: z.string().optional(),
  allocations: z.array(allocationSchema).optional(),
  paymentLines: z
    .array(
      z.object({
        method: z.enum(['cash', 'bank', 'exchange']),
        accountLabel: z.string().optional(),
        accountId: z.number().int().optional(),
        currency: z.string().optional(),
        amount: z.number().positive(),
      })
    )
    .optional(),
  gjLines: z
    .array(
      z.object({
        accountCode: z.string(),
        debit: z.number().nonnegative(),
        credit: z.number().nonnegative(),
        currency: z.string().optional(),
        memo: z.string().optional(),
      })
    )
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    requireDb();
    const user = requireApiUser(request);
    const body = bodySchema.parse(await request.json());
    const type = body.type as TransactionType;

    requireActionPermission(user.role, permissionForType(type) as never);

    const ipAddress = request.headers.get('x-forwarded-for') || undefined;
    const userAgent = request.headers.get('user-agent') || undefined;

    const result = await postFinancialTransactionAtomic(db, {
      type,
      companyKey: body.companyKey,
      companyId: body.companyId,
      date: body.date,
      amount: body.amount,
      currency: body.currency,
      description: body.description,
      customerId: body.customerId,
      customerName: body.customerName,
      supplierId: body.supplierId,
      supplierName: body.supplierName,
      contractId: body.contractId,
      partyId: body.partyId,
      warehouseId: body.warehouseId,
      idempotencyKey: body.idempotencyKey,
      allowAdvance: body.allowAdvance,
      cashAccountCode: body.cashAccountCode,
      bankAccountCode: body.bankAccountCode,
      allocations: body.allocations,
      paymentLines: body.paymentLines,
      gjLines: body.gjLines,
      userId: user.userId,
      userName: user.email,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    return jsonError(err);
  }
}

export async function GET(request: NextRequest) {
  try {
    requireApiUser(request);
    requireDb();
    const { searchParams } = new URL(request.url);
    const companyKey = searchParams.get('companyKey');
    const date = searchParams.get('date');
    const limit = Math.min(500, Math.max(1, Number(searchParams.get('limit') || 50)));

    const { businessTransactions } = await import('@/db/schema');
    const { desc, eq, and } = await import('drizzle-orm');

    const filters = [];
    if (companyKey) filters.push(eq(businessTransactions.companyKey, companyKey));
    if (date) filters.push(eq(businessTransactions.transactionDate, date));

    const rows = filters.length
      ? await db
          .select()
          .from(businessTransactions)
          .where(and(...filters))
          .orderBy(desc(businessTransactions.id))
          .limit(limit)
      : await db
          .select()
          .from(businessTransactions)
          .orderBy(desc(businessTransactions.id))
          .limit(limit);

    return NextResponse.json({ data: rows });
  } catch (err) {
    return jsonError(err);
  }
}
