import { NextRequest } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { businessTransactions } from '@/db/schema';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { postFinancialTransactionAtomic } from '@/lib/server/transaction-engine';
import { resolveCompanyScope } from '@/lib/server/master-data/company-scope';
import { jsonCreated } from '@/lib/server/master-data/responses';

/** Sales Invoice = customer AR / financial obligation (separate from Sale Order and Delivery). */
export async function GET() {
  try {
    requireDb();
    const rows = await db
      .select()
      .from(businessTransactions)
      .orderBy(desc(businessTransactions.id))
      .limit(200);
    const invoices = rows.filter((r) => r.transactionType === 'CUSTOMER_SALE');
    return Response.json({ items: invoices, source: 'postgres' });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'invoice.post');
    requireDb();
    const body = (await request.json()) as Record<string, unknown>;
    const scope = resolveCompanyScope(user, body.companyKey as string);
    const amount = Number(body.amount || 0);

    const txn = await postFinancialTransactionAtomic(db, {
      type: 'CUSTOMER_SALE',
      companyKey: scope.companyKey,
      companyId: scope.companyId,
      date: String(body.invoiceDate || new Date().toISOString().slice(0, 10)),
      amount,
      currency: String(body.currency || 'USD'),
      customerId: Number(body.customerId),
      customerName: body.customerName ? String(body.customerName) : undefined,
      description: body.notes ? String(body.notes) : 'Sales invoice',
      userId: user.userId,
      userName: user.email,
      idempotencyKey: `si:${body.code || Date.now()}`,
    });

    return jsonCreated({ transaction: txn, entity: 'sales_invoice' });
  } catch (err) {
    return jsonError(err);
  }
}
