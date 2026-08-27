'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DatabaseBackup,
  HardDrive,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
} from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { AutoGrowTextarea } from '@/components/shared/auto-grow-textarea';
import { useI18n } from '@/lib/i18n/store';
import { useAuthStore } from '@/lib/auth-store';
import { canPerformAction } from '@/lib/action-permissions';
import {
  applyClientBackupPayload,
  collectClientBackupPayload,
} from '@/lib/admin/client-backup';
import type { BackupRecord, BackupSchedule } from '@/lib/admin/types';

function fmtSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export default function BackupSettingsPage() {
  const { tx } = useI18n();
  const role = useAuthStore((s) => s.role);
  const canCreate = canPerformAction(role, 'backup.create');
  const canRestore = canPerformAction(role, 'backup.restore');

  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [schedule, setSchedule] = useState<BackupSchedule | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [restoreId, setRestoreId] = useState<string | null>(null);
  const [preview, setPreview] = useState<BackupRecord['preview'] | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/backups');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'error');
    setBackups(data.backups ?? []);
    setSchedule(data.schedule);
  }, []);

  useEffect(() => {
    // Initial server synchronization hydrates backups and their schedule.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch((e) => setMsg(e.message));
  }, [load]);

  const createBackup = async () => {
    if (!canCreate) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          payload: collectClientBackupPayload(),
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Backup failed');
      setMsg(tx('پشتیبان با موفقیت ایجاد شد', 'Backup created successfully'));
      setNotes('');
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveSchedule = async () => {
    if (!schedule) return;
    setBusy(true);
    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'schedule', schedule }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'error');
      setSchedule(data.schedule);
      setMsg(tx('زمان‌بندی ذخیره شد', 'Schedule saved'));
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'error');
    } finally {
      setBusy(false);
    }
  };

  const doRestore = async (id: string) => {
    if (!canRestore) return;
    const row = backups.find((b) => b.id === id);
    if (
      !window.confirm(
        tx(
          `هشدار جدی: بازگردانی Backup ${row?.code} وضعیت فعلی را جایگزین می‌کند. قبل از Restore یک Backup ایمنی گرفته می‌شود. ادامه؟`,
          `Critical: Restoring ${row?.code} will replace current data. A safety backup will be taken first. Continue?`
        )
      )
    ) {
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'restore',
          backupId: id,
          currentPayload: collectClientBackupPayload(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Restore failed');
      applyClientBackupPayload(data.payload);
      setMsg(
        tx(
          `بازگردانی انجام شد. Backup ایمنی: ${data.safetyBackup?.code}. صفحه را تازه کنید.`,
          `Restored. Safety backup: ${data.safetyBackup?.code}. Please reload.`
        )
      );
      await load();
      setRestoreId(null);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('پشتیبان‌گیری و بازیابی', 'Backup & Restore')}
        description={tx(
          'Backup دستی و زمان‌بندی‌شده، Retention، محل ذخیره، و Restore ایمن با Audit',
          'Manual/scheduled backups, retention, storage providers, and safe restore with audit'
        )}
      />

      {msg ? (
        <div className="rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent)]">
          {msg}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="space-y-4 p-5">
            <div className="flex items-center gap-2">
              <DatabaseBackup className="h-5 w-5 text-[var(--accent)]" />
              <h2 className="font-bold text-[var(--text-primary)]">{tx('Backup دستی', 'Manual backup')}</h2>
            </div>
            <div>
              <Label>{tx('توضیحات', 'Notes')}</Label>
              <AutoGrowTextarea value={notes} onChange={setNotes} minRows={2} />
            </div>
            <Button disabled={!canCreate || busy} onClick={createBackup}>
              <Save className="me-1 h-4 w-4" />
              {tx('تهیه Backup', 'Create backup')}
            </Button>
          </CardContent>
        </Card>

        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-indigo-700" />
              <h2 className="font-bold text-[var(--text-primary)]">{tx('زمان‌بندی Backup', 'Backup schedule')}</h2>
            </div>
            {schedule ? (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={schedule.enabled}
                    onChange={(e) => setSchedule({ ...schedule, enabled: e.target.checked })}
                  />
                  {tx('Backup خودکار فعال', 'Enable automatic backup')}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>{tx('دوره', 'Frequency')}</Label>
                    <Select
                      value={schedule.frequency}
                      onChange={(e) =>
                        setSchedule({
                          ...schedule,
                          frequency: e.target.value as BackupSchedule['frequency'],
                        })
                      }
                    >
                      <option value="hourly">{tx('هر چند ساعت', 'Every N hours')}</option>
                      <option value="daily">{tx('روزانه', 'Daily')}</option>
                      <option value="weekly">{tx('هفتگی', 'Weekly')}</option>
                    </Select>
                  </div>
                  {schedule.frequency === 'hourly' ? (
                    <div>
                      <Label>{tx('هر چند ساعت', 'Interval (hours)')}</Label>
                      <Input
                        type="number"
                        value={schedule.intervalHours ?? 6}
                        onChange={(e) =>
                          setSchedule({ ...schedule, intervalHours: Number(e.target.value) })
                        }
                      />
                    </div>
                  ) : (
                    <div>
                      <Label>{tx('ساعت', 'Time')}</Label>
                      <Input
                        type="time"
                        value={schedule.runAtTime ?? '23:00'}
                        onChange={(e) => setSchedule({ ...schedule, runAtTime: e.target.value })}
                      />
                    </div>
                  )}
                  <div>
                    <Label>{tx('محل ذخیره', 'Storage')}</Label>
                    <Select
                      value={schedule.storageProvider}
                      onChange={(e) =>
                        setSchedule({
                          ...schedule,
                          storageProvider: e.target.value as BackupSchedule['storageProvider'],
                        })
                      }
                    >
                      <option value="server">{tx('ذخیره سرور', 'Server storage')}</option>
                      <option value="s3">{tx('S3 (به‌زودی)', 'S3 (soon)')}</option>
                      <option value="gdrive">{tx('Google Drive (به‌زودی)', 'Google Drive (soon)')}</option>
                      <option value="remote">{tx('راه دور (به‌زودی)', 'Remote (soon)')}</option>
                    </Select>
                  </div>
                  <div>
                    <Label>{tx('نگهداری روزانه (روز)', 'Daily retention (days)')}</Label>
                    <Input
                      type="number"
                      value={schedule.retentionDailyDays}
                      onChange={(e) =>
                        setSchedule({ ...schedule, retentionDailyDays: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <Label>{tx('نگهداری هفتگی (روز)', 'Weekly retention (days)')}</Label>
                    <Input
                      type="number"
                      value={schedule.retentionWeeklyDays}
                      onChange={(e) =>
                        setSchedule({ ...schedule, retentionWeeklyDays: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>
                <Button variant="outline" disabled={busy} onClick={saveSchedule}>
                  <Play className="me-1 h-4 w-4" />
                  {tx('ذخیره زمان‌بندی', 'Save schedule')}
                </Button>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="h-5 w-5 text-[var(--text-secondary)]" />
              <h2 className="font-bold text-[var(--text-primary)]">{tx('Backupهای قبلی', 'Previous backups')}</h2>
            </div>
            <Button variant="ghost" size="sm" onClick={() => load()}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b text-start text-xs text-[var(--text-muted)]">
                  <th className="py-2 pe-3">{tx('کد', 'Code')}</th>
                  <th className="py-2 pe-3">{tx('تاریخ', 'Date')}</th>
                  <th className="py-2 pe-3">{tx('نوع', 'Kind')}</th>
                  <th className="py-2 pe-3">{tx('وضعیت', 'Status')}</th>
                  <th className="py-2 pe-3">{tx('حجم', 'Size')}</th>
                  <th className="py-2 pe-3">{tx('محل', 'Storage')}</th>
                  <th className="py-2 pe-3">{tx('ایجادکننده', 'Created by')}</th>
                  <th className="py-2 pe-3">{tx('توضیحات', 'Notes')}</th>
                  <th className="py-2">{tx('عملیات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {backups.map((b) => (
                  <tr key={b.id} className="border-b border-[var(--border-subtle)]">
                    <td className="py-2 pe-3 font-mono text-xs">{b.code}</td>
                    <td className="py-2 pe-3 whitespace-nowrap">
                      {new Date(b.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 pe-3">{b.kind}</td>
                    <td className="py-2 pe-3">
                      <Badge
                        variant="muted"
                        className={
                          b.status === 'success'
                            ? 'bg-emerald-100 text-emerald-800'
                            : b.status === 'failed'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                        }
                      >
                        {b.status === 'success' ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> success
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" /> {b.status}
                          </span>
                        )}
                      </Badge>
                    </td>
                    <td className="py-2 pe-3">{fmtSize(b.sizeBytes)}</td>
                    <td className="py-2 pe-3">{b.storageProvider}</td>
                    <td className="py-2 pe-3">{b.createdBy}</td>
                    <td className="py-2 pe-3 max-w-[160px] truncate">{b.notes || b.errorMessage}</td>
                    <td className="py-2">
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={b.status !== 'success'}
                          onClick={() => {
                            setRestoreId(b.id);
                            setPreview(b.preview ?? null);
                          }}
                        >
                          {tx('پیش‌نمایش', 'Preview')}
                        </Button>
                        <Button
                          size="sm"
                          disabled={!canRestore || b.status !== 'success' || busy}
                          onClick={() => doRestore(b.id)}
                        >
                          <RotateCcw className="me-1 h-3 w-3" />
                          {tx('بازگردانی', 'Restore')}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!backups.length ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-[var(--text-muted)]">
                      {tx('هنوز Backupی ثبت نشده', 'No backups yet')}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {restoreId && preview ? (
        <Card className="border-amber-200 bg-amber-50/50 shadow-none">
          <CardContent className="space-y-3 p-5">
            <h3 className="font-bold text-amber-900">{tx('پیش‌نمایش Restore', 'Restore preview')}</h3>
            <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-5">
              <div>Customers: {preview.customers}</div>
              <div>Suppliers: {preview.suppliers}</div>
              <div>Contracts: {preview.contracts}</div>
              <div>Transactions: {preview.transactions}</div>
              <div>Stock: {preview.stockRecords}</div>
            </div>
            <Button disabled={busy || !canRestore} onClick={() => doRestore(restoreId)}>
              {tx('تأیید بازگردانی', 'Confirm restore')}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
