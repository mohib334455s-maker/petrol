/**
 * Customer 360 — single projection layer over Sales / Deliveries / Invoices /
 * Receipts / Lots / Ledger. Pages must not invent alternate balances.
 */
import type { CompanyFilter } from '@/lib/company-store';
import type { CompanyKey, CustomerRecord } from '@/lib/demo-data';
import type { ReceivableRecognition } from '@/lib/business-rules';
import type { SaleOrder, SaleDelivery } from '@/lib/sales-flow';
import { saleRemaining } from '@/lib/sales-flow';
import type { CustomerGoodsLot, GoodsResale } from '@/lib/customer-resale';
import type { BusinessTransaction } from '@/lib/transactions/types';
import {
  customerReceiptAdvance,
  lastCustomerReceipt,
  openReceivablesForCustomer,
  paidTowardSaleFromTxns,
} from '@/lib/journal/customer-receipt';
import type {
  ArAgingRow,
  CashLedgerLine,
  CreditStatus,
  CustomerListRow,
  CustomerOverview,
  CustomerStatement,
  ExposureRow,
  GoodsLedgerLine,
  GoodsPositionRow,
  OpenReceivableLine,
  TimelineEvent,
} from './types';

export type Customer360Input = {
  customers: CustomerRecord[];
  saleOrders: SaleOrder[];
  saleDeliveries: SaleDelivery[];
  salesInvoices?: SalesInvoiceLike[];
  customerGoodsLots: CustomerGoodsLot[];
  goodsResales: GoodsResale[];
  businessTransactions: BusinessTransaction[];
  company: CompanyFilter | 'both';
  recognition?: ReceivableRecognition;
  asOfIso?: string;
};

export type SalesInvoiceLike = {
  id: number;
  code: string;
  date: string;
  dueDate?: string;
  customerId: number;
  customerName: string;
  saleOrderId?: number;
  saleCode?: string;
  amount: number;
  paidAmount?: number;
  currency?: string;
  company: CompanyKey;
  status: 'draft' | 'posted' | 'cancelled' | 'paid' | 'partial';
  notes?: string;
};

function matchCo(company: CompanyFilter | 'both', rowCompany: CompanyKey) {
  if (company === 'both') return true;
  return rowCompany === company;
}

function daysBetween(fromIso: string, toIso: string) {
  const a = Date.parse(fromIso);
  const b = Date.parse(toIso);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.floor((b - a) / 86400000);
}

export function creditStatusFrom(
  receivable: number,
  overdue: number,
  creditLimit: number,
  blocked?: boolean
): CreditStatus {
  if (blocked) return 'blocked';
  if (creditLimit > 0 && receivable > creditLimit) return 'blocked';
  if (overdue > 0.01) return overdue > receivable * 0.5 ? 'overdue' : 'attention';
  if (receivable > 0.01) return 'attention';
  return 'good';
}

export function riskTone(status: CreditStatus): ExposureRow['riskTone'] {
  if (status === 'blocked') return 'severe';
  if (status === 'overdue') return 'overdue';
  if (status === 'attention') return 'attention';
  return 'normal';
}

