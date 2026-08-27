/**
 * Settings Center tests — catalog search, scopes, approval rules, permissions.
 * Run: npm run test:settings
 */
import { searchSettings, SETTINGS_NAV, SETTINGS_CATEGORIES } from '../src/lib/settings/catalog';
import {
  DEFAULT_APPROVAL_RULES,
  resolveApprovalRule,
  DEFAULT_MODULE_SETTINGS,
} from '../src/lib/settings/module-config';
import { canPerformAction, requireActionPermission } from '../src/lib/action-permissions';
import { MATRIX_MODULES, ROLE_TEMPLATES } from '../src/lib/settings/permission-matrix';
import {
  createBackup,
  restoreBackup,
  listBackups,
} from '../src/lib/admin/backup-service';
import { softDelete, restoreRecycled, listRecycleBin } from '../src/lib/admin/recycle-service';
import { createApproval, decideApproval } from '../src/lib/admin/approval-service';
import { upsertCurrency, getDefaultRate } from '../src/lib/admin/currency-service';
import { saveReportTemplate, listReportTemplates } from '../src/lib/admin/misc-service';
import { getSystemHealth } from '../src/lib/admin/system-health';
import { ADMIN_DATA_ROOT, BACKUPS_DIR } from '../src/lib/admin/file-store';
import { promises as fs } from 'fs';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

async function reset() {
  await fs.rm(ADMIN_DATA_ROOT, { recursive: true, force: true });
  await fs.rm(BACKUPS_DIR, { recursive: true, force: true });
}

