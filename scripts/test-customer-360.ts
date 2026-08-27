/**
 * Customer 360 projection tests.
 * Run: npx tsx scripts/test-customer-360.ts
 */
import {
  buildArAging,
  buildCustomerList,
  buildExposureMatrix,
  buildGoodsPositions,
  buildCustomerOverview,
  openFinancialReceivables,
} from '../src/lib/customer-360';
import type { CustomerRecord } from '../src/lib/demo-data';
import type { SaleOrder, SaleDelivery, SalesInvoice } from '../src/lib/sales-flow';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

const customers: CustomerRecord[] = [
  {
    id: 1,
    code: 'C-1',
    name: 'احمدشاه رحیمی',
    phone: '0700',
    address: '',
    creditLimit: 100000,
    status: 'active',
    lastTxn: '',
    companies: {
      arya: { cashBalance: -30000, goods: { DIESEL: 40 } },
      turkmen: { cashBalance: 0, goods: {} },
    },
  },
];

const saleOrders: SaleOrder[] = [
  {
    id: 105,
    code: 'SALE-105',
    date: '2026-07-01',
    customerId: 1,
    customerName: 'احمدشاه رحیمی',
    productCode: 'DIESEL',
    productName: 'دیزل',
    unit: 'تن',
    qty: 100,
    deliveredQty: 60,
    unitPrice: 700,
    amount: 70000,
    paidAmount: 30000,
    currency: 'USD',
    company: 'arya',
    status: 'partially_delivered',
    notes: '',
    chainRef: 'CH-105',
    warehouseName: 'گدام کابل',
  },
];

const saleDeliveries: SaleDelivery[] = [
  {
    id: 1,
    code: 'DEL-1',
    saleOrderId: 105,
    saleCode: 'SALE-105',
    chainRef: 'CH-105',
    date: '2026-07-10',
    qty: 60,
    customerId: 1,
    customerName: 'احمدشاه رحیمی',
    productCode: 'DIESEL',
    productName: 'دیزل',
    unit: 'تن',
    company: 'arya',
    status: 'delivered',
    notes: '',
    warehouseName: 'گدام کابل',
  },
];

const salesInvoices: SalesInvoice[] = [
  {
    id: 1,
    code: 'SINV-0001',
    date: '2026-07-01',
    dueDate: '2026-06-01',
    customerId: 1,
    customerName: 'احمدشاه رحیمی',
    saleOrderId: 105,
    saleCode: 'SALE-105',
    amount: 70000,
    paidAmount: 30000,
    currency: 'USD',
    company: 'arya',
    status: 'partial',
    notes: '',
    chainRef: 'CH-105',
  },
];

const base = {
  customers,
  saleOrders,
  saleDeliveries,
  salesInvoices,
  customerGoodsLots: [],
  goodsResales: [],
  businessTransactions: [],
  company: 'arya' as const,
  asOfIso: '2026-08-26',
};

// Goods: purchased 100, delivered 60, remaining 40
const goods = buildGoodsPositions({ ...base, recognition: 'on_sales_invoice' });
assert(goods.length === 1, 'one goods row');
assert(Math.abs(goods[0].remainingQty - 40) < 0.01, 'remaining 40T');
assert(Math.abs(goods[0].remainingValue - 28000) < 0.01, 'value 28k');

// AR from invoice
const ar = openFinancialReceivables({ ...base, recognition: 'on_sales_invoice' });
assert(ar.length === 1 && Math.abs(ar[0].outstanding - 40000) < 0.01, 'AR 40k from invoice');

// AR from sale confirmation mode
const arSale = openFinancialReceivables({ ...base, recognition: 'on_sale_confirmation' });
assert(arSale.some((l) => l.kind === 'sale'), 'sale mode uses sale lines');

const list = buildCustomerList({ ...base, recognition: 'on_sales_invoice' });
assert(list[0].receivable === 40000, 'list receivable');
assert(list[0].goodsRemainingQty === 40, 'list goods qty');

const exposure = buildExposureMatrix({ ...base, recognition: 'on_sales_invoice' });
assert(exposure[0].cashReceivable === 40000, 'exposure cash');
assert(exposure[0].goodsRemainingQty === 40, 'exposure goods');

const aging = buildArAging({ ...base, recognition: 'on_sales_invoice' });
assert(aging[0].overdue > 0, 'overdue bucket');
assert(aging[0].totalReceivable === 40000, 'aging total');

const ov = buildCustomerOverview({ ...base, recognition: 'on_sales_invoice' }, 1)!;
assert(ov.purchasedQty === 100 && ov.deliveredQty === 60, 'overview qtys');
assert(ov.pendingDeliveryQty === 40, 'pending delivery');

console.log('OK customer-360');