/** Goods owned by customer still at company (purchased − delivered − resold out). */
export function buildGoodsPositions(input: Customer360Input): GoodsPositionRow[] {
  const { saleOrders, saleDeliveries, customerGoodsLots, customers, company } = input;
  const byKey = new Map<string, GoodsPositionRow>();

  const ensure = (
    customerId: number,
    productCode: string,
    productName: string,
    co: CompanyKey,
    unit: string,
    unitPrice: number,
    warehouseId?: number,
    warehouseName?: string
  ) => {
    const key = `${customerId}|${productCode}|${co}|${warehouseId || 0}`;
    let row = byKey.get(key);
    if (!row) {
      const c = customers.find((x) => x.id === customerId);
      row = {
        key,
        customerId,
        customerName: c?.name || String(customerId),
        customerCode: c?.code || '',
        productCode,
        productName,
        company: co,
        warehouseId,
        warehouseName,
        purchasedQty: 0,
        deliveredQty: 0,
        remainingQty: 0,
        unit,
        unitPrice,
        remainingValue: 0,
        lastMoveDate: null,
      };
      byKey.set(key, row);
    }
    return row;
  };

  for (const o of saleOrders) {
    if (!matchCo(company, o.company)) continue;
    if (o.status === 'cancelled' || o.status === 'draft') continue;
    const row = ensure(
      o.customerId,
      o.productCode,
      o.productName,
      o.company,
      o.unit,
      o.unitPrice,
      o.warehouseId,
      o.warehouseName
    );
    row.purchasedQty += Number(o.qty) || 0;
    row.lastMoveDate = o.date > (row.lastMoveDate || '') ? o.date : row.lastMoveDate;
  }

  for (const d of saleDeliveries) {
    if (!matchCo(company, d.company)) continue;
    if (d.status === 'cancelled') continue;
    const row = ensure(
      d.customerId,
      d.productCode,
      d.productName,
      d.company,
      d.unit,
      0,
      d.warehouseId,
      d.warehouseName
    );
    row.deliveredQty += Number(d.qty) || 0;
    row.lastMoveDate = d.date > (row.lastMoveDate || '') ? d.date : row.lastMoveDate;
  }

  // Prefer lot remaining when lots exist (ownership after resale).
  for (const lot of customerGoodsLots) {
    if (!matchCo(company, lot.company as CompanyKey)) continue;
    if ((Number(lot.qtyRemaining) || 0) <= 0.0001) continue;
    const row = ensure(
      lot.customerId,
      lot.productCode,
      lot.productName,
      lot.company as CompanyKey,
      lot.unit,
      Number(lot.unitPrice) || 0,
      undefined,
      lot.warehouse
    );
    // Lot-based remaining overrides sale−delivery when lot tracking exists for this key
    row.remainingQty = (row.remainingQty || 0) + (Number(lot.qtyRemaining) || 0);
    row.unitPrice = Number(lot.unitPrice) || row.unitPrice;
    row.lastMoveDate =
      lot.date && lot.date > (row.lastMoveDate || '') ? lot.date : row.lastMoveDate;
  }

  for (const row of byKey.values()) {
    if (row.remainingQty <= 0.0001) {
      // Fall back to sale − delivery when no lots
      const fromSales = Math.max(0, row.purchasedQty - row.deliveredQty);
      row.remainingQty = fromSales;
    }
    row.remainingValue = Math.round(row.remainingQty * row.unitPrice * 100) / 100;
  }

  return [...byKey.values()]
    .filter((r) => r.purchasedQty > 0.0001 || r.remainingQty > 0.0001)
    .sort((a, b) => a.customerName.localeCompare(b.customerName) || a.productName.localeCompare(b.productName));
}

