/**
 * Module / company configuration defaults (server-syncable via admin store).
 */
export type CostMethod = 'fifo' | 'weighted_average' | 'specific_lot';
export type AllocationMode = 'oldest_first' | 'manual' | 'selected_contract';
export type PostingMode = 'auto' | 'pending_approval';

export type ModuleSettingsBundle = {
  contracts: {
    defaultCurrency: string;
    approvalRequired: boolean;
    defaultWarehouseCode: string;
    autoNumbering: boolean;
    printTemplateId: string;
    reportTemplateId: string;
    requiredFields: string[];
  };
  parties: {
    quantityTolerancePct: number;
    shortageThresholdPct: number;
    approvalRequired: boolean;
    defaultStatus: string;
    requiredFields: string[];
  };
  wagons: {
    workflow: string[];
    blockInvalidTransitions: boolean;
  };
  shortage: {
    allowedShortagePct: number;
    overThresholdAction: 'warning' | 'approval';
  };
  customers: {
    defaultCreditLimit: number;
    receivableRecognition: 'on_sale_confirmation' | 'on_sales_invoice';
    agingBuckets: number[];
    approvalOverCredit: boolean;
  };
  suppliers: {
    paymentAllocationMode: AllocationMode;
  };
  inventory: {
    costMethod: CostMethod;
    enforceCapacity: boolean;
  };
  accounting: {
    fiscalYearStartMonth: number;
    baseCurrency: string;
    roundingPrecision: number;
    autoPostEnabled: boolean;
  };
  posting: {
    customerReceipt: PostingMode;
    expense: PostingMode;
    supplierPayment: PostingMode;
    stockAdjustment: PostingMode;
  };
  market: {
    commodities: string[];
    updateIntervalSec: number;
    hideWhenOffline: boolean;
  };
  dashboard: {
    showBanks: boolean;
    showAlerts: boolean;
    showMarket: boolean;
  };
};

export const DEFAULT_MODULE_SETTINGS: ModuleSettingsBundle = {
  contracts: {
    defaultCurrency: 'USD',
    approvalRequired: false,
    defaultWarehouseCode: '',
    autoNumbering: true,
    printTemplateId: '',
    reportTemplateId: '',
    requiredFields: ['code', 'party', 'product', 'qty'],
  },
  parties: {
    quantityTolerancePct: 0.5,
    shortageThresholdPct: 0.3,
    approvalRequired: false,
    defaultStatus: 'active',
    requiredFields: ['code', 'name'],
  },
  wagons: {
    workflow: ['planned', 'loaded', 'transit', 'border', 'unload'],
    blockInvalidTransitions: true,
  },
  shortage: {
    allowedShortagePct: 0.3,
    overThresholdAction: 'warning',
  },
  customers: {
    defaultCreditLimit: 0,
    receivableRecognition: 'on_sales_invoice',
    agingBuckets: [30, 60, 90, 120],
    approvalOverCredit: false,
  },
  suppliers: {
    paymentAllocationMode: 'oldest_first',
  },
  inventory: {
    costMethod: 'specific_lot',
    enforceCapacity: true,
  },
  accounting: {
    fiscalYearStartMonth: 1,
    baseCurrency: 'USD',
    roundingPrecision: 2,
    autoPostEnabled: true,
  },
  posting: {
    customerReceipt: 'auto',
    expense: 'pending_approval',
    supplierPayment: 'pending_approval',
    stockAdjustment: 'pending_approval',
  },
  market: {
    commodities: ['gold', 'oil', 'natural_gas'],
    updateIntervalSec: 300,
    hideWhenOffline: true,
  },
  dashboard: {
    showBanks: true,
    showAlerts: true,
    showMarket: true,
  },
};

export type ApprovalRule = {
  id: string;
  name: string;
  entityKind: string;
  minAmount: number;
  maxAmount: number | null;
  currency: string;
  approverRole: string;
  steps: number;
  autoApprove: boolean;
  enabled: boolean;
};

export const DEFAULT_APPROVAL_RULES: ApprovalRule[] = [
  {
    id: 'exp-auto',
    name: 'Expense auto < 500',
    entityKind: 'expense',
    minAmount: 0,
    maxAmount: 500,
    currency: 'USD',
    approverRole: 'auto',
    steps: 0,
    autoApprove: true,
    enabled: true,
  },
  {
    id: 'exp-mgr',
    name: 'Expense Manager 500–5000',
    entityKind: 'expense',
    minAmount: 500,
    maxAmount: 5000,
    currency: 'USD',
    approverRole: 'manager',
    steps: 1,
    autoApprove: false,
    enabled: true,
  },
  {
    id: 'exp-admin',
    name: 'Expense Admin > 5000',
    entityKind: 'expense',
    minAmount: 5000,
    maxAmount: null,
    currency: 'USD',
    approverRole: 'admin',
    steps: 1,
    autoApprove: false,
    enabled: true,
  },
  {
    id: 'pay-two-step',
    name: 'Supplier payment > 100000 two-step',
    entityKind: 'supplier_payment',
    minAmount: 100000,
    maxAmount: null,
    currency: 'USD',
    approverRole: 'admin',
    steps: 2,
    autoApprove: false,
    enabled: true,
  },
];

export function resolveApprovalRule(
  rules: ApprovalRule[],
  entityKind: string,
  amount: number,
  currency = 'USD'
): ApprovalRule | null {
  const matched = rules
    .filter(
      (r) =>
        r.enabled &&
        r.entityKind === entityKind &&
        r.currency === currency &&
        amount >= r.minAmount &&
        (r.maxAmount == null || amount < r.maxAmount)
    )
    .sort((a, b) => b.minAmount - a.minAmount);
  return matched[0] ?? null;
}
