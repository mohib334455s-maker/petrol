'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import {
  SettingsCard,
  SettingsSaveBar,
  SettingsSection,
} from '@/components/settings/settings-kit';
import { Badge } from '@/components/ui/badge';
import { useI18n } from '@/lib/i18n/store';

const RULES = [
  { key: 'invoice_overdue', fa: 'سررسید بل', en: 'Invoice overdue', priority: 'warning', target: 'accountant' },
  { key: 'customer_overdue', fa: 'بدهی مشتری', en: 'Customer overdue', priority: 'warning', target: 'accountant' },
  { key: 'delayed_wagon', fa: 'واگن تأخیری', en: 'Delayed wagon', priority: 'warning', target: 'operations' },
  { key: 'low_stock', fa: 'موجودی کم', en: 'Low stock', priority: 'info', target: 'warehouse' },
  { key: 'backup_failed', fa: 'شکست Backup', en: 'Backup failed', priority: 'critical', target: 'admin' },
  { key: 'approval_pending', fa: 'تأیید معلق', en: 'Approval pending', priority: 'info', target: 'manager' },
  { key: 'reminder_due', fa: 'یادآوری', en: 'Reminder due', priority: 'info', target: 'user' },
  { key: 'large_payment', fa: 'پرداخت بزرگ', en: 'Large payment', priority: 'critical', target: 'manager' },
];

export default function NotificationsSettingsPage() {
  const { tx } = useI18n();
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    fetch('/api/admin/system?kind=settings')
      .then((r) => r.json())
      .then((d) => setPrefs(d.notificationPrefs ?? {}))
      .catch(() => undefined);
  }, []);

  const save = async () => {
    await fetch('/api/admin/system', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'settings', settings: { notificationPrefs: prefs } }),
    });
    setDirty(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('اعلان‌ها', 'Notifications')}
        description={tx(
          'Info / Warning / Critical — Backup failed همیشه Critical',
          'Info / Warning / Critical — backup failed is always Critical'
        )}
      />
      <SettingsSection title={tx('قوانین اعلان', 'Notification rules')}>
        <div className="space-y-2">
          {RULES.map((r) => (
            <SettingsCard
              key={r.key}
              title={tx(r.fa, r.en)}
              description={`→ ${r.target}`}
              scope="USER"
            >
              <div className="flex items-center justify-between gap-3">
                <Badge
                  variant={
                    r.priority === 'critical'
                      ? 'danger'
                      : r.priority === 'warning'
                        ? 'warning'
                        : 'info'
                  }
                >
                  {r.priority}
                </Badge>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={prefs[r.key] !== false}
                    disabled={r.key === 'backup_failed'}
                    onChange={(e) => {
                      setPrefs({ ...prefs, [r.key]: e.target.checked });
                      setDirty(true);
                    }}
                  />
                  {r.key === 'backup_failed'
                    ? tx('اجباری', 'Mandatory')
                    : tx('فعال', 'Enabled')}
                </label>
              </div>
            </SettingsCard>
          ))}
        </div>
      </SettingsSection>
      <SettingsSaveBar dirty={dirty} onSave={save} />
    </div>
  );
}
