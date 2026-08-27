/**
 * Type-driven journal submit — routes to domain APIs / transaction engine.
 * Never invent free-text goods movements.
 */
import type { CompanyKey } from '@/lib/demo-data';
import type { TransactionAllocationLine, TransactionType } from '@/lib/transactions/types';
import type { ExpenseBookCode } from '@/lib/expense-ledger';
import { PG_FINANCIAL_TYPES } from '@/lib/api/transactions-client';
import {
  canFallbackToLocalStore,
  SERVER_REQUIRED_MSG,
} from '@/lib/runtime-flags';

export type JournalSubmitCtx = {
  company: CompanyKey;
  date: string;
  createBusinessTransaction: (input: Record<string, unknown>) => { id: number; transactionNumber: string } | null;
  addSaleOrder: (input: Record<string, unknown>) => { id: number; code: string } | null;
  confirmSaleOrder: (id: number) => boolean;
  addSaleDelivery: (input: Record<string, unknown>) => unknown;
  addWarehouseTransfer: (input: Record<string, unknown>) => { id: number; code: string } | null;
  addExpenseEntry: (input: Record<string, unknown>) => unknown;
  resellFromCustomer: (input: Record<string, unknown>) => unknown;
};

export type JournalFormValues = {
  type: TransactionType;
  // parties
  customerId?: string;
  customerName?: string;
  supplierId?: string;
  supplierName?: string;
  contractId?: string;
  contractNumber?: string;
  partyId?: string;
  // money
  amount?: string;
  currency?: string;
  settlementCurrency?: string;
  exchangeRate?: string;
  settlementAmount?: string;
  cashLabel?: string;
  sourceAccount?: string;
  destAccount?: string;
  paymentMethod?: 'cash' | 'bank' | 'exchange';
  transferFee?: string;
  reference?: string;
  reason?: string;
  description?: string;
  // goods
  productCode?: string;
  productName?: string;
  unit?: string;
  qty?: string;
  unitPrice?: string;
  warehouseId?: string;
  warehouseName?: string;
  destWarehouseId?: string;
  destWarehouseName?: string;
  stockLotId?: string;
  saleOrderId?: string;
  vehicle?: string;
  handler?: string;
  // expense / GJ
  expenseCategory?: string;
  expenseBook?: ExpenseBookCode;
  gjLines?: Array<{ account: string; debit: string; credit: string; currency: string }>;
  // alloc
  allocations?: Array<Omit<TransactionAllocationLine, 'id'>>;
  overAllocated?: boolean;
  remaining?: number;
  keepOnAccount?: boolean;
  // fx
  amountSold?: string;
  amountReceived?: string;
  marketRate?: string;
  // return / resale
  sourceLotId?: string;
  targetCustomerId?: string;
  targetCustomerName?: string;
  resalePrice?: string;
  adjustmentDelta?: string;
};

export type SubmitResult =
  | { ok: true; message: string; txnId?: number }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

function n(v?: string) {
  return Number(v || 0);
}