export function openFinancialReceivables(input: Customer360Input): OpenReceivableLine[] {
  const recognition = input.recognition || 'on_sales_invoice';
  const lines: OpenReceivableLine[] = [];

  if (recognition === 'on_sales_invoice' && (input.salesInvoices?.length || 0) > 0) {
    for (const inv of input.salesInvoices || []) {
      if (!matchCo(input.company, inv.company)) continue;
      if (inv.status === 'draft' || inv.status === 'cancelled' || inv.status === 'paid') continue;
      const amount = Number(inv.amount) || 0;
      const paidFromTxn = inv.saleOrderId
        ? paidTowardSaleFromTxns(inv.saleOrderId, input.businessTransactions)
        : 0;
      const paid = Math.max(Number(inv.paidAmount) || 0, paidFromTxn);
      const outstanding = Math.max(0, Math.round((amount - paid) * 100) / 100);
      if (outstanding <= 0.01) continue;
      lines.push({
        key: `inv-${inv.id}`,
        kind: 'invoice',
        id: inv.id,
        code: inv.code,
        date: inv.date,
        dueDate: inv.dueDate,
        currency: inv.currency || 'USD',
        amount,
        paid,
        outstanding,
        description: inv.saleCode || inv.notes || '',
        company: inv.company,
        saleOrderId: inv.saleOrderId,
        invoiceId: inv.id,
      });
    }
    return lines.sort((a, b) => a.date.localeCompare(b.date));
  }

  // Fallback / on_sale_confirmation: Sale Order as receivable
  for (const o of input.saleOrders) {
    if (!matchCo(input.company, o.company)) continue;
    if (o.status === 'cancelled' || o.status === 'draft') continue;
    const amount = Number(o.amount) || 0;
    const paid = Math.max(
      Number(o.paidAmount) || 0,
      paidTowardSaleFromTxns(o.id, input.businessTransactions)
    );
    const outstanding = Math.max(0, Math.round((amount - paid) * 100) / 100);
    if (outstanding <= 0.01) continue;
    lines.push({
      key: `sale-${o.id}`,
      kind: 'sale',
      id: o.id,
      code: o.code,
      date: o.date,
      currency: o.currency || 'USD',
      amount,
      paid,
      outstanding,
      description: `${o.productName} · ${o.qty} ${o.unit}`,
      company: o.company,
      saleOrderId: o.id,
    });
  }
  return lines.sort((a, b) => a.date.localeCompare(b.date));
}

function customerReceivableTotal(input: Customer360Input, customerId: number) {
  return openFinancialReceivables(input)
    .filter((l) => {
      if (l.kind === 'invoice') {
        const inv = (input.salesInvoices || []).find((i) => i.id === l.id);
        return inv?.customerId === customerId;
      }
      const sale = input.saleOrders.find((s) => s.id === l.id);
      return sale?.customerId === customerId;
    })
    .reduce((s, l) => s + l.outstanding, 0);
}

function customerOverdue(input: Customer360Input, customerId: number, asOf: string) {
  return openFinancialReceivables(input)
    .filter((l) => {
      const cid =
        l.kind === 'invoice'
          ? (input.salesInvoices || []).find((i) => i.id === l.id)?.customerId
          : input.saleOrders.find((s) => s.id === l.id)?.customerId;
      if (cid !== customerId) return false;
      const due = l.dueDate || l.date;
      return daysBetween(due, asOf) > 0;
    })
    .reduce((s, l) => s + l.outstanding, 0);
}

export function buildCustomerList(input: Customer360Input): CustomerListRow[] {
  const asOf = input.asOfIso || new Date().toISOString().slice(0, 10);
  const goods = buildGoodsPositions(input);
  const coLabel =
    input.company === 'arya'
      ? 'آریا'
      : input.company === 'turkmen'
        ? 'ترکمن'
        : 'هر دو';

  return input.customers.map((c) => {
    const receivable = customerReceivableTotal(input, c.id);
    const overdue = customerOverdue(input, c.id, asOf);
    const advance = customerReceiptAdvance(input.businessTransactions, c.id);
    const gRows = goods.filter((g) => g.customerId === c.id);
    const goodsRemainingQty = gRows.reduce((s, g) => s + g.remainingQty, 0);
    const goodsRemainingValue = gRows.reduce((s, g) => s + g.remainingValue, 0);
    const lastPay = lastCustomerReceipt(input.businessTransactions, c.id);
    // Projection cache still used for display sign convention when ledger empty
    const cached =
      input.company === 'turkmen'
        ? c.companies.turkmen.cashBalance
        : input.company === 'arya'
          ? c.companies.arya.cashBalance
          : c.companies.arya.cashBalance + c.companies.turkmen.cashBalance;
    const cashPosition = receivable > 0.01 ? -receivable : advance > 0 ? advance : cached;

    return {
      id: c.id,
      code: c.code,
      name: c.name,
      phone: c.phone,
      address: c.address,
      companyLabel: coLabel,
      status: c.status,
      cashPosition,
      receivable,
      advance,
      goodsRemainingQty,
      goodsRemainingValue,
      lastTxn: c.lastTxn || '—',
      lastPayment: lastPay?.date || null,
      creditStatus: creditStatusFrom(receivable, overdue, Number(c.creditLimit) || 0),
      creditLimit: Number(c.creditLimit) || 0,
    };
  });
}

