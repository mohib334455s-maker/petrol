export type StorageProviderId = 'server' | 's3' | 'gdrive' | 'remote';

export type BackupFrequency = 'hourly' | 'daily' | 'weekly';

export type BackupRecord = {
  id: string;
  code: string;
  kind: 'manual' | 'scheduled' | 'pre_restore';
  status: 'success' | 'failed' | 'running';
  storageProvider: StorageProviderId;
  storagePath: string;
  sizeBytes: number;
  createdBy: string;
  notes: string;
  preview?: BackupPreview;
  errorMessage?: string;
  companyKey?: string;
  createdAt: string;
};

export type BackupPreview = {
  customers: number;
  suppliers: number;
  contracts: number;
  transactions: number;
  stockRecords: number;
  capturedAt: string;
};

export type BackupSchedule = {
  enabled: boolean;
  frequency: BackupFrequency;
  intervalHours?: number;
  runAtTime?: string;
  weekday?: number;
  storageProvider: StorageProviderId;
  retentionDailyDays: number;
  retentionWeeklyDays: number;
  retentionMonthlyDays: number;
  notes: string;
  updatedBy?: string;
  updatedAt: string;
};

export type RecycledItem = {
  id: string;
  entityType: string;
  entityId: string;
  entityLabel: string;
  module: string;
  companyKey?: string;
  snapshot: unknown;
  deletedBy: string;
  deletedAt: string;
  reason: string;
  permanentlyDeleted: boolean;
  restoredAt?: string;
  restoredBy?: string;
};

export type ApprovalRow = {
  id: string;
  kind: string;
  entityType: string;
  entityId: string;
  entityName: string;
  amount?: number;
  currency?: string;
  companyKey?: string;
  reference?: string;
  notes: string;
  riskLevel: 'normal' | 'high' | 'critical';
  riskWarning?: string;
  requestedBy: string;
  requestedAt: string;
  status: 'pending_approval' | 'approved' | 'rejected' | 'returned';
  decidedBy?: string;
  decidedAt?: string;
  decisionNotes?: string;
};

export type AdminNote = {
  id: string;
  title: string;
  body: string;
  noteType: 'personal' | 'team' | 'reminder' | 'related';
  relatedEntityType?: string;
  relatedEntityId?: string;
  companyKey?: string;
  pinned: boolean;
  reminderAt?: string;
  reminderSent: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type SmsMessage = {
  id: string;
  recipientType: string;
  recipientName?: string;
  phone: string;
  message: string;
  templateCode?: string;
  status: 'queued' | 'sent' | 'failed';
  providerResponse?: string;
  sentBy: string;
  companyKey?: string;
  createdAt: string;
};

export type SmsTemplate = {
  id: string;
  code: string;
  name: string;
  body: string;
  isActive: boolean;
};

export type ReportTemplate = {
  id: string;
  code: string;
  name: string;
  module: string;
  columns: Array<{ key: string; label: string; width?: number; align?: 'left' | 'center' | 'right' }>;
  layout: {
    orientation: 'portrait' | 'landscape';
    pageSize: 'A4' | 'Letter';
    showHeader: boolean;
    showFooter: boolean;
    showLogo: boolean;
    showCompanyName: boolean;
    showTitle: boolean;
    showGeneratedDate: boolean;
    showPageNumber: boolean;
    showSignature: boolean;
    title: string;
  };
  style: {
    fontSize: number;
    boldHeader: boolean;
    borders: boolean;
  };
  isDefault: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type CurrencyRateConfig = {
  code: string;
  name: string;
  symbol: string;
  decimalPrecision: number;
  isBaseCurrency: boolean;
  rateMode: 'manual' | 'fixed' | 'live';
  fixedRate: number | null;
  isActive: boolean;
};

export type CurrencyRateHistoryRow = {
  id: string;
  currencyCode: string;
  oldRate: number | null;
  newRate: number;
  changedBy: string;
  notes?: string;
  createdAt: string;
};

export type BackgroundJob = {
  id: string;
  jobType: 'backup' | 'report' | 'sms' | 'reminder';
  status: 'queued' | 'running' | 'success' | 'failed';
  payload?: unknown;
  result?: unknown;
  errorMessage?: string;
  createdBy?: string;
  startedAt?: string;
  finishedAt?: string;
  createdAt: string;
};

export type SystemGeneralSettings = {
  baseCurrency: string;
  calendar: 'jalali' | 'gregorian';
  language: 'fa' | 'en';
  theme: 'light' | 'dark' | 'system';
  timezone: string;
  decimalPrecision: number;
  numberFormat: 'fa' | 'en';
  defaultWarehouseCode?: string;
  defaultCashAccount?: string;
  defaultBank?: string;
};

export type DocumentNumbering = {
  docType: string;
  prefix: string;
  includeCompany: boolean;
  includeYear: boolean;
  padLength: number;
};

export type AdminAuditEvent = {
  id: string;
  userName: string;
  action: string;
  entityType: string;
  entityId?: string;
  entityName?: string;
  oldValue?: unknown;
  newValue?: unknown;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
  companyKey?: string;
  transactionId?: string;
  createdAt: string;
};
