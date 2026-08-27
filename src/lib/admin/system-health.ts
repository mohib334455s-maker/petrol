import { getAdminStore } from '@/lib/admin/file-store';
import { STORAGE_PROVIDERS } from '@/lib/admin/backup-service';

export async function getSystemHealth() {
  const store = await getAdminStore();
  const dbConnected = Boolean(process.env.DATABASE_URL);
  const lastBackup = store.backups.find((b) => b.status === 'success');
  const lastFailedBackup = store.backups.find((b) => b.status === 'failed');
  const failedJobs = store.jobs.filter((j) => j.status === 'failed').slice(0, 20);
  const pendingApprovals = store.approvals.filter((a) => a.status === 'pending_approval');
  const recentSecurity = store.audit
    .filter((a) =>
      ['backup.restore', 'recycle.permanent_delete', 'user.password_reset', 'currency.rate_change'].includes(
        a.action
      )
    )
    .slice(0, 15);

  const nextBackupHint = store.schedule.enabled
    ? store.schedule.frequency === 'hourly'
      ? `هر ${store.schedule.intervalHours ?? 6} ساعت`
      : store.schedule.frequency === 'daily'
        ? `روزانه ${store.schedule.runAtTime ?? '23:00'}`
        : 'هفتگی'
    : 'غیرفعال';

  return {
    database: { connected: dbConnected, label: dbConnected ? 'Connected' : 'Not configured (file store active)' },
    storage: {
      connected: STORAGE_PROVIDERS.server.implemented,
      provider: store.schedule.storageProvider,
      label: 'Server storage ready',
    },
    backup: {
      healthy: !lastFailedBackup || (lastBackup && lastBackup.createdAt > lastFailedBackup.createdAt),
      lastBackupAt: lastBackup?.createdAt ?? null,
      lastBackupCode: lastBackup?.code ?? null,
      nextBackup: nextBackupHint,
      scheduleEnabled: store.schedule.enabled,
    },
    sms: {
      configured: false,
      label: 'Provider not configured (architecture ready)',
    },
    marketApi: {
      configured: true,
      label: 'Market prices API available',
    },
    backgroundJobs: {
      failed: failedJobs.length,
      queued: store.jobs.filter((j) => j.status === 'queued' || j.status === 'running').length,
      recent: store.jobs.slice(0, 10),
    },
    pendingApprovals: pendingApprovals.length,
    activeUsersEstimate: 1,
    recentSecurityEvents: recentSecurity,
    notificationPrefs: store.notificationPrefs,
  };
}