export function submitJournalAction(
  ctx: JournalSubmitCtx,
  values: JournalFormValues
): SubmitResult {
  const type = values.type;
  if (PG_FINANCIAL_TYPES.has(type) && !canFallbackToLocalStore()) {
    return { ok: false, message: SERVER_REQUIRED_MSG };
  }
  const date = ctx.date;
  const company = ctx.company;
  const desc = (values.description || '').trim();
  const key = `jr:${type}:${date}:${Date.now()}`;

  switch (type) {
    case 'CUSTOMER_RECEIPT':
    case 'CUSTOMER_PAYMENT': {
      if (!values.customerId) {
        return { ok: false, message: 'Select customer', fieldErrors: { customerId: 'مشتری را انتخاب کنید' } };
      }
      const amount = n(values.amount);
      if (amount <= 0) {
        return { ok: false, message: 'Amount required', fieldErrors: { amount: 'مبلغ معتبر وارد کنید' } };
      }
      if (!values.cashLabel) {
        return { ok: false, message: 'Account required', fieldErrors: { cashLabel: 'حساب را انتخاب کنید' } };
      }
      if (type === 'CUSTOMER_RECEIPT') {
        if (values.overAllocated) {
          return {
            ok: false,
            message: 'Over-allocated',
            fieldErrors: { amount: 'تخصیص نامعتبر است (بیش از مبلغ، بیش از مانده، یا ارزهای متفاوت)' },
          };
        }
        if ((values.remaining ?? 0) > 0.01 && !values.keepOnAccount) {
          return {
            ok: false,
            message: 'Unallocated',
            fieldErrors: {
              amount: 'مانده را به فروش تخصیص دهید یا «پیش‌پرداخت مشتری» را فعال کنید',
            },
          };
        }
        const saleLines = (values.allocations || []).filter((a) => a.kind === 'sale');
        if (saleLines.length === 0 && !values.keepOnAccount) {
          return {
            ok: false,
            message: 'Allocation required',
            fieldErrors: {
              amount: 'حداقل یک فروش/مطالبه انتخاب کنید یا پیش‌پرداخت را فعال کنید',
            },
          };
        }
        for (const line of saleLines) {
          if ((Number(line.amount) || 0) <= 0) {
            return {
              ok: false,
              message: 'Invalid allocation',
              fieldErrors: { amount: 'مبلغ تخصیص نامعتبر' },
            };
          }
        }
      }
      const txn = ctx.createBusinessTransaction({
        type,
        company,
        date,
        amount,
        currency: values.currency || 'USD',
        settlementCurrency: values.settlementCurrency,
        exchangeRate: values.exchangeRate ? n(values.exchangeRate) : undefined,
        customerId: Number(values.customerId),
        customerName: values.customerName,
        cashAccountLabel: values.cashLabel,
        saleOrderId: values.saleOrderId ? Number(values.saleOrderId) : undefined,
        allocations: type === 'CUSTOMER_RECEIPT' ? values.allocations : undefined,
        description: desc || (type === 'CUSTOMER_RECEIPT' ? 'دریافت از مشتری' : 'پرداخت به مشتری'),
        sourceModule: 'journal',
        createdBy: 'journal-user',
        idempotencyKey: key,
        meta: values.reference ? { reference: values.reference, reason: values.reason } : { reason: values.reason },
      });
      if (!txn) return { ok: false, message: 'Save failed' };
      return { ok: true, message: txn.transactionNumber, txnId: txn.id };
    }

    case 'SUPPLIER_PAYMENT':
    case 'CONTRACT_PAYMENT': {
      if (!values.supplierId && !values.contractId) {
        return {
          ok: false,
          message: 'Supplier required',
          fieldErrors: { supplierId: 'تأمین‌کننده یا قرارداد را انتخاب کنید' },
        };
      }
      if (type === 'CONTRACT_PAYMENT' && !values.contractId) {
        return {
          ok: false,
          message: 'Contract required',
          fieldErrors: { contractId: 'قرارداد را انتخاب کنید' },
        };
      }
      const amount = n(values.amount);
      if (amount <= 0) {
        return { ok: false, message: 'Amount required', fieldErrors: { amount: 'مبلغ معتبر وارد کنید' } };
      }
      if (values.overAllocated) {
        return {
          ok: false,
          message: 'Over-allocated',
          fieldErrors: { amount: 'مجموع تخصیص از مبلغ پرداخت بیشتر است' },
        };
      }
      if ((values.remaining ?? 0) > 0.01 && !values.keepOnAccount) {
        return {
          ok: false,
          message: 'Unallocated',
          fieldErrors: {
            amount: 'مانده را تخصیص دهید یا «ثبت مبلغ باقی‌مانده به‌عنوان پیش‌پرداخت» را فعال کنید',
          },
        };
      }
      const txn = ctx.createBusinessTransaction({
        type: 'SUPPLIER_PAYMENT',
        company,
        date,
        amount,
        currency: values.currency || 'USD',
        supplierId: values.supplierId ? Number(values.supplierId) : undefined,
        supplierName: values.supplierName,
        contractId: values.contractId ? Number(values.contractId) : undefined,
        contractNumber: values.contractNumber,
        cashAccountLabel: values.cashLabel || values.sourceAccount,
        description: desc || (type === 'CONTRACT_PAYMENT' ? 'پرداخت قرارداد' : 'پرداخت تأمین‌کننده'),
        allocations: values.allocations,
        sourceModule: 'journal',
        createdBy: 'journal-user',
        idempotencyKey: key,
        meta: { journalAction: type, reference: values.reference },
      });
      if (!txn) return { ok: false, message: 'Save failed' };
      return { ok: true, message: txn.transactionNumber, txnId: txn.id };
    }

    case 'SUPPLIER_RECEIPT': {
      if (!values.supplierId) {
        return { ok: false, message: 'Supplier', fieldErrors: { supplierId: 'تأمین‌کننده را انتخاب کنید' } };
      }
      const amount = n(values.amount);
      if (amount <= 0) {
        return { ok: false, message: 'Amount', fieldErrors: { amount: 'مبلغ معتبر وارد کنید' } };
      }
      const txn = ctx.createBusinessTransaction({
        type,
        company,
        date,
        amount,
        currency: values.currency || 'USD',
        supplierId: Number(values.supplierId),
        supplierName: values.supplierName,
        cashAccountLabel: values.cashLabel,
        description: desc || values.reason || 'دریافت از تأمین‌کننده (Refund)',
        sourceModule: 'journal',
        createdBy: 'journal-user',
        idempotencyKey: key,
        meta: { reason: values.reason, reference: values.reference },
      });
      if (!txn) return { ok: false, message: 'Save failed' };
      return { ok: true, message: txn.transactionNumber, txnId: txn.id };
    }

    case 'CASH_TRANSFER':
    case 'BANK_TRANSFER': {
      const amount = n(values.amount);
      if (amount <= 0) {
        return { ok: false, message: 'Amount', fieldErrors: { amount: 'مبلغ معتبر وارد کنید' } };
      }
      if (!values.sourceAccount || !values.destAccount) {
        return {
          ok: false,
          message: 'Accounts',
          fieldErrors: {
            sourceAccount: !values.sourceAccount ? 'حساب مبدأ را انتخاب کنید' : undefined,
            destAccount: !values.destAccount ? 'حساب مقصد را انتخاب کنید' : undefined,
          } as Record<string, string>,
        };
      }
      if (values.sourceAccount === values.destAccount) {
        return {
          ok: false,
          message: 'Same account',
          fieldErrors: { destAccount: 'حساب مبدأ و مقصد نمی‌تواند یکسان باشد' },
        };
      }
      const fee = n(values.transferFee);
      const txn = ctx.createBusinessTransaction({
        type,
        company,
        date,
        amount,
        currency: values.currency || 'USD',
        cashAccountLabel: values.sourceAccount,
        description: desc || (type === 'CASH_TRANSFER' ? 'انتقال نقد' : 'انتقال بانکی'),
        sourceModule: 'journal',
        createdBy: 'journal-user',
        idempotencyKey: key,
        meta: {
          giver: values.sourceAccount,
          receiver: values.destAccount,
          reference: values.reference,
          transferFee: fee || undefined,
        },
      });
      if (!txn) return { ok: false, message: 'Save failed' };
      if (fee > 0) {
        ctx.addExpenseEntry({
          book: 'bank_commission',
          date,
          counterparty: values.sourceAccount,
          details: `کارمزد انتقال — ${txn.transactionNumber}`,
          productType: '',
          productName: '',
          litersPerBottle: 0,
          bottlesPerCarton: 0,
          partyLabel: '',
          expenseType: 'Bank commission',
          taken: fee,
          given: 0,
          location: '',
          status: 'ok',
          notes: '',
          company,
        });
      }
      return { ok: true, message: txn.transactionNumber, txnId: txn.id };
    }

    case 'CURRENCY_EXCHANGE': {
      const sold = n(values.amountSold);
      const received = n(values.amountReceived);
      const rate = n(values.exchangeRate);
      if (sold <= 0 || received <= 0 || rate <= 0) {
        return {
          ok: false,
          message: 'FX fields',
          fieldErrors: { amountSold: 'مبلغ فروش، دریافتی و نرخ را کامل کنید' },
        };
      }
      if (!values.sourceAccount || !values.destAccount) {
        return { ok: false, message: 'Accounts', fieldErrors: { sourceAccount: 'حساب‌ها را انتخاب کنید' } };
      }
      const market = n(values.marketRate) || rate;
      const implied = received / sold;
      const gainLoss = Number(((implied - market) * sold).toFixed(2));
      const txn = ctx.createBusinessTransaction({
        type,
        company,
        date,
        amount: sold,
        currency: values.currency || 'USD',
        settlementCurrency: values.settlementCurrency || 'AFN',
        settlementAmount: received,
        exchangeRate: rate,
        cashAccountLabel: values.sourceAccount,
        description: desc || 'تبدیل ارز',
        sourceModule: 'journal',
        createdBy: 'journal-user',
        idempotencyKey: key,
        meta: {
          giver: values.sourceAccount,
          receiver: values.destAccount,
          marketRate: market,
          exchangeGainLoss: gainLoss,
        },
      });
      if (!txn) return { ok: false, message: 'Save failed' };
      return { ok: true, message: txn.transactionNumber, txnId: txn.id };
    }

    case 'EXPENSE': {
      const amount = n(values.amount);
      if (amount <= 0) {
        return { ok: false, message: 'Amount', fieldErrors: { amount: 'مبلغ معتبر وارد کنید' } };
      }
      if (!values.expenseCategory) {
        return {
          ok: false,
          message: 'Category',
          fieldErrors: { expenseCategory: 'دسته مصرف را انتخاب کنید' },
        };
      }
      const row = ctx.addExpenseEntry({
        book: values.expenseBook || 'misc',
        date,
        counterparty: values.cashLabel || values.sourceAccount || '—',
        details: desc || values.expenseCategory,
        productType: '',
        productName: '',
        litersPerBottle: 0,
        bottlesPerCarton: 0,
        partyLabel: '',
        partyId: values.partyId ? Number(values.partyId) : undefined,
        contractId: values.contractId ? Number(values.contractId) : undefined,
        expenseType: values.expenseCategory,
        taken: amount,
        given: 0,
        location: '',
        status: 'ok',
        notes: values.reference || '',
        company,
      });
      if (!row) return { ok: false, message: 'Expense save failed' };
      return { ok: true, message: 'EXP' };
    }

    case 'CONTRACT_EXPENSE': {
      const amount = n(values.amount);
      if (amount <= 0) {
        return { ok: false, message: 'Amount', fieldErrors: { amount: 'مبلغ معتبر وارد کنید' } };
      }
      if (!values.contractId) {
        return {
          ok: false,
          message: 'Contract',
          fieldErrors: { contractId: 'قرارداد را انتخاب کنید' },
        };
      }
      if (!values.partyId) {
        return {
          ok: false,
          message: 'Party',
          fieldErrors: { partyId: 'پارتی را انتخاب کنید' },
        };
      }
      if (!values.expenseCategory) {
        return {
          ok: false,
          message: 'Category',
          fieldErrors: { expenseCategory: 'نوع مصرف را انتخاب کنید' },
        };
      }
      if (!values.cashLabel) {
        return {
          ok: false,
          message: 'Account',
          fieldErrors: { cashLabel: 'حساب پرداخت را انتخاب کنید' },
        };
      }
      const row = ctx.addExpenseEntry({
        book: 'goods',
        date,
        counterparty: values.cashLabel || values.sourceAccount || '—',
        details: desc || values.expenseCategory,
        productType: '',
        productName: '',
        litersPerBottle: 0,
        bottlesPerCarton: 0,
        partyLabel: '',
        partyId: Number(values.partyId),
        contractId: Number(values.contractId),
        expenseType: values.expenseCategory,
        taken: amount,
        given: 0,
        location: '',
        status: 'ok',
        notes: values.reference || values.description || '',
        company,
      });
      if (!row) return { ok: false, message: 'Expense save failed' };
      return { ok: true, message: 'مصرف پارتی' };
    }

    case 'GENERAL_JOURNAL': {
      const lines = values.gjLines || [];
      const debit = lines.reduce((s, l) => s + n(l.debit), 0);
      const credit = lines.reduce((s, l) => s + n(l.credit), 0);
      if (lines.length < 2) {
        return { ok: false, message: 'Need 2 lines', fieldErrors: { gjLines: 'حداقل دو سطر لازم است' } };
      }
      if (Math.abs(debit - credit) > 0.01) {
        return {
          ok: false,
          message: 'Unbalanced',
          fieldErrors: { gjLines: 'جمع بدهکار باید برابر بستانکار باشد' },
        };
      }
      if (!desc) {
        return { ok: false, message: 'Description', fieldErrors: { description: 'شرح الزامی است' } };
      }
      const txn = ctx.createBusinessTransaction({
        type,
        company,
        date,
        amount: debit,
        currency: values.currency || 'USD',
        description: desc,
        sourceModule: 'journal',
        createdBy: 'journal-user',
        idempotencyKey: key,
        meta: { gjLines: lines, giver: lines[0]?.account, receiver: lines[1]?.account },
      });
      if (!txn) return { ok: false, message: 'Save failed' };
      return { ok: true, message: txn.transactionNumber, txnId: txn.id };
    }

    case 'CUSTOMER_SALE': {
      if (!values.customerId) {
        return { ok: false, message: 'Customer', fieldErrors: { customerId: 'مشتری را انتخاب کنید' } };
      }
      const qty = n(values.qty);
      const unitPrice = n(values.unitPrice);
      if (qty <= 0) {
        return { ok: false, message: 'Qty', fieldErrors: { qty: 'مقدار معتبر وارد کنید' } };
      }
      if (!values.productCode && !values.productName) {
        return { ok: false, message: 'Product', fieldErrors: { productCode: 'محصول را انتخاب کنید' } };
      }
      const order = ctx.addSaleOrder({
        date,
        customerId: Number(values.customerId),
        customerName: values.customerName || '',
        productCode: values.productCode || '',
        productName: values.productName || values.productCode || '',
        unit: values.unit || 'تن',
        qty,
        unitPrice,
        company,
        stockLotId: values.stockLotId ? Number(values.stockLotId) : undefined,
        warehouseId: values.warehouseId ? Number(values.warehouseId) : undefined,
        warehouseName: values.warehouseName,
        contractId: values.contractId ? Number(values.contractId) : undefined,
        contractNumber: values.contractNumber,
        notes: desc,
        status: 'draft',
      });
      if (!order) {
        return {
          ok: false,
          message: 'Sale failed',
          fieldErrors: { qty: 'موجودی کافی نیست یا داده ناقص است' },
        };
      }
      const ok = ctx.confirmSaleOrder(order.id);
      if (!ok) {
        return { ok: false, message: 'Confirm failed', fieldErrors: { qty: 'رزرو موجودی ناموفق بود' } };
      }
      return { ok: true, message: order.code };
    }

    case 'CUSTOMER_DELIVERY': {
      if (!values.saleOrderId) {
        return { ok: false, message: 'Sale', fieldErrors: { saleOrderId: 'فروش باز را انتخاب کنید' } };
      }
      const qty = n(values.qty);
      if (qty <= 0) {
        return { ok: false, message: 'Qty', fieldErrors: { qty: 'مقدار تحویل را وارد کنید' } };
      }
      const delivery = ctx.addSaleDelivery({
        saleOrderId: Number(values.saleOrderId),
        date,
        qty,
        stockLotId: values.stockLotId ? Number(values.stockLotId) : undefined,
        warehouseId: values.warehouseId ? Number(values.warehouseId) : undefined,
        warehouseName: values.warehouseName,
        vehicle: values.vehicle,
        notes: desc,
        company,
      });
      if (!delivery) {
        return {
          ok: false,
          message: 'Delivery failed',
          fieldErrors: { qty: 'مقدار بیشتر از باقی‌مانده فروش یا موجودی است' },
        };
      }
      return { ok: true, message: 'DEL' };
    }

    case 'WAREHOUSE_TRANSFER': {
      const qty = n(values.qty);
      if (qty <= 0) {
        return { ok: false, message: 'Qty', fieldErrors: { qty: 'مقدار را وارد کنید' } };
      }
      if (!values.warehouseId || !values.destWarehouseId) {
        return {
          ok: false,
          message: 'Warehouses',
          fieldErrors: {
            warehouseId: !values.warehouseId ? 'ذخیره مبدأ را انتخاب کنید' : '',
            destWarehouseId: !values.destWarehouseId ? 'ذخیره مقصد را انتخاب کنید' : '',
          },
        };
      }
      if (values.warehouseId === values.destWarehouseId) {
        return {
          ok: false,
          message: 'Same WH',
          fieldErrors: { destWarehouseId: 'ذخیره مبدأ و مقصد نمی‌تواند یکسان باشد' },
        };
      }
      if (!values.productName && !values.productCode) {
        return { ok: false, message: 'Product', fieldErrors: { productCode: 'محصول را انتخاب کنید' } };
      }
      const tr = ctx.addWarehouseTransfer({
        date,
        sourceWarehouseId: Number(values.warehouseId),
        sourceWarehouseName: values.warehouseName || '',
        destWarehouseId: Number(values.destWarehouseId),
        destWarehouseName: values.destWarehouseName || '',
        productCode: values.productCode || '',
        productName: values.productName || values.productCode || '',
        unit: values.unit || 'تن',
        qty,
        stockLotId: values.stockLotId ? Number(values.stockLotId) : undefined,
        vehicle: values.vehicle,
        company,
        notes: [values.handler ? `مسئول: ${values.handler}` : '', desc].filter(Boolean).join(' — '),
        status: 'draft',
      });
      if (!tr) {
        return {
          ok: false,
          message: 'Transfer failed',
          fieldErrors: { qty: 'موجودی کافی نیست یا داده ناقص است' },
        };
      }
      // Mirror TXN (qty-based; amount 0) without inventing money fields
      ctx.createBusinessTransaction({
        type: 'WAREHOUSE_TRANSFER',
        company,
        date,
        amount: 0,
        qty,
        unit: values.unit || 'تن',
        productCode: values.productCode,
        productName: values.productName,
        warehouseId: Number(values.warehouseId),
        warehouseName: values.warehouseName,
        description: `انتقال ذخیره ${tr.code}`,
        sourceModule: 'journal',
        sourceEntityId: tr.id,
        createdBy: 'journal-user',
        idempotencyKey: `wt:${tr.code}`,
        meta: {
          skipPostings: true,
          destWarehouseId: Number(values.destWarehouseId),
          transferCode: tr.code,
        },
      });
      return { ok: true, message: tr.code };
    }

    case 'STOCK_ADJUSTMENT': {
      const delta = n(values.adjustmentDelta);
      if (!values.stockLotId) {
        return { ok: false, message: 'Lot', fieldErrors: { stockLotId: 'Lot را انتخاب کنید' } };
      }
      if (!delta) {
        return { ok: false, message: 'Delta', fieldErrors: { adjustmentDelta: 'مقدار تعدیل را وارد کنید' } };
      }
      if (!desc) {
        return { ok: false, message: 'Reason', fieldErrors: { description: 'دلیل اصلاح الزامی است' } };
      }
      const txn = ctx.createBusinessTransaction({
        type,
        company,
        date,
        amount: 0,
        qty: Math.abs(delta),
        stockLotId: Number(values.stockLotId),
        productCode: values.productCode,
        productName: values.productName,
        warehouseId: values.warehouseId ? Number(values.warehouseId) : undefined,
        description: desc,
        sourceModule: 'journal',
        createdBy: 'journal-user',
        idempotencyKey: key,
        requireApproval: true,
        meta: { adjustmentDelta: delta, skipPostings: true },
      });
      if (!txn) return { ok: false, message: 'Save failed' };
      return { ok: true, message: txn.transactionNumber, txnId: txn.id };
    }

    case 'COMPANY_PURCHASE': {
      const qty = n(values.qty);
      if (qty <= 0 || !values.warehouseId) {
        return {
          ok: false,
          message: 'Incomplete',
          fieldErrors: { qty: 'مقدار و ذخیره مقصد الزامی است' },
        };
      }
      const txn = ctx.createBusinessTransaction({
        type,
        company,
        date,
        amount: n(values.amount) || qty * n(values.unitPrice),
        qty,
        unit: values.unit || 'تن',
        unitPrice: n(values.unitPrice) || undefined,
        productCode: values.productCode,
        productName: values.productName,
        warehouseId: Number(values.warehouseId),
        warehouseName: values.warehouseName,
        supplierId: values.supplierId ? Number(values.supplierId) : undefined,
        supplierName: values.supplierName,
        description: desc || 'دریافت خرید عادی',
        sourceModule: 'journal',
        createdBy: 'journal-user',
        idempotencyKey: key,
        meta: { skipPostings: true },
      });
      if (!txn) return { ok: false, message: 'Save failed' };
      return { ok: true, message: txn.transactionNumber, txnId: txn.id };
    }

    case 'CUSTOMER_RETURN': {
      const qty = n(values.qty);
      if (!values.customerId || qty <= 0) {
        return { ok: false, message: 'Incomplete', fieldErrors: { qty: 'مشتری و مقدار الزامی است' } };
      }
      const txn = ctx.createBusinessTransaction({
        type,
        company,
        date,
        amount: qty * n(values.unitPrice),
        qty,
        unit: values.unit || 'تن',
        customerId: Number(values.customerId),
        customerName: values.customerName,
        productCode: values.productCode,
        productName: values.productName,
        stockLotId: values.stockLotId ? Number(values.stockLotId) : undefined,
        warehouseId: values.warehouseId ? Number(values.warehouseId) : undefined,
        description: desc || 'برگشت از مشتری',
        sourceModule: 'journal',
        createdBy: 'journal-user',
        idempotencyKey: key,
        meta: { skipPostings: true },
      });
      if (!txn) return { ok: false, message: 'Save failed' };
      return { ok: true, message: txn.transactionNumber, txnId: txn.id };
    }

    case 'CUSTOMER_RESALE': {
      if (!values.sourceLotId || !values.targetCustomerId) {
        return {
          ok: false,
          message: 'Incomplete',
          fieldErrors: { sourceLotId: 'Lot مبدأ و مشتری مقصد الزامی است' },
        };
      }
      const qty = n(values.qty);
      const resale = ctx.resellFromCustomer({
        sourceLotId: Number(values.sourceLotId),
        targetCustomerId: Number(values.targetCustomerId),
        qty,
        resaleUnitPrice: n(values.resalePrice),
        date,
        notes: desc,
      });
      if (!resale) {
        return { ok: false, message: 'Resale failed', fieldErrors: { qty: 'فروش مجدد ناموفق بود' } };
      }
      return { ok: true, message: 'RESALE' };
    }

    default:
      return { ok: false, message: `Unsupported type: ${type}` };
  }
}