export function buildExposureMatrix(input: Customer360Input): ExposureRow[] {
  const asOf = input.asOfIso || new Date().toISOString().slice(0, 10);
  const goods = buildGoodsPositions(input);
  return input.customers
    .map((c) => {
      const cashReceivable = customerReceivableTotal(input, c.id);
      const overdue = customerOverdue(input, c.id, asOf);
      const advance = customerReceiptAdvance(input.businessTransactions, c.id);
      const gRows = goods.filter((g) => g.customerId === c.id && g.remainingQty > 0.0001);
      const goodsRemainingQty = gRows.reduce((s, g) => s + g.remainingQty, 0);
      const goodsRemainingValue = gRows.reduce((s, g) => s + g.remainingValue, 0);
      const status = creditStatusFrom(cashReceivable, overdue, Number(c.creditLimit) || 0);
      return {
        customerId: c.id,
        customerName: c.name,
        customerCode: c.code,
        cashReceivable,
        advance,
        goodsRemainingQty,
        goodsRemainingValue,
        goodsSummary: gRows
          .map((g) => `${g.remainingQty} ${g.unit} ${g.productName}`)
          .slice(0, 3)
          .join(' · '),
        creditStatus: status,
        riskTone: riskTone(status),
      };
    })
    .filter((r) => r.cashReceivable > 0.01 || r.goodsRemainingQty > 0.0001 || r.advance > 0.01)
    .sort((a, b) => b.cashReceivable - a.cashReceivable || b.goodsRemainingValue - a.goodsRemainingValue);
}

export function buildArAging(input: Customer360Input): ArAgingRow[] {
  const asOf = input.asOfIso || new Date().toISOString().slice(0, 10);
  const byCust = new Map<number, ArAgingRow>();

  for (const line of openFinancialReceivables(input)) {
    const customerId =
      line.kind === 'invoice'
        ? (input.salesInvoices || []).find((i) => i.id === line.id)?.customerId
        : input.saleOrders.find((s) => s.id === line.id)?.customerId;
    if (!customerId) continue;
    const c = input.customers.find((x) => x.id === customerId);
    if (!c) continue;
    let row = byCust.get(customerId);
    if (!row) {
      row = {
        customerId,
        customerName: c.name,
        customerCode: c.code,
        currency: line.currency,
        totalReceivable: 0,
        notDue: 0,
        d1_30: 0,
        d31_60: 0,
        d61_90: 0,
        d90plus: 0,
        overdue: 0,
        lastPayment: lastCustomerReceipt(input.businessTransactions, customerId)?.date || null,
        creditStatus: 'good',
      };
      byCust.set(customerId, row);
    }
    // Do not mix currencies into one total — separate rows per currency
    if (row.currency !== line.currency) {
      // Skip mixing; create sibling key via synthetic negative id encoding not needed —
      // keep first currency; additional currencies omitted from combined total (rule #51)
      continue;
    }
    const due = line.dueDate || line.date;
    const age = daysBetween(due, asOf);
    row.totalReceivable += line.outstanding;
    if (age <= 0) row.notDue += line.outstanding;
    else if (age <= 30) {
      row.d1_30 += line.outstanding;
      row.overdue += line.outstanding;
    } else if (age <= 60) {
      row.d31_60 += line.outstanding;
      row.overdue += line.outstanding;
    } else if (age <= 90) {
      row.d61_90 += line.outstanding;
      row.overdue += line.outstanding;
    } else {
      row.d90plus += line.outstanding;
      row.overdue += line.outstanding;
    }
  }

  for (const row of byCust.values()) {
    row.creditStatus = creditStatusFrom(
      row.totalReceivable,
      row.overdue,
      Number(input.customers.find((c) => c.id === row.customerId)?.creditLimit) || 0
    );
  }

  return [...byCust.values()].sort((a, b) => b.totalReceivable - a.totalReceivable);
}

