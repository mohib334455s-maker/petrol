import type { CompanyKey } from '@/lib/demo-data';
import { todayIso } from '@/lib/purchase-flow';

export type TransferStatus = 'draft' | 'dispatched' | 'in_transit' | 'received' | 'cancelled';

export type WarehouseTransfer = {
  id: number;
  code: string;
  date: string;
  sourceWarehouseId: number;
  sourceWarehouseName: string;
  destWarehouseId: number;
  destWarehouseName: string;
  productCode: string;
  productName: string;
  unit: string;
  qty: number;
  stockLotId?: number;
  vehicle?: string;
  wagonNumber?: string;
  dispatchedBy?: string;
  receivedBy?: string;
  company: CompanyKey;
  status: TransferStatus;
  notes: string;
  dispatchedAt?: string;
  receivedAt?: string;
};

export function emptyTransfer(
  partial?: Partial<WarehouseTransfer>
): Omit<WarehouseTransfer, 'id'> {
  return {
    code: '',
    date: todayIso(),
    sourceWarehouseId: 0,
    sourceWarehouseName: '',
    destWarehouseId: 0,
    destWarehouseName: '',
    productCode: '',
    productName: '',
    unit: 'تن',
    qty: 0,
    company: 'arya',
    status: 'draft',
    notes: '',
    ...partial,
  };
}

export function canCompleteTransfer(status: TransferStatus) {
  return status === 'received';
}
