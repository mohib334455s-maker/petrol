import { promises as fs } from 'fs';
import path from 'path';
import {
  appendAdminAudit,
  BACKUPS_DIR,
  getAdminStore,
  mutateAdminStore,
  newId,
  pushAudit,
} from '@/lib/admin/file-store';
import type {
  BackupPreview,
  BackupRecord,
  BackupSchedule,
  StorageProviderId,
} from '@/lib/admin/types';

export type StorageProvider = {
  id: StorageProviderId;
  label: string;
  implemented: boolean;
  write(code: string, payload: Buffer | string): Promise<string>;
  read(storagePath: string): Promise<Buffer>;
};

const serverProvider: StorageProvider = {
  id: 'server',
  label: 'Server storage',
  implemented: true,
  async write(code, payload) {
    const file = path.join(BACKUPS_DIR, `${code}.json`);
    await fs.mkdir(BACKUPS_DIR, { recursive: true });
    await fs.writeFile(file, typeof payload === 'string' ? payload : payload, 'utf8');
    return file;
  },
  async read(storagePath) {
    return fs.readFile(storagePath);
  },
};

/** Extensible providers — only server is implemented in this phase. */
export const STORAGE_PROVIDERS: Record<StorageProviderId, StorageProvider> = {
  server: serverProvider,
  s3: {
    id: 's3',
    label: 'S3-compatible',
    implemented: false,
    async write() {
      throw new Error('S3 storage هنوز پیکربندی نشده است');
    },
    async read() {
      throw new Error('S3 storage هنوز پیکربندی نشده است');
    },
  },
  gdrive: {
    id: 'gdrive',
    label: 'Google Drive',
    implemented: false,
    async write() {
      throw new Error('Google Drive هنوز پیکربندی نشده است');
    },
    async read() {
      throw new Error('Google Drive هنوز پیکربندی نشده است');
    },
  },
  remote: {
    id: 'remote',
    label: 'Remote backup server',
    implemented: false,
    async write() {
      throw new Error('Remote backup هنوز پیکربندی نشده است');
    },
    async read() {
      throw new Error('Remote backup هنوز پیکربندی نشده است');
    },
  },
};

function buildPreview(payload: unknown): BackupPreview {
  const p = (payload ?? {}) as Record<string, unknown>;
  const state = (p.state ?? p) as Record<string, unknown>;
  const arr = (key: string) => (Array.isArray(state[key]) ? state[key].length : 0);
  return {
    customers: arr('customers'),
    suppliers: arr('suppliers'),
    contracts: arr('contracts'),
    transactions: arr('transactions') || arr('businessTransactions'),
    stockRecords: arr('stockLots') || arr('lots') || arr('warehouseStock'),
    capturedAt: new Date().toISOString(),
  };
}

function retentionDaysFor(kind: BackupRecord['kind'], schedule: BackupSchedule) {
  if (kind === 'scheduled') {
    if (schedule.frequency === 'weekly') return schedule.retentionWeeklyDays;
    return schedule.retentionDailyDays;
  }
  return schedule.retentionDailyDays;
}

async function applyRetention(store: Awaited<ReturnType<typeof getAdminStore>>) {
  const now = Date.now();
  const keep: BackupRecord[] = [];
  for (const b of store.backups) {
    const days = retentionDaysFor(b.kind, store.schedule);
    const ageDays = (now - new Date(b.createdAt).getTime()) / (1000 * 60 * 60 * 24);
    if (ageDays <= days || b.kind === 'pre_restore') {
      keep.push(b);
    } else if (b.storagePath) {
      try {
        await fs.unlink(b.storagePath);
      } catch {
        /* ignore */
      }
    }
  }
  store.backups = keep;
}

export async function getBackupSchedule() {
  const store = await getAdminStore();
  return store.schedule;
}

export async function updateBackupSchedule(
  patch: Partial<BackupSchedule>,
  userName: string
) {
  return mutateAdminStore((store) => {
    store.schedule = {
      ...store.schedule,
      ...patch,
      updatedBy: userName,
      updatedAt: new Date().toISOString(),
    };
    pushAudit(store, {
      userName,
      action: 'backup.schedule.update',
      entityType: 'backup_schedule',
      entityName: 'Backup schedule',
      newValue: store.schedule,
    });
    return store.schedule;
  });
}

export async function listBackups() {
  const store = await getAdminStore();
  return store.backups;
}