export function buildCustomerOverview(
  input: Customer360Input,
  customerId: number
): CustomerOverview | null {
  const c = input.customers.find((x) => x.id === customerId);
  if (!c) return null;
  const asOf = input.asOfIso || new Date().toISOString().slice(0, 10);
  const sales = input.saleOrders.filter(
    (o) => o.customerId === customerId && matchCo(input.company, o.company) && o.status !== 'cancelled'
  );
  const deliveries = input.saleDeliveries.filter(
    (d) => d.customerId === customerId && matchCo(input.company, d.company) && d.status !== 'cancelled'
  );
  const goods = buildGoodsPositions(input).filter((g) => g.customerId === customerId);
  const totalSales = sales.reduce((s, o) => s + (Number(o.amount) || 0), 0);
  const outstanding = customerReceivableTotal(input, customerId);
  const advance = customerReceiptAdvance(input.businessTransactions, customerId);
  const overdue = customerOverdue(input, customerId, asOf);
  const totalPaid = Math.max(0, totalSales - outstanding + advance);
  const purchasedQty = goods.reduce((s, g) => s + g.purchasedQty, 0);
  const deliveredQty = goods.reduce((s, g) => s + g.deliveredQty, 0);
  const remainingQty = goods.reduce((s, g) => s + g.remainingQty, 0);
  const remainingValue = goods.reduce((s, g) => s + g.remainingValue, 0);
  const openSales = sales.filter((o) => saleRemaining(o) > 0.0001).length;
  const pendingDeliveryQty = sales.reduce((s, o) => s + saleRemaining(o), 0);
  const lastSale = sales.map((o) => o.date).sort().at(-1) || null;
  const lastDelivery = deliveries.map((d) => d.date).sort().at(-1) || null;
  const lastReceipt = lastCustomerReceipt(input.businessTransactions, customerId)?.date || null;

  return {
    customerId,
    totalSales,
    totalPaid,
    outstanding,
    advance,
    overdue,
    purchasedQty,
    deliveredQty,
    remainingQty,
    remainingValue,
    openSales,
    pendingDeliveryQty,
    lastSale,
    lastDelivery,
    lastReceipt,
    creditStatus: creditStatusFrom(outstanding, overdue, Number(c.creditLimit) || 0),
    creditLimit: Number(c.creditLimit) || 0,
  };
}

export function buildCashLedger(
  input: Customer360Input,
  customerId: number
): CashLedgerLine[] {
  const txns = input.businessTransactions
    .filter(
      (t) =>
        t.status === 'posted' &&
        t.customerId === customerId &&
        (t.transactionType === 'CUSTOMER_RECEIPT' ||
          t.transactionType === 'CUSTOMER_PAYMENT' ||
          t.transactionType === 'CUSTOMER_SALE' ||
          t.transactionType === 'CUSTOMER_RETURN')
    )
    .sort((a, b) => a.transactionDate.localeCompare(b.transactionDate) || a.id - b.id);

  let running = 0;
  const lines: CashLedgerLine[] = [];
  for (const t of txns) {
    const amount = Number(t.amount) || 0;
    let debit = 0;
    let credit = 0;
    if (t.transactionType === 'CUSTOMER_SALE') {
      debit = amount;
      running += amount;
    } else if (t.transactionType === 'CUSTOMER_RECEIPT') {
      credit = amount;
      running -= amount;
    } else if (t.transactionType === 'CUSTOMER_PAYMENT') {
      debit = amount;
      running += amount;
    } else if (t.transactionType === 'CUSTOMER_RETURN') {
      credit = amount;
      running -= amount;
    }
    const allocRef = (t.allocations || [])
      .map((a) => a.saleOrderCode || a.invoiceNumber || '')
      .filter(Boolean)
      .join(', ');
    lines.push({
      date: t.transactionDate,
      txnId: t.id,
      txnNumber: t.transactionNumber,
      type: t.transactionType,
      reference: t.transactionNumber,
      debit,
      credit,
      currency: t.currency || 'USD',
      runningBalance: Math.round(running * 100) / 100,
      saleOrInvoice: allocRef || (t.saleOrderId ? String(t.saleOrderId) : undefined),
      description: t.description || '',
    });
  }
  return lines;
}

