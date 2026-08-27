import type { ContractRecord } from '@/lib/demo-data';
import type { ContractPayment } from '@/lib/contract-payments';
import { contractValue } from '@/lib/contract-payments';
import { normalizeParty, type PartyEntity, type StockLot } from '@/lib/stock-lots';
import type { WagonEntity } from '@/lib/wagons';
import { normalizeWagonStatus } from '@/lib/ops-lifecycle';
import type { ExpenseEntry } from '@/lib/expense-ledger';

export type ContractLiveMetrics = {
  contractQty: number;
  allocatedToParties: number;
  remainingContract: number;
  arrived: number;
  unloaded: number;
  availableStock: number;
  sold: number;
  shortage: number;
  waste: number;
  partyCount: number;
  wagonCount: number;
  paidAmount: number;
  contractVal: number;
  balance: number;
  purchaseCost: number;
  allocatedExpenses: number;
  landedCost: number;
  costPerTon: number;
};

function partyQty(raw: Record<string, unknown>, key: string): number {
  const v = raw[key];
  if (typeof v === 'number') return v;
  if (v && typeof v === 'object' && 'qty' in (v as object)) {
    return Number((v as { qty: number }).qty) || 0;
  }
  const nested = Number(raw[`${key}Qty`]) || 0;
  return nested;
}

export function computeContractMetrics(input: {
  contract: ContractRecord;
  parties: Record<string, unknown>[];
  wagons: WagonEntity[];
  lots: StockLot[];
  payments: ContractPayment[];
  expenses?: ExpenseEntry[];
}): ContractLiveMetrics {
  const { contract } = input;
  const contractQty = Number(contract.totalQty) || 0;
  const parties = input.parties.filter((p) => Number(p.contractId) === contract.id);
  const wagons = input.wagons.filter((w) => w.contractId === contract.id);
  const lots = input.lots.filter((l) => l.contractId === contract.id);

  const allocatedToParties = parties.reduce((s, p) => {
    const planned = Number(p.plannedQty) || partyQty(p, 'qty') || 0;
    return s + planned;
  }, 0);

  const arrivedFromWagons = wagons
    .filter((w) => {
      const s = normalizeWagonStatus(w.status);
      return [
        'arrived',
        'waiting_unload',
        'unloading',
        'unloaded',
        'closed',
        'released',
      ].includes(s);
    })
    .reduce((s, w) => s + (Number(w.originWeight) || 0), 0);

  const arrivedFromParties = parties.reduce((s, p) => s + partyQty(p, 'arrived'), 0);
  const arrived = Math.max(arrivedFromWagons, arrivedFromParties);

  const unloadedFromWagons = wagons
    .filter((w) => {
      const s = normalizeWagonStatus(w.status);
      return s === 'unloaded' || s === 'closed';
    })
    .reduce((s, w) => s + (Number(w.unloadedWeight) || 0), 0);
  const unloadedFromParties = parties.reduce((s, p) => s + partyQty(p, 'unloaded'), 0);
  const unloaded = Math.max(unloadedFromWagons, unloadedFromParties);

  const availableStock = lots
    .filter((l) => l.status === 'active')
    .reduce((s, l) => s + Math.max(0, l.qty - (l.reserved || 0)), 0);

  const soldFromLots = lots.reduce(
    (s, l) => s + Math.max(0, (l.qtyOriginal || 0) - (l.qty || 0) + (l.soldQty || 0)),
    0
  );
  const soldFromParties = parties.reduce((s, p) => s + partyQty(p, 'sold'), 0);
  // prefer explicit soldQty on lots if present
  const soldExplicit = lots.reduce((s, l) => s + (Number(l.soldQty) || 0), 0);
  const sold =
    soldExplicit > 0
      ? soldExplicit
      : Math.max(soldFromLots, soldFromParties, unloaded - availableStock > 0 ? unloaded - availableStock : 0);

  const shortage = wagons.reduce(
    (s, w) =>
      s +
      Math.max(0, (Number(w.originWeight) || 0) - (Number(w.unloadedWeight) || 0)),
    0
  );
  const waste = wagons.reduce((s, w) => s + (Number(w.wasteWeight) || 0), 0);

  const paidAmount =
    input.payments
      .filter((p) => p.contractId === contract.id)
      .reduce((s, p) => s + (Number(p.amount) || 0), 0) || Number(contract.paidAmount) || 0;

  const contractVal = contractValue(contract.totalQty, contract.pricePerUnit);
  const purchaseCost = contractVal;
  const allocatedExpenses = (input.expenses ?? [])
    .filter((e) => e.contractId === contract.id)
    .reduce((s, e) => s + (Number(e.taken) || 0) + (Number(e.given) || 0), 0);
  const freightOnWagons = wagons.reduce(
    (s, w) =>
      s +
      (Number(w.freightCost) || 0) +
      (Number(w.demurrageCost) || 0) +
      (Number(w.extraFreight) || 0),
    0
  );
  const landedCost = purchaseCost + allocatedExpenses + freightOnWagons;
  const netSellable = Math.max(0.0001, unloaded - waste);
  const costPerTon = landedCost / netSellable;

  return {
    contractQty,
    allocatedToParties,
    remainingContract: Math.max(0, contractQty - allocatedToParties),
    arrived,
    unloaded,
    availableStock,
    sold: Math.max(0, sold),
    shortage,
    waste,
    partyCount: parties.length,
    wagonCount: wagons.length,
    paidAmount,
    contractVal,
    balance: contractVal - paidAmount,
    purchaseCost,
    allocatedExpenses: allocatedExpenses + freightOnWagons,
    landedCost,
    costPerTon,
  };
}