async function main() {
  console.log('test:settings…');

  // Catalog + search (تاریخ → calendar settings)
  assert(SETTINGS_CATEGORIES.length >= 8, 'categories');
  assert(SETTINGS_NAV.length >= 30, 'nav items');
  const dateHits = searchSettings('تاریخ');
  assert(
    dateHits.some((i) => i.id === 'calendar'),
    'search تاریخ should find calendar'
  );
  assert(
    dateHits.some((i) => i.keywords.some((k) => k.includes('تقویم') || k.includes('تاریخ'))),
    'calendar keywords'
  );
  const backupHits = searchSettings('Backup');
  assert(backupHits.some((i) => i.id === 'backup'), 'search Backup');

  // Scopes present
  assert(SETTINGS_NAV.some((i) => i.scope === 'SYSTEM'), 'SYSTEM scope');
  assert(SETTINGS_NAV.some((i) => i.scope === 'USER'), 'USER scope');
  assert(SETTINGS_NAV.some((i) => i.scope === 'COMPANY'), 'COMPANY scope');
  assert(SETTINGS_NAV.some((i) => i.scope === 'ROLE'), 'ROLE scope');

  // Approval rules
  const auto = resolveApprovalRule(DEFAULT_APPROVAL_RULES, 'expense', 100);
  assert(auto?.autoApprove === true, 'expense <500 auto');
  const mgr = resolveApprovalRule(DEFAULT_APPROVAL_RULES, 'expense', 1200);
  assert(mgr?.approverRole === 'manager', 'expense manager band');
  const adm = resolveApprovalRule(DEFAULT_APPROVAL_RULES, 'expense', 9000);
  assert(adm?.approverRole === 'admin', 'expense admin band');
  const two = resolveApprovalRule(DEFAULT_APPROVAL_RULES, 'supplier_payment', 150000);
  assert(two?.steps === 2, 'two-step large payment');

  // Module defaults
  assert(DEFAULT_MODULE_SETTINGS.inventory.costMethod === 'specific_lot', 'lot costing');
  assert(
    DEFAULT_MODULE_SETTINGS.customers.receivableRecognition === 'on_sales_invoice',
    'AR on invoice'
  );
  assert(DEFAULT_MODULE_SETTINGS.shortage.allowedShortagePct === 0.3, 'shortage %');

  // Permissions backend
  assert(canPerformAction('admin', 'backup.restore'), 'admin backup');
  assert(!canPerformAction('sales', 'backup.restore'), 'sales no backup restore');
  assert(!canPerformAction('viewer' as string, 'profit.view'), 'viewer no profit');
  let denied = false;
  try {
    requireActionPermission('sales', 'backup.restore');
  } catch {
    denied = true;
  }
  assert(denied, 'API-style deny');

  assert(ROLE_TEMPLATES.some((r) => r.id === 'cashier'), 'cashier template');
  assert(MATRIX_MODULES.length >= 5, 'matrix modules');

  await reset();

  // Backup/restore totals
  const payload = {
    state: {
      customers: [{ id: 1 }, { id: 2 }],
      contracts: [{ id: 1 }],
      suppliers: [],
      transactions: [{ id: 1 }],
      stockLots: [{ id: 1 }, { id: 2 }, { id: 3 }],
    },
  };
  const b = await createBackup({ payload, createdBy: 'test', notes: 'settings-test' });
  const changed = { state: { customers: [], contracts: [], suppliers: [], transactions: [], stockLots: [] } };
  const r = await restoreBackup({
    backupId: b.id,
    currentPayload: changed,
    restoredBy: 'test',
  });
  assert((r.payload as typeof payload).state.customers.length === 2, 'restore customers');
  assert(r.preview?.stockRecords === 3, 'preview stock');
  assert((await listBackups()).length >= 2, 'safety + original');

  // Recycle
  const rec = await softDelete({
    entityType: 'customer',
    entityId: '9',
    entityLabel: 'CUS-9',
    module: 'customers',
    snapshot: { id: 9, name: 'X' },
    deletedBy: 'test',
  });
  await restoreRecycled({ id: rec.id, restoredBy: 'admin' });
  assert((await listRecycleBin()).some((x) => x.id === rec.id && x.restoredAt), 'recycle restore');

  // Approval path
  const apr = await createApproval({
    kind: 'expense',
    entityType: 'expense',
    entityId: '1',
    entityName: 'EXP',
    amount: 200,
    notes: '',
    riskLevel: 'normal',
    requestedBy: 'u',
  });
  const decided = await decideApproval({
    id: apr.id,
    decision: 'approved',
    decidedBy: 'admin',
  });
  assert(decided.status === 'approved', 'approve path');

  const rej = await createApproval({
    kind: 'expense',
    entityType: 'expense',
    entityId: '2',
    entityName: 'EXP2',
    amount: 50,
    notes: '',
    riskLevel: 'normal',
    requestedBy: 'u',
  });
  assert(
    (await decideApproval({ id: rej.id, decision: 'rejected', decidedBy: 'admin' })).status ===
      'rejected',
    'reject path'
  );

  // Currency
  await upsertCurrency(
    {
      code: 'AED',
      name: 'Dirham',
      symbol: 'د.إ',
      decimalPrecision: 2,
      isBaseCurrency: false,
      rateMode: 'fixed',
      fixedRate: 3.67,
      isActive: true,
    },
    'admin'
  );
  assert((await getDefaultRate('AED')) === 3.67, 'AED fixed default');

  // Report template
  await saveReportTemplate(
    {
      code: 'cust-1',
      name: 'Customer mgmt',
      module: 'customer',
      columns: [{ key: 'name', label: 'Name' }],
      layout: {
        orientation: 'portrait',
        pageSize: 'A4',
        showHeader: true,
        showFooter: true,
        showLogo: true,
        showCompanyName: true,
        showTitle: true,
        showGeneratedDate: true,
        showPageNumber: true,
        showSignature: false,
        title: 'Customers',
      },
      style: { fontSize: 12, boldHeader: true, borders: true },
      isDefault: true,
    },
    'admin'
  );
  assert((await listReportTemplates()).some((t) => t.code === 'cust-1'), 'template saved');

  // Health
  const health = await getSystemHealth();
  assert(health.storage.connected, 'storage health');
  assert('backup' in health, 'backup health key');

  console.log('OK — settings catalog, permissions, approval rules, backup, recycle, currency, reports, health');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