export function buildGoodsLedger(
  input: Customer360Input,
  customerId: number
): GoodsLedgerLine[] {
  const lines: GoodsLedgerLine[] = [];
  for (const o of input.saleOrders) {
    if (o.customerId !== customerId || !matchCo(input.company, o.company)) continue;
    if (o.status === 'cancelled' || o.status === 'draft') continue;
    lines.push({
      date: o.date,
      productCode: o.productCode,
      productName: o.productName,
      type: 'sale',
      qtyIn: Number(o.qty) || 0,
      qtyOut: 0,
      remaining: saleRemaining(o),
      saleCode: o.code,
      warehouseName: o.warehouseName,
      lotId: o.stockLotId,
      reference: o.code,
    });
  }
  for (const d of input.saleDeliveries) {
    if (d.customerId !== customerId || !matchCo(input.company, d.company)) continue;
    if (d.status === 'cancelled') continue;
    lines.push({
      date: d.date,
      productCode: d.productCode,
      productName: d.productName,
      type: 'delivery',
      qtyIn: 0,
      qtyOut: Number(d.qty) || 0,
      remaining: 0,
      saleCode: d.saleCode,
      deliveryCode: d.code,
      warehouseName: d.warehouseName,
      lotId: d.stockLotId,
      reference: d.code,
    });
  }
  for (const r of input.goodsResales) {
    if (r.sourceCustomerId === customerId) {
      lines.push({
        date: r.date,
        productCode: r.productCode || '',
        productName: r.productName || '',
        type: 'resale_out',
        qtyIn: 0,
        qtyOut: Number(r.qty) || 0,
        remaining: 0,
        reference: `RS-${r.id}`,
      });
    }
    if (r.targetCustomerId === customerId) {
      lines.push({
        date: r.date,
        productCode: r.productCode || '',
        productName: r.productName || '',
        type: 'resale_in',
        qtyIn: Number(r.qty) || 0,
        qtyOut: 0,
        remaining: 0,
        reference: `RS-${r.id}`,
      });
    }
  }
  return lines.sort((a, b) => a.date.localeCompare(b.date));
}

export function buildTimeline(input: Customer360Input, customerId: number): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const o of input.saleOrders.filter((x) => x.customerId === customerId)) {
    events.push({
      id: `sale-${o.id}`,
      date: o.date,
      kind: 'sale',
      title: `فروش ${o.code}`,
      detail: `${o.productName} · ${o.qty} ${o.unit}`,
      href: `/dashboard/sales`,
    });
  }
  for (const d of input.saleDeliveries.filter((x) => x.customerId === customerId)) {
    events.push({
      id: `del-${d.id}`,
      date: d.date,
      kind: 'delivery',
      title: `تحویل ${d.code}`,
      detail: `${d.qty} ${d.unit}`,
    });
  }
  for (const t of input.businessTransactions.filter(
    (x) => x.customerId === customerId && x.transactionType === 'CUSTOMER_RECEIPT' && x.status === 'posted'
  )) {
    events.push({
      id: `rcpt-${t.id}`,
      date: t.transactionDate,
      kind: 'receipt',
      title: `دریافت ${t.transactionNumber}`,
      detail: String(t.amount),
    });
  }
  for (const r of input.goodsResales.filter(
    (x) => x.sourceCustomerId === customerId || x.targetCustomerId === customerId
  )) {
    events.push({
      id: `rs-${r.id}`,
      date: r.date,
      kind: 'resale',
      title: 'فروش مجدد',
      detail: String(r.qty),
    });
  }
  return events.sort((a, b) => b.date.localeCompare(a.date));
}