export async function createBackup(input: {
  payload: unknown;
  kind?: BackupRecord['kind'];
  notes?: string;
  createdBy: string;
  companyKey?: string;
  storageProvider?: StorageProviderId;
}) {
  const code = `BKP-${new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)}-${newId('').slice(0, 6)}`;
  const providerId = input.storageProvider ?? 'server';
  const provider = STORAGE_PROVIDERS[providerId];
  if (!provider.implemented) {
    throw new Error(`Storage provider «${providerId}» هنوز فعال نیست`);
  }

  const jobId = newId('job');
  await mutateAdminStore((store) => {
    store.jobs.unshift({
      id: jobId,
      jobType: 'backup',
      status: 'running',
      createdBy: input.createdBy,
      startedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      payload: { code, kind: input.kind ?? 'manual' },
    });
  });

  try {
    const body = JSON.stringify(
      {
        version: 1,
        code,
        createdAt: new Date().toISOString(),
        createdBy: input.createdBy,
        payload: input.payload,
      },
      null,
      2
    );
    const storagePath = await provider.write(code, body);
    const preview = buildPreview(input.payload);
    const record: BackupRecord = {
      id: newId('bkp'),
      code,
      kind: input.kind ?? 'manual',
      status: 'success',
      storageProvider: providerId,
      storagePath,
      sizeBytes: Buffer.byteLength(body, 'utf8'),
      createdBy: input.createdBy,
      notes: input.notes ?? '',
      preview,
      companyKey: input.companyKey,
      createdAt: new Date().toISOString(),
    };

    await mutateAdminStore(async (store) => {
      store.backups.unshift(record);
      const job = store.jobs.find((j) => j.id === jobId);
      if (job) {
        job.status = 'success';
        job.finishedAt = new Date().toISOString();
        job.result = { backupId: record.id, code };
      }
      pushAudit(store, {
        userName: input.createdBy,
        action: 'backup.create',
        entityType: 'backup',
        entityId: record.id,
        entityName: code,
        newValue: { code, sizeBytes: record.sizeBytes, kind: record.kind },
      });
      await applyRetention(store);
    });

    return record;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Backup failed';
    await mutateAdminStore((store) => {
      const job = store.jobs.find((j) => j.id === jobId);
      if (job) {
        job.status = 'failed';
        job.errorMessage = message;
        job.finishedAt = new Date().toISOString();
      }
      store.backups.unshift({
        id: newId('bkp'),
        code,
        kind: input.kind ?? 'manual',
        status: 'failed',
        storageProvider: providerId,
        storagePath: '',
        sizeBytes: 0,
        createdBy: input.createdBy,
        notes: input.notes ?? '',
        errorMessage: message,
        companyKey: input.companyKey,
        createdAt: new Date().toISOString(),
      });
      pushAudit(store, {
        userName: input.createdBy,
        action: 'backup.failed',
        entityType: 'backup',
        entityName: code,
        reason: message,
      });
    });
    throw err;
  }
}

export async function readBackupPayload(backupId: string) {
  const store = await getAdminStore();
  const row = store.backups.find((b) => b.id === backupId || b.code === backupId);
  if (!row) throw new Error('Backup یافت نشد');
  if (row.status !== 'success') throw new Error('این Backup قابل بازیابی نیست');
  const provider = STORAGE_PROVIDERS[row.storageProvider];
  const buf = await provider.read(row.storagePath);
  const parsed = JSON.parse(buf.toString('utf8')) as { payload: unknown; preview?: BackupPreview };
  return { record: row, payload: parsed.payload, preview: row.preview ?? parsed.preview };
}

export async function restoreBackup(input: {
  backupId: string;
  currentPayload: unknown;
  restoredBy: string;
}) {
  const { record, payload, preview } = await readBackupPayload(input.backupId);

  const safety = await createBackup({
    payload: input.currentPayload,
    kind: 'pre_restore',
    notes: `Safety backup before restore of ${record.code}`,
    createdBy: input.restoredBy,
  });

  const integrity = {
    ok: true,
    checks: [
      { name: 'payload_present', ok: payload != null },
      { name: 'preview_present', ok: preview != null },
      { name: 'safety_backup', ok: safety.status === 'success' },
    ],
  };
  integrity.ok = integrity.checks.every((c) => c.ok);

  await appendAdminAudit({
    userName: input.restoredBy,
    action: 'backup.restore',
    entityType: 'backup',
    entityId: record.id,
    entityName: record.code,
    oldValue: { safetyBackup: safety.code },
    newValue: { restoredFrom: record.code, preview, integrity },
    reason: 'Admin restore',
  });

  return {
    restoredFrom: record,
    safetyBackup: safety,
    payload,
    preview,
    integrity,
  };
}

/** Evaluate whether a scheduled backup is due (server-side scheduler hook). */
export async function isScheduledBackupDue(now = new Date()) {
  const schedule = await getBackupSchedule();
  if (!schedule.enabled) return false;
  const store = await getAdminStore();
  const last = store.backups.find((b) => b.kind === 'scheduled' && b.status === 'success');
  if (!last) return true;

  const lastAt = new Date(last.createdAt).getTime();
  if (schedule.frequency === 'hourly') {
    const hours = schedule.intervalHours ?? 6;
    return now.getTime() - lastAt >= hours * 60 * 60 * 1000;
  }
  if (schedule.frequency === 'daily') {
    const [hh, mm] = (schedule.runAtTime ?? '23:00').split(':').map(Number);
    const due = new Date(now);
    due.setHours(hh || 23, mm || 0, 0, 0);
    return now >= due && now.getTime() - lastAt >= 20 * 60 * 60 * 1000;
  }
  if (schedule.frequency === 'weekly') {
    const weekday = schedule.weekday ?? 0;
    return now.getDay() === weekday && now.getTime() - lastAt >= 6 * 24 * 60 * 60 * 1000;
  }
  return false;
}