export function computePartyMetrics(input: {
  party: PartyEntity | Record<string, unknown>;
  wagons: WagonEntity[];
  lots: StockLot[];
}) {
  const party =
    'plannedQty' in input.party && typeof (input.party as PartyEntity).arrived === 'object'
      ? (input.party as PartyEntity)
      : normalizeParty(input.party as Record<string, unknown>);

  const wagons = input.wagons.filter((w) => w.partyId === party.id);
  const lots = input.lots.filter((l) => l.partyId === party.id);

  const originLoaded = wagons
    .filter((w) => normalizeWagonStatus(w.status) !== 'planned')
    .reduce((s, w) => s + (Number(w.originWeight) || 0), 0);

  const arrived = wagons
    .filter((w) =>
      ['arrived', 'waiting_unload', 'unloading', 'unloaded', 'closed', 'released'].includes(
        normalizeWagonStatus(w.status)
      )
    )
    .reduce((s, w) => s + (Number(w.originWeight) || 0), 0);

  const unloaded = wagons
    .filter((w) => {
      const s = normalizeWagonStatus(w.status);
      return s === 'unloaded' || s === 'closed';
    })
    .reduce((s, w) => s + (Number(w.unloadedWeight) || 0), 0);

  const shortage = wagons.reduce(
    (s, w) =>
      s + Math.max(0, (Number(w.originWeight) || 0) - (Number(w.unloadedWeight) || 0)),
    0
  );
  const waste = wagons.reduce((s, w) => s + (Number(w.wasteWeight) || 0), 0);
  const stockQty = lots
    .filter((l) => l.status === 'active')
    .reduce((s, l) => s + Math.max(0, l.qty), 0);
  const soldQty = lots.reduce((s, l) => s + (Number(l.soldQty) || 0), 0);
  const sellable = Math.max(0, unloaded - shortage - waste - soldQty);

  return {
    plannedQty: party.plannedQty || party.arrived.qty || 0,
    plannedWagons: party.plannedWagons || wagons.length,
    originLoaded,
    arrived: Math.max(arrived, party.arrived.qty),
    unloaded: Math.max(unloaded, party.unloaded.qty),
    shortage: Math.max(shortage, party.shortage.qty),
    waste: Math.max(waste, party.waste.qty),
    sellable: Math.max(sellable, party.sellable.qty),
    sold: Math.max(soldQty, party.sold.qty),
    stockQty,
    wagonCount: wagons.length,
  };
}

export type ContractListKpis = {
  activeValue: number;
  inTransitQty: number;
  arrivedQty: number;
  remainingQty: number;
  supplierDebt: number;
  nearComplete: number;
};

export function computeContractsKpis(
  contracts: ContractRecord[],
  metricsById: Map<number, ContractLiveMetrics>
): ContractListKpis {
  let activeValue = 0;
  let inTransitQty = 0;
  let arrivedQty = 0;
  let remainingQty = 0;
  let supplierDebt = 0;
  let nearComplete = 0;

  for (const c of contracts) {
    const m = metricsById.get(c.id);
    if (!m) continue;
    const status = (c.status || 'active').toLowerCase();
    if (!['completed', 'cancelled'].includes(status)) {
      activeValue += m.contractVal;
      supplierDebt += Math.max(0, m.balance);
      remainingQty += m.remainingContract;
      arrivedQty += m.arrived;
      inTransitQty += Math.max(0, m.allocatedToParties - m.arrived);
      if (m.contractQty > 0 && m.arrived / m.contractQty >= 0.85 && m.arrived < m.contractQty) {
        nearComplete += 1;
      }
    }
  }

  return {
    activeValue,
    inTransitQty,
    arrivedQty,
    remainingQty,
    supplierDebt,
    nearComplete,
  };
}
