import type { ContractRecord } from '@/lib/demo-data';
import type { ContractPayment } from '@/lib/contract-payments';
import { contractValue } from '@/lib/contract-payments';
import type { StockLot } from '@/lib/stock-lots';
import type { WagonEntity } from '@/lib/wagons';
import type { ExpenseEntry } from '@/lib/expense-ledger';
import { computeContractMetrics } from '@/lib/contract-metrics';
import type { SaleOrder } from '@/lib/sales-flow';

export type ContractPnL = {
  contractId: number;
  contractNumber: string;
  supplierName: string;
  product: string;
  unit: string;
  purchaseValue: number;
  foreignExpenses: number;
  localExpenses: number;
  shortageCost: number;
  totalLandedCost: number;
  costPerTon: number;
  salesRevenue: number;
  avgSalePrice: number;
  soldQty: number;
  unsoldQty: number;
  grossProfit: number;
  netProfit: number;
  profitPerTon: number;
  /** Profit on sold quantity only */
  realizedProfit: number;
  /** Inventory still held, valued at landed cost */
  unrealizedInventoryValue: number;
  /** Inventory at potential sale (if market rate given) */
  unrealizedMarketValue: number;
};

const FOREIGN_TYPES = new Set([
  'حمل',
  'ترانسپورت خارجی',
  'گمرک',
  'ترانزیت',
  'راه‌آهن',
  'اسناد',
  'Other',
]);

export function buildContractPnL(input: {
  contract: ContractRecord;
  parties: Record<string, unknown>[];
  wagons: WagonEntity[];
  lots: StockLot[];
  payments: ContractPayment[];
  expenses: ExpenseEntry[];
  sales?: SaleOrder[];
  marketRate?: number;
}): ContractPnL {
  const m = computeContractMetrics({
    contract: input.contract,
    parties: input.parties,
    wagons: input.wagons,
    lots: input.lots,
    payments: input.payments,
    expenses: input.expenses,
  });

  const purchaseValue = m.purchaseCost || contractValue(input.contract.totalQty, input.contract.pricePerUnit);

  let foreignExpenses = 0;
  let localExpenses = 0;
  for (const e of input.expenses.filter((x) => x.contractId === input.contract.id)) {
    const amt = (Number(e.taken) || 0) + (Number(e.given) || 0);
    if (FOREIGN_TYPES.has(e.expenseType) || e.allocateTo === 'wagon') foreignExpenses += amt;
    else localExpenses += amt;
  }
  foreignExpenses += input.wagons
    .filter((w) => w.contractId === input.contract.id)
    .reduce(
      (s, w) =>
        s +
        (Number(w.freightCost) || 0) +
        (Number(w.demurrageCost) || 0) +
        (Number(w.extraFreight) || 0),
      0
    );

  const shortageQty = m.shortage;
  const costPerTonBase =
    m.unloaded - m.waste > 0
      ? (purchaseValue + foreignExpenses + localExpenses) / (m.unloaded - m.waste || 1)
      : input.contract.pricePerUnit || 0;
  const shortageCost = shortageQty * costPerTonBase;

  const totalLandedCost = purchaseValue + foreignExpenses + localExpenses + shortageCost;
  const netSellable = Math.max(0.0001, m.unloaded - m.waste);
  const costPerTon = totalLandedCost / netSellable;

  const salesFromOrders = (input.sales ?? [])
    .filter((s) => s.contractId === input.contract.id && s.status !== 'cancelled')
    .reduce(
      (acc, s) => ({
        qty: acc.qty + (Number(s.qty) || 0),
        rev: acc.rev + (Number(s.amount) || 0),
      }),
      { qty: 0, rev: 0 }
    );

  const soldQty = Math.max(m.sold, salesFromOrders.qty);
  const salesRevenue =
    salesFromOrders.rev > 0 ? salesFromOrders.rev : soldQty * (input.contract.pricePerUnit || 0) * 1.05;
  const avgSalePrice = soldQty > 0 ? salesRevenue / soldQty : 0;

  const unsoldQty = Math.max(0, m.availableStock);
  const cogs = soldQty * costPerTon;
  const realizedProfit = salesRevenue - cogs;
  const unrealizedInventoryValue = unsoldQty * costPerTon;
  const market = (input.marketRate ?? avgSalePrice) || costPerTon;
  const unrealizedMarketValue = unsoldQty * market;
  const grossProfit = realizedProfit;
  const netProfit = realizedProfit; // expenses already in landed
  const profitPerTon = soldQty > 0 ? realizedProfit / soldQty : 0;

  return {
    contractId: input.contract.id,
    contractNumber: input.contract.number,
    supplierName: input.contract.supplierName,
    product: input.contract.product,
    unit: input.contract.unit || 'تن',
    purchaseValue,
    foreignExpenses,
    localExpenses,
    shortageCost,
    totalLandedCost,
    costPerTon,
    salesRevenue,
    avgSalePrice,
    soldQty,
    unsoldQty,
    grossProfit,
    netProfit,
    profitPerTon,
    realizedProfit,
    unrealizedInventoryValue,
    unrealizedMarketValue,
  };
}
