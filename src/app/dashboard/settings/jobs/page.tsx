'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { SettingsCard, SettingsSection } from '@/components/settings/settings-kit';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useI18n } from '@/lib/i18n/store';
import type { BackgroundJob } from '@/lib/admin/types';

export default function JobsPage() {
  const { tx } = useI18n();
  const [jobs, setJobs] = useState<BackgroundJob[]>([]);

  const load = () =>
    fetch('/api/admin/system?kind=jobs')
      .then((r) => r.json())
      .then((d) => setJobs(d.jobs ?? []));

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('Background Jobs', 'Background jobs')}
        description={tx('Backup، Reports، SMS، Reminders — با Retry', 'Backup, reports, SMS, reminders — with retry')}
        actions={
          <Button size="sm" variant="outline" onClick={() => load()}>
            Refresh
          </Button>
        }
      />
      <SettingsSection title={tx('Jobs اخیر', 'Recent jobs')}>
        <div className="space-y-2">
          {jobs.map((j) => (
            <SettingsCard
              key={j.id}
              title={`${j.jobType} · ${j.id}`}
              description={j.errorMessage || j.createdAt}
              scope="SYSTEM"
            >
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    j.status === 'success'
                      ? 'success'
                      : j.status === 'failed'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {j.status}
                </Badge>
                {j.status === 'failed' ? (
                  <Button size="sm" variant="outline">
                    Retry
                  </Button>
                ) : null}
              </div>
            </SettingsCard>
          ))}
          {!jobs.length ? (
            <p className="text-sm text-[var(--text-muted)]">{tx('Jobی نیست', 'No jobs')}</p>
          ) : null}
        </div>
      </SettingsSection>
    </div>
  );
}
