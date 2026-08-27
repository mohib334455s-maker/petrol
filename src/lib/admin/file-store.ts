import { promises as fs } from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import type {
  AdminAuditEvent,
  AdminNote,
  ApprovalRow,
  BackgroundJob,
  BackupRecord,
  BackupSchedule,
  CurrencyRateConfig,
  CurrencyRateHistoryRow,
  DocumentNumbering,
  RecycledItem,
  ReportTemplate,
  SmsMessage,
  SmsTemplate,
  SystemGeneralSettings,
} from '@/lib/admin/types';

const ROOT = path.join(process.cwd(), 'data', 'admin');
const BACKUPS_DIR = path.join(process.cwd(), 'data', 'backups');

type StoreShape = {
  schedule: BackupSchedule;
  backups: BackupRecord[];
  recycle: RecycledItem[];
  approvals: ApprovalRow[];
  notes: AdminNote[];
  sms: SmsMessage[];
  smsTemplates: SmsTemplate[];
  reportTemplates: ReportTemplate[];
  currencies: CurrencyRateConfig[];
  currencyHistory: CurrencyRateHistoryRow[];
  jobs: BackgroundJob[];
  settings: SystemGeneralSettings;
  numbering: DocumentNumbering[];
  audit: AdminAuditEvent[];
  notificationPrefs: Record<string, boolean>;
  userSecurity: Record<
    string,
    {
      email: string;
      mustChangePassword: boolean;
      failedLoginCount: number;
      lockedUntil?: string | null;
      lastLoginAt?: string | null;
      sessionsRevokedAt?: string | null;
    }
  >;
};

const DEFAULT_SCHEDULE: BackupSchedule = {
  enabled: false,
  frequency: 'daily',
  runAtTime: '23:00',
  intervalHours: 6,
  storageProvider: 'server',
  retentionDailyDays: 30,
  retentionWeeklyDays: 180,
  retentionMonthlyDays: 365,
  notes: '',
  updatedAt: new Date().toISOString(),
};

const DEFAULT_SETTINGS: SystemGeneralSettings = {
  baseCurrency: 'USD',
  calendar: 'jalali',
  language: 'fa',
  theme: 'light',
  timezone: 'Asia/Kabul',
  decimalPrecision: 2,
  numberFormat: 'fa',
};

const DEFAULT_CURRENCIES: CurrencyRateConfig[] = [
  {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    decimalPrecision: 2,
    isBaseCurrency: true,
    rateMode: 'fixed',
    fixedRate: 1,
    isActive: true,
  },
  {
    code: 'AED',
    name: 'UAE Dirham',
    symbol: 'د.إ',
    decimalPrecision: 2,
    isBaseCurrency: false,
    rateMode: 'fixed',
    fixedRate: 3.67,
    isActive: true,
  },
  {
    code: 'AFN',
    name: 'Afghani',
    symbol: '؋',
    decimalPrecision: 0,
    isBaseCurrency: false,
    rateMode: 'manual',
    fixedRate: null,
    isActive: true,
  },
];

const DEFAULT_SMS_TEMPLATES: SmsTemplate[] = [
  {
    id: 'tpl-debt',
    code: 'debt_reminder',
    name: 'یادآوری بدهی',
    body: 'مشتری گرامی، مانده حساب شما {amount} است. لطفاً تسویه نمایید.',
    isActive: true,
  },
  {
    id: 'tpl-receipt',
    code: 'payment_receipt',
    name: 'رسید پرداخت',
    body: 'پرداخت شما به مبلغ {amount} ثبت شد. شماره پیگیری: {ref}',
    isActive: true,
  },
  {
    id: 'tpl-delivery',
    code: 'delivery_notice',
    name: 'اطلاع تحویل',
    body: 'محموله {product} به مقدار {qty} تحویل شد.',
    isActive: true,
  },
  {
    id: 'tpl-due',
    code: 'due_reminder',
    name: 'یادآوری سررسید',
    body: 'سررسید سند {ref} در تاریخ {date} است.',
    isActive: true,
  },
  {
    id: 'tpl-custom',
    code: 'custom',
    name: 'پیام سفارشی',
    body: '',
    isActive: true,
  },
];

