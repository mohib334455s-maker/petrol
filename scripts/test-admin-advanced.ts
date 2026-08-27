/**
 * Smoke tests for Advanced Administration services (file-backed store).
 * Run: npx tsx scripts/test-admin-advanced.ts
 */
import { promises as fs } from 'fs';
import path from 'path';
import {
  createBackup,
  getBackupSchedule,
  listBackups,
  restoreBackup,
  updateBackupSchedule,
} from '../src/lib/admin/backup-service';
import {
  listRecycleBin,
  permanentDelete,
  restoreRecycled,
  softDelete,
} from '../src/lib/admin/recycle-service';
import {
  bulkApprove,
  createApproval,
  decideApproval,
  listApprovals,
} from '../src/lib/admin/approval-service';
import { getDefaultRate, listCurrencies, upsertCurrency } from '../src/lib/admin/currency-service';
import { listAudit, saveReportTemplate } from '../src/lib/admin/misc-service';
import { ADMIN_DATA_ROOT, BACKUPS_DIR } from '../src/lib/admin/file-store';

async function resetStore() {
  await fs.rm(ADMIN_DATA_ROOT, { recursive: true, force: true });
  await fs.rm(BACKUPS_DIR, { recursive: true, force: true });
}

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

async function main() {
  console.log('Admin advanced tests…');
  await resetStore();

  // Backup
  await updateBackupSchedule(
    { enabled: true, frequency: 'daily', runAtTime: '23:00', retentionDailyDays: 30 },
    'tester'
  );
  const schedule = await getBackupSchedule();
  assert(schedule.enabled && schedule.runAtTime === '23:00', 'schedule not saved');

  const payload = {
    state: {
      customers: [{ id: 1 }],
      suppliers: [{ id: 1 }, { id: 2 }],
      contracts: [{ id: 1 }],
      transactions: [{ id: 1 }, { id: 2 }, { id: 3 }],
      stockLots: [{ id: 1 }],
    },
  };
  const b1 = await createBackup({
    payload,
    kind: 'manual',
    notes: 'test',
    createdBy: 'tester',
  });
  assert(b1.status === 'success' && b1.preview?.customers === 1, 'backup create failed');
  const listed = await listBackups();
  assert(listed.length >= 1, 'backup list empty');

  const restored = await restoreBackup({
    backupId: b1.id,
    currentPayload: { state: { customers: [] } },
    restoredBy: 'tester',
  });
  assert(restored.safetyBackup.status === 'success', 'safety backup missing');
  assert(restored.integrity.ok, 'integrity failed');
  assert((restored.payload as typeof payload).state.customers.length === 1, 'restore payload wrong');

  // Recycle
  const rec = await softDelete({
    entityType: 'customer',
    entityId: '1',
    entityLabel: 'CUS-0001',
    module: 'customers',
    snapshot: { id: 1, name: 'Test' },
    deletedBy: 'tester',
    reason: 'test delete',
  });
  let bin = await listRecycleBin();
  assert(bin.some((x) => x.id === rec.id), 'recycle missing');
  const rr = await restoreRecycled({ id: rec.id, restoredBy: 'admin' });
  assert(rr.item.restoredAt, 'recycle restore failed');

  const rec2 = await softDelete({
    entityType: 'customer',
    entityId: '2',
    entityLabel: 'CUS-0002',
    module: 'customers',
    snapshot: { id: 2 },
    deletedBy: 'tester',
  });
  await permanentDelete({ id: rec2.id, deletedBy: 'admin' });
  bin = await listRecycleBin();
  assert(!bin.some((x) => x.id === rec2.id && !x.permanentlyDeleted), 'permanent delete failed');

  try {
    await softDelete({
      entityType: 'payment',
      entityId: '9',
      entityLabel: 'PAY',
      module: 'finance',
      snapshot: {},
      deletedBy: 'tester',
      status: 'posted',
    });
    throw new Error('posted payment should not soft-delete');
  } catch (e) {
    assert(e instanceof Error && e.message.includes('Reverse'), 'financial guard failed');
  }

  // Approval
  const apr = await createApproval({
    kind: 'payment',
    entityType: 'payment',
    entityId: '1',
    entityName: 'PAY-1',
    amount: 100,
    currency: 'USD',
    notes: 'ok',
    riskLevel: 'normal',
    requestedBy: 'user1',
  });
  await decideApproval({ id: apr.id, decision: 'approved', decidedBy: 'admin' });
  const pending = await listApprovals('pending_approval');
  assert(!pending.some((p) => p.id === apr.id), 'approval still pending');

  const a1 = await createApproval({
    kind: 'expense',
    entityType: 'expense',
    entityId: '2',
    entityName: 'EXP-2',
    amount: 50,
    notes: '',
    riskLevel: 'normal',
    requestedBy: 'u',
  });
  const a2 = await createApproval({
    kind: 'payment',
    entityType: 'payment',
    entityId: '3',
    entityName: 'BIG',
    amount: 200_000,
    notes: '',
    riskLevel: 'critical',
    requestedBy: 'u',
  });
  const bulk = await bulkApprove({ ids: [a1.id, a2.id], decidedBy: 'admin' });
  assert(bulk.find((x) => x.id === a1.id)?.ok === true, 'bulk normal failed');
  assert(bulk.find((x) => x.id === a2.id)?.ok === false, 'critical should block bulk');

  // Currency
  await upsertCurrency(
    {
      code: 'AED',
      name: 'UAE Dirham',
      symbol: 'د.إ',
      decimalPrecision: 2,
      isBaseCurrency: false,
      rateMode: 'fixed',
      fixedRate: 3.68,
      isActive: true,
    },
    'admin'
  );
  const rate = await getDefaultRate('AED');
  assert(rate === 3.68, 'default rate wrong');
  const { history } = await listCurrencies();
  assert(history.length >= 1, 'rate history missing');

  // Report template
  const tpl = await saveReportTemplate(
    {
      code: 'customer-mgmt',
      name: 'گزارش مشتری — مدیریت',
      module: 'customer',
      columns: [
        { key: 'name', label: 'Name' },
        { key: 'phone', label: 'Phone' },
      ],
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
  assert(tpl.isDefault, 'template default failed');

  const audit = await listAudit({});
  assert(audit.some((a) => a.action === 'backup.create'), 'audit backup missing');
  assert(audit.some((a) => a.action === 'currency.rate_change' || a.action === 'currency.upsert'), 'audit currency missing');
  assert(audit.some((a) => a.action === 'user.password_reset') === false, 'unexpected pwd audit');

  // password reset audit via store push is API-only; skip

  console.log('OK — backup, recycle, approval, currency, report, audit');
  console.log('Store:', path.relative(process.cwd(), ADMIN_DATA_ROOT));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
