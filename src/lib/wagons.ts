import type { CompanyKey } from '@/lib/demo-data';
import {
  normalizeWagonStatus,
  type WagonStatus,
} from '@/lib/ops-lifecycle';
import { todayIso } from '@/lib/purchase-flow';

export type WagonTimelineEvent = {
  id: string;
  at: string; // ISO date
  status: WagonStatus;
  note?: string;
};

export type WagonEntity = {
  id: number;
  wagonNumber: string;
  contractId: number;
  contractNumber: string;
  partyId: number;
  partyNumber: string;
  supplierName: string;
  product: string;
  productCode: string;
  unit: string;
  company: CompanyKey;
  originCountry: string;
  originStation: string;
  border: string;
  loadedAt: string;
  departedAt: string;
  eta: string;
  arrivedAt: string;
  unloadedAt: string;
  originWeight: number;
  borderWeight: number;
  unloadedWeight: number;
  wasteWeight: number;
  currentLocation: string;
  status: WagonStatus;
  warehouseId?: number;
  warehouseName: string;
  freightCost: number;
  demurrageCost: number;
  extraFreight: number;
  documents: string;
  notes: string;
  timeline: WagonTimelineEvent[];
  createdAt: string;
  updatedAt: string;
};

export function emptyWagon(partial?: Partial<WagonEntity>): Omit<WagonEntity, 'id'> {
  const now = todayIso();
  return {
    wagonNumber: '',
    contractId: 0,
    contractNumber: '',
    partyId: 0,
    partyNumber: '',
    supplierName: '',
    product: '',
    productCode: '',
    unit: 'تن',
    company: 'arya',
    originCountry: '',
    originStation: '',
    border: '',
    loadedAt: '',
    departedAt: '',
    eta: '',
    arrivedAt: '',
    unloadedAt: '',
    originWeight: 0,
    borderWeight: 0,
    unloadedWeight: 0,
    wasteWeight: 0,
    currentLocation: '',
    status: 'planned',
    warehouseName: '',
    freightCost: 0,
    demurrageCost: 0,
    extraFreight: 0,
    documents: '',
    notes: '',
    timeline: [
      {
        id: `t-${Date.now()}`,
        at: now,
        status: 'planned',
        note: 'Created',
      },
    ],
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export function wagonShortage(w: Pick<WagonEntity, 'originWeight' | 'unloadedWeight'>) {
  return Math.max(0, (Number(w.originWeight) || 0) - (Number(w.unloadedWeight) || 0));
}

export function wagonShortagePct(w: Pick<WagonEntity, 'originWeight' | 'unloadedWeight'>) {
  const o = Number(w.originWeight) || 0;
  if (o <= 0) return 0;
  return (wagonShortage(w) / o) * 100;
}

export function wagonBorderShortage(w: Pick<WagonEntity, 'originWeight' | 'borderWeight'>) {
  const o = Number(w.originWeight) || 0;
  const b = Number(w.borderWeight) || 0;
  if (b <= 0) return 0;
  return Math.max(0, o - b);
}

export function wagonWarehouseLegShortage(
  w: Pick<WagonEntity, 'borderWeight' | 'originWeight' | 'unloadedWeight'>
) {
  const base = Number(w.borderWeight) > 0 ? Number(w.borderWeight) : Number(w.originWeight) || 0;
  return Math.max(0, base - (Number(w.unloadedWeight) || 0));
}

export function appendWagonTimeline(
  wagon: WagonEntity,
  status: WagonStatus,
  at = todayIso(),
  note?: string
): WagonEntity {
  return {
    ...wagon,
    status,
    updatedAt: at,
    timeline: [
      ...wagon.timeline,
      { id: `t-${Date.now()}-${status}`, at, status, note },
    ],
  };
}

export function applyEtaDelay(wagon: WagonEntity, today = todayIso()): WagonEntity {
  const status = normalizeWagonStatus(wagon.status);
  const open =
    status !== 'unloaded' &&
    status !== 'closed' &&
    status !== 'cancelled' &&
    status !== 'delayed';
  if (!open || !wagon.eta) return wagon;
  if (wagon.eta < today && !['arrived', 'waiting_unload', 'unloading'].includes(status)) {
    return appendWagonTimeline(wagon, 'delayed', today, 'ETA exceeded');
  }
  return wagon;
}

export type WagonDashboardStats = {
  inTransit: number;
  atBorder: number;
  atCustoms: number;
  released: number;
  waitingUnload: number;
  unloading: number;
  unloadedToday: number;
  delayed: number;
  weightInTransit: number;
};

export function computeWagonDashboard(
  wagons: WagonEntity[],
  today = todayIso()
): WagonDashboardStats {
  const stats: WagonDashboardStats = {
    inTransit: 0,
    atBorder: 0,
    atCustoms: 0,
    released: 0,
    waitingUnload: 0,
    unloading: 0,
    unloadedToday: 0,
    delayed: 0,
    weightInTransit: 0,
  };

  for (const raw of wagons) {
    const w = applyEtaDelay(raw, today);
    const s = normalizeWagonStatus(w.status);
    if (s === 'in_transit' || s === 'departed' || s === 'loaded') {
      stats.inTransit += 1;
      stats.weightInTransit += Number(w.originWeight) || 0;
    }
    if (s === 'at_border') stats.atBorder += 1;
    if (s === 'customs') stats.atCustoms += 1;
    if (s === 'released') stats.released += 1;
    if (s === 'waiting_unload' || s === 'arrived') stats.waitingUnload += 1;
    if (s === 'unloading') stats.unloading += 1;
    if (s === 'delayed') stats.delayed += 1;
    if ((s === 'unloaded' || s === 'closed') && w.unloadedAt === today) {
      stats.unloadedToday += 1;
    }
  }
  return stats;
}

export type PartyWagonSummary = {
  planned: number;
  arrived: number;
  unloaded: number;
  inTransit: number;
  atBorder: number;
  weightPlanned: number;
  weightArrived: number;
  weightUnloaded: number;
  weightInTransit: number;
  weightAtBorder: number;
};

export function summarizePartyWagons(wagons: WagonEntity[]): PartyWagonSummary {
  const out: PartyWagonSummary = {
    planned: 0,
    arrived: 0,
    unloaded: 0,
    inTransit: 0,
    atBorder: 0,
    weightPlanned: 0,
    weightArrived: 0,
    weightUnloaded: 0,
    weightInTransit: 0,
    weightAtBorder: 0,
  };
  for (const w of wagons) {
    const s = normalizeWagonStatus(w.status);
    const ow = Number(w.originWeight) || 0;
    out.planned += 1;
    out.weightPlanned += ow;
    if (['arrived', 'waiting_unload', 'unloading', 'unloaded', 'closed', 'released'].includes(s)) {
      out.arrived += 1;
      out.weightArrived += ow;
    }
    if (s === 'unloaded' || s === 'closed') {
      out.unloaded += 1;
      out.weightUnloaded += Number(w.unloadedWeight) || 0;
    }
    if (['in_transit', 'departed', 'loaded'].includes(s)) {
      out.inTransit += 1;
      out.weightInTransit += ow;
    }
    if (s === 'at_border' || s === 'customs') {
      out.atBorder += 1;
      out.weightAtBorder += ow;
    }
  }
  return out;
}