const DEFAULT_NUMBERING: DocumentNumbering[] = [
  { docType: 'contract', prefix: 'CT', includeCompany: true, includeYear: true, padLength: 4 },
  { docType: 'invoice', prefix: 'INV', includeCompany: true, includeYear: true, padLength: 4 },
  { docType: 'receipt', prefix: 'RCT', includeCompany: true, includeYear: true, padLength: 4 },
  { docType: 'payment', prefix: 'PAY', includeCompany: true, includeYear: true, padLength: 4 },
  { docType: 'sale', prefix: 'SAL', includeCompany: true, includeYear: true, padLength: 4 },
  { docType: 'delivery', prefix: 'DLV', includeCompany: true, includeYear: true, padLength: 4 },
  { docType: 'txn', prefix: 'TXN', includeCompany: true, includeYear: true, padLength: 4 },
];

function emptyStore(): StoreShape {
  return {
    schedule: { ...DEFAULT_SCHEDULE },
    backups: [],
    recycle: [],
    approvals: [],
    notes: [],
    sms: [],
    smsTemplates: [...DEFAULT_SMS_TEMPLATES],
    reportTemplates: [],
    currencies: [...DEFAULT_CURRENCIES],
    currencyHistory: [],
    jobs: [],
    settings: { ...DEFAULT_SETTINGS },
    numbering: [...DEFAULT_NUMBERING],
    audit: [],
    notificationPrefs: {
      invoice_overdue: true,
      customer_overdue: true,
      delayed_wagon: true,
      low_stock: true,
      backup_failed: true,
      approval_pending: true,
      reminder_due: true,
    },
    userSecurity: {},
  };
}

async function ensureDirs() {
  await fs.mkdir(ROOT, { recursive: true });
  await fs.mkdir(BACKUPS_DIR, { recursive: true });
}

const STORE_FILE = path.join(ROOT, 'store.json');

let writeChain: Promise<void> = Promise.resolve();

async function readStore(): Promise<StoreShape> {
  await ensureDirs();
  try {
    const raw = await fs.readFile(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreShape>;
    return { ...emptyStore(), ...parsed };
  } catch {
    const s = emptyStore();
    await fs.writeFile(STORE_FILE, JSON.stringify(s, null, 2), 'utf8');
    return s;
  }
}

async function writeStore(next: StoreShape) {
  await ensureDirs();
  const tmp = `${STORE_FILE}.${randomUUID()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(next, null, 2), 'utf8');
  await fs.rename(tmp, STORE_FILE);
}

export function mutateAdminStore<T>(fn: (store: StoreShape) => T | Promise<T>): Promise<T> {
  const run = writeChain.then(async () => {
    const store = await readStore();
    const result = await fn(store);
    await writeStore(store);
    return result;
  });
  writeChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export async function getAdminStore(): Promise<StoreShape> {
  return readStore();
}

export function newId(prefix = 'id') {
  return `${prefix}_${randomUUID().slice(0, 12)}`;
}

export { BACKUPS_DIR, ROOT as ADMIN_DATA_ROOT };

export function pushAudit(
  store: StoreShape,
  event: Omit<AdminAuditEvent, 'id' | 'createdAt'> & { createdAt?: string }
) {
  const row: AdminAuditEvent = {
    id: newId('aud'),
    createdAt: event.createdAt ?? new Date().toISOString(),
    ...event,
  };
  store.audit.unshift(row);
  if (store.audit.length > 5000) store.audit.length = 5000;
  return row;
}

/** Standalone audit write — do not call from inside mutateAdminStore. */
export async function appendAdminAudit(
  event: Omit<AdminAuditEvent, 'id' | 'createdAt'> & { createdAt?: string }
) {
  return mutateAdminStore((store) => pushAudit(store, event));
}