export function buildStatement(
  input: Customer360Input,
  customerId: number,
  from: string,
  to: string
): CustomerStatement | null {
  const c = input.customers.find((x) => x.id === customerId);
  if (!c) return null;
  const cashLines = buildCashLedger(input, customerId).filter(
    (l) => l.date >= from && l.date <= to
  );
  const goodsLines = buildGoodsLedger(input, customerId).filter(
    (l) => l.date >= from && l.date <= to
  );
  const allCash = buildCashLedger(input, customerId);
  const openingCash =
    allCash.filter((l) => l.date < from).at(-1)?.runningBalance ?? 0;
  const sales = cashLines.filter((l) => l.type === 'CUSTOMER_SALE').reduce((s, l) => s + l.debit, 0);
  const payments = cashLines
    .filter((l) => l.type === 'CUSTOMER_RECEIPT')
    .reduce((s, l) => s + l.credit, 0);
  const returns = cashLines
    .filter((l) => l.type === 'CUSTOMER_RETURN')
    .reduce((s, l) => s + l.credit, 0);
  const adjustments = cashLines
    .filter((l) => l.type === 'CUSTOMER_PAYMENT')
    .reduce((s, l) => s + l.debit, 0);
  const closingCash = allCash.filter((l) => l.date <= to).at(-1)?.runningBalance ?? openingCash;

  const purchased = goodsLines.filter((l) => l.type === 'sale').reduce((s, l) => s + l.qtyIn, 0);
  const delivered = goodsLines.filter((l) => l.type === 'delivery').reduce((s, l) => s + l.qtyOut, 0);
  const resold = goodsLines.filter((l) => l.type === 'resale_out').reduce((s, l) => s + l.qtyOut, 0);
  const returned = goodsLines.filter((l) => l.type === 'return').reduce((s, l) => s + l.qtyIn, 0);

  return {
    customerId,
    customerName: c.name,
    from,
    to,
    company: input.company,
    cash: {
      opening: openingCash,
      sales,
      payments,
      returns,
      adjustments,
      closing: closingCash,
    },
    goods: {
      openingQty: 0,
      purchased,
      delivered,
      resold,
      returned,
      closingQty: Math.max(0, purchased - delivered - resold + returned),
    },
    lines: cashLines,
    goodsLines,
  };
}

/** Rebuild projection cache from ledger/TXNs (does not mutate — returns patch). */
export function rebuildCustomerCashProjection(
  customer: CustomerRecord,
  company: CompanyKey,
  ledgerRunningBalance: number
): CustomerRecord {
  return {
    ...customer,
    companies: {
      ...customer.companies,
      [company]: {
        ...customer.companies[company],
        cashBalance: ledgerRunningBalance,
      },
    },
  };
}

export function groupGoodsPositions(
  rows: GoodsPositionRow[],
  by: 'customer' | 'product' | 'warehouse' | 'company'
): Array<{ group: string; rows: GoodsPositionRow[]; remainingQty: number; remainingValue: number }> {
  const map = new Map<string, GoodsPositionRow[]>();
  for (const r of rows) {
    const g =
      by === 'customer'
        ? r.customerName
        : by === 'product'
          ? r.productName
          : by === 'warehouse'
            ? r.warehouseName || '—'
            : r.company;
    const list = map.get(g) || [];
    list.push(r);
    map.set(g, list);
  }
  return [...map.entries()].map(([group, list]) => ({
    group,
    rows: list,
    remainingQty: list.reduce((s, x) => s + x.remainingQty, 0),
    remainingValue: list.reduce((s, x) => s + x.remainingValue, 0),
  }));
}

/** Compatibility helper used by journal receipt panel. */
export function openSaleReceivablesForJournal(
  customerId: number,
  input: Pick<Customer360Input, 'saleOrders' | 'businessTransactions' | 'company'>
) {
  return openReceivablesForCustomer(
    customerId,
    input.saleOrders,
    input.businessTransactions,
    input.company === 'both' ? undefined : input.company
  );
}

export type * from './types';
