import type { ContractRecord } from '@/lib/demo-data';
import type { WagonEntity } from '@/lib/wagons';
import { applyEtaDelay } from '@/lib/wagons';
import { normalizeWagonStatus } from '@/lib/ops-lifecycle';
import { todayIso } from '@/lib/purchase-flow';
import { DEFAULT_SHORTAGE_THRESHOLD_PCT, shortagePct } from '@/lib/ops-lifecycle';
import type { PurchaseInvoice } from '@/lib/purchase-flow';
import type { CustomerRecord } from '@/lib/demo-data';
import type { StockLot } from '@/lib/stock-lots';
import type { WarehouseEntity } from '@/lib/stock-lots';

export type SmartAlert = {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  fa: string;
  en: string;
  href?: string;
  entity?: string;
};

export function buildSmartAlerts(input: {
  contracts: ContractRecord[];
  wagons: WagonEntity[];
  invoices: PurchaseInvoice[];
  customers: CustomerRecord[];
  lots: StockLot[];
  warehouses: WarehouseEntity[];
  today?: string;
}): SmartAlert[] {
  const today = input.today || todayIso();
  const alerts: SmartAlert[] = [];

  for (const c of input.contracts) {
    const st = (c.status || '').toLowerCase();
    if (['completed', 'cancelled'].includes(st)) continue;
    const rem = Math.max(0, (c.totalQty || 0) - (c.arrived || 0));
    if (c.totalQty > 0 && rem / c.totalQty <= 0.15 && rem > 0) {
      alerts.push({
        id: `contract-near-${c.id}`,
        severity: 'info',
        fa: `قرارداد ${c.number} نزدیک تکمیل (${rem} باقی)`,
        en: `Contract ${c.number} near complete (${rem} left)`,
        href: `/dashboard/contracts/${c.id}`,
        entity: c.number,
      });
    }
  }

  for (const raw of input.wagons) {
    const w = applyEtaDelay(raw, today);
    const s = normalizeWagonStatus(w.status);
    if (s === 'delayed') {
      alerts.push({
        id: `wagon-eta-${w.id}`,
        severity: 'warning',
        fa: `واگن ${w.wagonNumber} از ETA گذشته`,
        en: `Wagon ${w.wagonNumber} past ETA`,
        href: `/dashboard/wagons/${w.id}`,
        entity: w.wagonNumber,
      });
    }
    if (s === 'at_border' || s === 'customs') {
      const days =
        w.arrivedAt && w.arrivedAt < today
          ? Math.max(1, Math.floor((Date.parse(today) - Date.parse(w.arrivedAt)) / 86400000))
          : 0;
      if (days >= 3) {
        alerts.push({
          id: `wagon-border-${w.id}`,
          severity: 'warning',
          fa: `واگن ${w.wagonNumber} بیش از ${days} روز در مرز/گمرک`,
          en: `Wagon ${w.wagonNumber} ${days}d at border/customs`,
          href: `/dashboard/wagons/${w.id}`,
          entity: w.wagonNumber,
        });
      }
    }
    if ((Number(w.unloadedWeight) || 0) > 0) {
      const pct = shortagePct(Number(w.originWeight) || 0, Number(w.unloadedWeight) || 0);
      if (pct > DEFAULT_SHORTAGE_THRESHOLD_PCT) {
        alerts.push({
          id: `shortage-${w.id}`,
          severity: 'critical',
          fa: `کسری زیاد واگن ${w.wagonNumber}: ${pct.toFixed(2)}٪`,
          en: `High shortage wagon ${w.wagonNumber}: ${pct.toFixed(2)}%`,
          href: `/dashboard/shortages`,
          entity: w.wagonNumber,
        });
      }
    }
  }

  for (const inv of input.invoices) {
    if (inv.status === 'cancelled' || inv.status === 'completed') continue;
    if (inv.balance > 0 && inv.dueDate && inv.dueDate < today) {
      alerts.push({
        id: `inv-overdue-${inv.id}`,
        severity: 'critical',
        fa: `فاکتور ${inv.code} سررسید گذشته — مانده ${inv.balance}`,
        en: `Invoice ${inv.code} overdue — balance ${inv.balance}`,
        href: `/dashboard/purchases/invoices`,
        entity: inv.code,
      });
    }
  }

  for (const c of input.customers) {
    const cash =
      c.companies.arya.cashBalance + c.companies.turkmen.cashBalance;
    if (cash < -1000) {
      alerts.push({
        id: `cust-debt-${c.id}`,
        severity: 'warning',
        fa: `بدهی مشتری ${c.name}`,
        en: `Customer debt ${c.name}`,
        href: `/dashboard/customers/${c.id}`,
        entity: c.name,
      });
    }
  }

  for (const lot of input.lots) {
    if (lot.status !== 'active') continue;
    const avail = Math.max(0, lot.qty - (lot.reserved || 0));
    if (avail > 0 && avail < 5) {
      alerts.push({
        id: `stock-low-${lot.id}`,
        severity: 'info',
        fa: `موجودی کم ${lot.productName} در ${lot.warehouseName}`,
        en: `Low stock ${lot.productName} at ${lot.warehouseName}`,
        href: `/dashboard/warehouses/${lot.warehouseId}`,
        entity: lot.productName,
      });
    }
  }

  for (const wh of input.warehouses) {
    if (!wh.capacity) continue;
    const used = input.lots
      .filter((l) => l.warehouseId === wh.id && l.status === 'active')
      .reduce((s, l) => s + l.qty, 0);
    if (used > wh.capacity * 0.95) {
      alerts.push({
        id: `wh-cap-${wh.id}`,
        severity: 'warning',
        fa: `ظرفیت ذخیره ${wh.name} نزدیک پر`,
        en: `Warehouse ${wh.name} near capacity`,
        href: `/dashboard/warehouses/${wh.id}`,
        entity: wh.name,
      });
    }
  }

  return alerts.slice(0, 40);
}
