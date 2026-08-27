import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { postFinancialTransactionAtomic } from '@/lib/server/transaction-engine';
import { jsonError, requireApiUser, requireDb } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';

const bodySchema = z.object({
  amount: z.number().positive(),
  currency: z.string().default('USD'),
  supplierId: z.number().int().positive(),
  supplierName: z.string().optional(),
  companyKey: z.enum(['arya', 'turkmen']),
  companyId: z.number().int().positive(),
  date: z.string().min(8),
  description: z.string().optional(),
  idempotencyKey: z.string().optional(),
  allowAdvance: z.boolean().optional(),
  allocations: z
    .array(
      z.object({
        amount: z.number().nonnegative(),
        invoiceId: z.number().int().optional(),
        invoiceOutstanding: z.number().nonnegative().optional(),
        contractId: z.number().int().optional(),
        contractNumber: z.string().optional(),
        kind: z.enum(['contract', 'invoice', 'on_account', 'advance']).optional(),
        isOnAccount: z.boolean().optional(),
      })
    )
    .default([]),
  paymentLines: z
    .array(
      z.object({
        method: z.enum(['cash', 'bank', 'exchange']).default('cash'),
        accountLabel: z.string().optional(),
        amount: z.number().positive(),
        currency: z.string().optional(),
      })
    )
    .optional(),
  dryRun: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'supplier.payment.create');
    const body = bodySchema.parse(await request.json());

    if (body.dryRun || !process.env.DATABASE_URL) {
      const { assertPaymentAllocations, assertInvoiceAllocation } = await import(
        '@/lib/server/business-guards'
      );
      const { buildVoucherLines } = await import('@/lib/accounting/posting');

      assertPaymentAllocations({
        paymentAmount: body.amount,
        allocations: body.allocations,
      });

      const invoiceSplits = [];
      for (const a of body.allocations) {
        if (a.kind === 'invoice' || a.invoiceId != null) {
          if (a.invoiceOutstanding == null) {
            return NextResponse.json(
              { code: 'INVOICE_OUTSTANDING_REQUIRED', messageFa: 'برای تخصیص به بل، invoiceOutstanding الزامی است', messageEn: 'invoiceOutstanding is required for invoice allocation', error: 'برای تخصیص به بل، invoiceOutstanding الزامی است' },
              { status: 400 }
            );
          }
          invoiceSplits.push({
            invoiceId: a.invoiceId,
            ...assertInvoiceAllocation({
              invoiceOutstanding: a.invoiceOutstanding,
              allocateAmount: a.amount,
              allowAdvance: body.allowAdvance,
            }),
          });
        }
      }

      const voucher = buildVoucherLines({
        type: 'SUPPLIER_PAYMENT',
        amount: body.amount,
        currency: body.currency,
        description: body.description || `Supplier payment #${body.supplierId}`,
      });

      const validationMessage = process.env.DATABASE_URL
        ? {
            code: 'DRY_RUN_VALIDATED',
            messageFa: 'dryRun — اعتبارسنجی موفق',
            messageEn: 'dryRun — validation succeeded',
          }
        : {
            code: 'DATABASE_NOT_CONFIGURED_VALIDATION_ONLY',
            messageFa: 'DATABASE_URL نیست؛ فقط اعتبارسنجی انجام شد',
            messageEn: 'DATABASE_URL is not configured; validation only was performed',
          };
      return NextResponse.json({
        validated: true,
        posted: false,
        invoiceSplits,
        voucher,
        ...validationMessage,
        message: validationMessage.messageFa,
      });
    }

    requireDb();
    const ipAddress = request.headers.get('x-forwarded-for') || undefined;
    const userAgent = request.headers.get('user-agent') || undefined;

    const result = await postFinancialTransactionAtomic(db, {
      type: 'SUPPLIER_PAYMENT',
      companyKey: body.companyKey,
      companyId: body.companyId,
      date: body.date,
      amount: body.amount,
      currency: body.currency,
      description:
        body.description ||
        ({ fa: `پرداخت تأمین‌کننده #${body.supplierId}`, en: `Supplier payment #${body.supplierId}` }).fa,
      supplierId: body.supplierId,
      supplierName: body.supplierName,
      idempotencyKey: body.idempotencyKey,
      allowAdvance: body.allowAdvance,
      allocations: body.allocations.map((a) => ({
        ...a,
        kind: a.kind || (a.invoiceId ? 'invoice' : a.contractId ? 'contract' : 'on_account'),
      })),
      paymentLines:
        body.paymentLines ||
        [{
          method: 'cash',
          accountLabel: ({ fa: 'صندوق اصلی', en: 'Main cash account' }).fa,
          amount: body.amount,
          currency: body.currency,
        }],
      userId: user.userId,
      userName: user.email,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      validated: true,
      posted: true,
      ...result,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    return jsonError(err);
  }
}
