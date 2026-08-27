import { emptyGoods, type CompanyKey, type CustomerRecord, type SupplierRecord } from '@/lib/demo-data';
import type { WarehouseEntity } from '@/lib/stock-lots';
import type { CrudRow } from '@/components/shared/crud-page';
import type { OpsRow } from '@/lib/ops-store';

export function pgCustomerToRecord(row: Record<string, unknown>): CustomerRecord {
  return {
    id: Number(row.id),
    code: String(row.code || ''),
    name: String(row.name || ''),
    phone: String(row.phone || ''),
    address: String(row.address || ''),
    creditLimit: Number(row.creditLimit || 0),
    status: row.status === 'warning' ? 'warning' : 'active',
    lastTxn: '—',
    companies: {
      arya: { cashBalance: 0, goods: emptyGoods() },
      turkmen: { cashBalance: 0, goods: emptyGoods() },
    },
  };
}

export function pgSupplierToRecord(row: Record<string, unknown>): SupplierRecord {
  return {
    id: Number(row.id),
    code: String(row.code || ''),
    name: String(row.name || ''),
    phone: String(row.phone || ''),
    country: String(row.country || ''),
    cashBalance: 0,
    goods: emptyGoods(),
    lastTxn: '—',
  };
}

export function pgWarehouseToEntity(
  row: Record<string, unknown>,
  companyKey: CompanyKey
): WarehouseEntity {
  return {
    id: Number(row.id),
    name: String(row.name || ''),
    location: String(row.location || ''),
    port: String(row.location || ''),
    company: companyKey,
    type: String(row.type || 'warehouse'),
    capacity: Number(row.capacity || 0),
    capacityUnit: String(row.unit || 'ton'),
    notes: String(row.notes || ''),
  };
}

export function pgBankToOpsRow(row: Record<string, unknown>, companyKey: CompanyKey): OpsRow {
  return {
    id: Number(row.id),
    company: companyKey,
    code: String(row.code || ''),
    name: String(row.name || ''),
    currency: String(row.currency || 'USD'),
    balance: Number(row.balance || 0),
    status: row.isActive === false ? 'inactive' : 'active',
  };
}

export function pgExchangeHouseToOpsRow(row: Record<string, unknown>): OpsRow {
  return {
    id: Number(row.id),
    code: String(row.code || ''),
    name: String(row.name || ''),
    phone: String(row.phone || ''),
    location: String(row.location || ''),
    kind: String(row.kind || 'exchanger'),
    status: row.isActive === false ? 'inactive' : 'active',
  };
}

export function pgProductToCrudRow(row: Record<string, unknown>): CrudRow {
  return {
    id: Number(row.id),
    code: String(row.code || ''),
    name: String(row.name || ''),
    category: String(row.category || ''),
    unit: String(row.unit || 'ton'),
    status: row.isActive === false ? 'inactive' : 'active',
    description: String(row.description || ''),
  };
}
