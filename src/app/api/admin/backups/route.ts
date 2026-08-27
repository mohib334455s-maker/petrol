import { NextRequest, NextResponse } from 'next/server';
import { localizedJsonError, LocalizedApiError } from '@/lib/i18n/api-errors';
import { requireApiUser } from '@/lib/server/api-helpers';
import { requireActionPermission } from '@/lib/action-permissions';
import {
  createBackup,
  getBackupSchedule,
  listBackups,
  restoreBackup,
  updateBackupSchedule,
  isScheduledBackupDue,
} from '@/lib/admin/backup-service';

function userName(user: { fullName?: string; email?: string; username?: string }) {
  return user.fullName || user.email || user.username || 'user';
}

export async function GET(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    requireActionPermission(user.role, 'backup.view');
    const { searchParams } = new URL(request.url);
    if (searchParams.get('schedule') === '1') {
      return NextResponse.json({ schedule: await getBackupSchedule(), due: await isScheduledBackupDue() });
    }
    return NextResponse.json({
      backups: await listBackups(),
      schedule: await getBackupSchedule(),
    });
  } catch (err) {
    return localizedJsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireApiUser(request);
    const body = (await request.json()) as {
      action?: 'create' | 'schedule' | 'restore' | 'run_due';
      payload?: unknown;
      notes?: string;
      kind?: 'manual' | 'scheduled' | 'pre_restore';
      schedule?: Record<string, unknown>;
      backupId?: string;
      currentPayload?: unknown;
      storageProvider?: 'server' | 's3' | 'gdrive' | 'remote';
    };

    if (body.action === 'schedule') {
      requireActionPermission(user.role, 'system_settings.manage');
      const schedule = await updateBackupSchedule(body.schedule ?? {}, userName(user));
      return NextResponse.json({ schedule });
    }

    if (body.action === 'restore') {
      requireActionPermission(user.role, 'backup.restore');
      if (!body.backupId) {
        throw new LocalizedApiError(500, {
          code: 'BACKUP_ID_REQUIRED',
          messageFa: 'backupId الزامی است',
          messageEn: 'backupId is required',
        });
      }
      const result = await restoreBackup({
        backupId: body.backupId,
        currentPayload: body.currentPayload ?? {},
        restoredBy: userName(user),
      });
      return NextResponse.json(result);
    }

    if (body.action === 'run_due') {
      requireActionPermission(user.role, 'backup.create');
      const due = await isScheduledBackupDue();
      if (!due) return NextResponse.json({ skipped: true });
      const record = await createBackup({
        payload: body.payload ?? {},
        kind: 'scheduled',
        notes: 'Scheduled backup',
        createdBy: 'scheduler',
        storageProvider: body.storageProvider,
      });
      return NextResponse.json({ record });
    }

    requireActionPermission(user.role, 'backup.create');
    const record = await createBackup({
      payload: body.payload ?? {},
      kind: body.kind ?? 'manual',
      notes: body.notes,
      createdBy: userName(user),
      storageProvider: body.storageProvider,
    });
    return NextResponse.json({ record });
  } catch (err) {
    return localizedJsonError(err);
  }
}
