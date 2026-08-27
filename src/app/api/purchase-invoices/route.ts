import { NextRequest } from 'next/server';
import { desc } from 'drizzle-orm';
import { db } from '@/db';
import { purchaseInvoicesDb } from '@/db/schema';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import { postFinancialTransactionAtomic } from '@/lib/server/transaction-engine';
import { resolveCompanyScope } from '@/lib/server/master-data/company-scope';
import { jsonCreated } from '@/lib/server/master-data/responses';

export async function GET() {
  try {
    requireDb();
    const rows = await db.select().from(purchaseInvoicesDb).orderBy(desc(purchaseInvoicesDb.id)).limit(100);
    return Response.json({ items: rows, source: 'postgres' });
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
      type: 'PURCHASE_INVOICE',
      companyKey: scope.companyKey,
      companyId: scope.companyId,
      date: String(body.invoiceDate || new Date().toISOString().slice(0, 10)),
      amount,
      currency: String(body.currency || 'USD'),
      supplierId: Number(body.supplierId),
      description: body.notes ? String(body.notes) : 'Purchase invoice',
      userId: user.userId,
      userName: user.email,
      idempotencyKey: `pi:${body.code || Date.now()}`,
    });

    const [invoice] = await db
      .insert(purchaseInvoicesDb)
      .values({
        code: String(body.code || `PI-${Date.now()}`),
        companyKey: scope.companyKey,
        supplierId: Number(body.supplierId),
        purchaseOrderId: body.purchaseOrderId ? Number(body.purchaseOrderId) : undefined,
        goodsReceiptId: body.goodsReceiptId ? Number(body.goodsReceiptId) : undefined,
        invoiceDate: String(body.invoiceDate || new Date().toISOString().slice(0, 10)),
        dueDate: body.dueDate ? String(body.dueDate) : undefined,
        amount: String(amount),
        balance: String(amount),
        currency: String(body.currency || 'USD'),
        status: 'approved',
        transactionId: txn.transactionId,
        notes: body.notes ? String(body.notes) : undefined,
      })
      .returning();

    return jsonCreated({ invoice, transaction: txn });
  } catch (err) {
    return jsonError(err);
  }
}
