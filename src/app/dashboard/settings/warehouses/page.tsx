'use client';

import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { SettingsCard, SettingsSection } from '@/components/settings/settings-kit';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/store';
import { useOpsStore } from '@/lib/ops-store';

export default function WarehousesSettingsPage() {
  const { tx } = useI18n();
  const warehouses = useOpsStore((s) => s.warehouseEntities);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('انبارها و تانک‌ها', 'Warehouses & tanks')}
        description={tx(
          'Capacity و Type — کنترل ظرفیت هنگام Unload با Permission Override',
          'Capacity and type — enforced on unload with permission override'
        )}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/warehouses">{tx('مدیریت عملیاتی', 'Operations')}</Link>
          </Button>
        }
      />
      <SettingsSection title={tx('فهرست', 'List')}>
        <div className="grid gap-3 md:grid-cols-2">
          {warehouses.map((w) => (
            <SettingsCard
              key={w.id}
              title={w.name}
              description={`${w.location || '—'} · ${w.type} · ${w.company}`}
              scope="COMPANY"
            >
              <p className="text-xs text-[var(--text-muted)]">
                {tx('ظرفیت', 'Capacity')}: {w.capacity} {w.capacityUnit ?? ''}
              </p>
            </SettingsCard>
          ))}
          {!warehouses.length ? (
            <p className="text-sm text-[var(--text-muted)]">
              {tx('هنوز انباری نیست — از صفحه انبارها بسازید', 'No warehouses yet — create from Warehouses page')}
            </p>
          ) : null}
        </div>
      </SettingsSection>
    </div>
  );
}
