'use client';

import { useEffect, useState } from 'react';
import { Activity, Database, HardDrive, ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useI18n } from '@/lib/i18n/store';

type Health = Awaited<ReturnType<typeof import('@/lib/admin/system-health').getSystemHealth>>;

export default function SystemHealthPage() {
  const { tx } = useI18n();
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    fetch('/api/admin/system?kind=health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => undefined);
  }, []);

  if (!health) {
    return <div className="p-8 text-sm text-[var(--text-muted)]">{tx('در حال بارگذاری…', 'Loading…')}</div>;
  }

  const tiles = [
    { icon: Database, label: 'Database', value: health.database.label, ok: health.database.connected },
    { icon: HardDrive, label: 'Storage', value: health.storage.label, ok: health.storage.connected },
    {
      icon: Activity,
      label: 'Backup',
      value: health.backup.healthy ? 'Healthy' : 'Attention',
      ok: health.backup.healthy,
    },
    { icon: ShieldAlert, label: 'SMS', value: health.sms.label, ok: health.sms.configured },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('سلامت سیستم', 'System health')}
        description={tx(
          'وضعیت دیتابیس، Backup، Jobs، تأییدهای معلق و رویدادهای امنیتی',
          'DB, backup, jobs, pending approvals and security events'
        )}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label} className="border-[var(--border)] shadow-none">
            <CardContent className="p-4">
              <div className="mb-2 flex items-center gap-2 text-[var(--text-muted)]">
                <t.icon className="h-4 w-4" />
                <span className="text-xs font-semibold">{t.label}</span>
              </div>
              <p className="text-sm font-bold text-[var(--text-primary)]">{t.value}</p>
              <Badge
                variant="muted"
                className={t.ok ? 'mt-2 bg-emerald-100 text-emerald-800' : 'mt-2 bg-amber-100 text-amber-800'}
              >
                {t.ok ? 'OK' : 'Check'}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="space-y-2 p-5 text-sm">
            <p className="font-bold">{tx('Backup', 'Backup')}</p>
            <p>
              {tx('آخرین', 'Last')}: {health.backup.lastBackupCode ?? '—'}
            </p>
            <p className="text-xs text-[var(--text-muted)]">{health.backup.lastBackupAt}</p>
            <p>
              {tx('بعدی', 'Next')}: {health.backup.nextBackup}
            </p>
          </CardContent>
        </Card>
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="space-y-2 p-5 text-sm">
            <p className="font-bold">{tx('Jobs ناموفق', 'Failed jobs')}</p>
            <p className="text-2xl font-bold text-rose-700">{health.backgroundJobs.failed}</p>
            <p>
              {tx('در صف', 'Queued')}: {health.backgroundJobs.queued}
            </p>
            <p>
              {tx('تأیید معلق', 'Pending approvals')}: {health.pendingApprovals}
            </p>
          </CardContent>
        </Card>
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="space-y-2 p-5 text-sm">
            <p className="font-bold">{tx('رویدادهای امنیتی اخیر', 'Recent security events')}</p>
            {health.recentSecurityEvents.slice(0, 6).map((e) => (
              <div key={e.id} className="border-b border-[var(--border-subtle)] py-1 text-xs">
                <span className="font-mono">{e.action}</span> — {e.userName}
              </div>
            ))}
            {!health.recentSecurityEvents.length ? (
              <p className="text-[var(--text-muted)]">{tx('موردی نیست', 'None')}</p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
