'use client';

import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/lib/i18n/store';
import type { AdminAuditEvent } from '@/lib/admin/types';

export default function UserActivityPage() {
  const { tx } = useI18n();
  const [rows, setRows] = useState<AdminAuditEvent[]>([]);
  const [filters, setFilters] = useState({
    user: '',
    module: '',
    action: '',
    company: '',
    entity: '',
    transactionId: '',
    from: '',
    to: '',
  });
  const [detail, setDetail] = useState<AdminAuditEvent | null>(null);

  const load = useCallback(async () => {
    const q = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) q.set(k, v);
    });
    const res = await fetch(`/api/admin/activity?${q}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'error');
    setRows(data.data ?? []);
  }, [filters]);

  useEffect(() => {
    // Synchronize the table with server results whenever the filter set changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch(() => undefined);
  }, [load]);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('فعالیت کاربران', 'User activity')}
        description={tx(
          'لاگ اقدامات کاربران با Old/New Value برای تغییرات حساس — جدا از اعلان‌ها',
          'User action log with old/new values for sensitive edits — separate from notifications'
        )}
      />

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="grid gap-3 p-5 md:grid-cols-4">
          {(
            [
              ['user', tx('کاربر', 'User')],
              ['module', tx('بخش', 'Module')],
              ['action', tx('عملیات', 'Action')],
              ['company', tx('شرکت', 'Company')],
              ['entity', tx('موجودیت', 'Entity')],
              ['transactionId', 'TXN'],
              ['from', tx('از تاریخ', 'From')],
              ['to', tx('تا تاریخ', 'To')],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <Label>{label}</Label>
              <Input
                value={filters[key]}
                onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
                placeholder={key.includes('from') || key.includes('to') ? 'YYYY-MM-DD' : ''}
              />
            </div>
          ))}
          <div className="flex items-end">
            <Button onClick={() => load()}>{tx('اعمال فیلتر', 'Apply filters')}</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="overflow-x-auto p-5">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b text-xs text-[var(--text-muted)]">
                <th className="py-2 pe-3 text-start">{tx('زمان', 'Time')}</th>
                <th className="py-2 pe-3 text-start">{tx('کاربر', 'User')}</th>
                <th className="py-2 pe-3 text-start">{tx('عملیات', 'Action')}</th>
                <th className="py-2 pe-3 text-start">{tx('موجودیت', 'Entity')}</th>
                <th className="py-2 pe-3 text-start">{tx('مرجع', 'Reference')}</th>
                <th className="py-2 pe-3 text-start">{tx('شرکت', 'Company')}</th>
                <th className="py-2 text-start">IP</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className="cursor-pointer border-b border-[var(--border-subtle)] hover:bg-[var(--surface-secondary)]"
                  onClick={() => setDetail(r)}
                >
                  <td className="py-2 pe-3 whitespace-nowrap">
                    {new Date(r.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2 pe-3">{r.userName}</td>
                  <td className="py-2 pe-3 font-mono text-xs">{r.action}</td>
                  <td className="py-2 pe-3">{r.entityType}</td>
                  <td className="py-2 pe-3">{r.entityName || r.entityId}</td>
                  <td className="py-2 pe-3">{r.companyKey ?? '—'}</td>
                  <td className="py-2 font-mono text-xs">{r.ipAddress ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {detail ? (
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="space-y-3 p-5">
            <p className="font-bold">
              {detail.userName} — {detail.action} — {detail.entityName || detail.entityType}
            </p>
            {(detail.oldValue != null || detail.newValue != null) && (
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <p className="mb-1 text-xs font-semibold text-[var(--text-muted)]">
                    {tx('مقدار قبلی', 'Old value')}
                  </p>
                  <pre className="max-h-48 overflow-auto rounded bg-rose-50 p-2 text-xs">
                    {JSON.stringify(detail.oldValue, null, 2)}
                  </pre>
                </div>
                <div>
                  <p className="mb-1 text-xs font-semibold text-[var(--text-muted)]">
                    {tx('مقدار جدید', 'New value')}
                  </p>
                  <pre className="max-h-48 overflow-auto rounded bg-emerald-50 p-2 text-xs">
                    {JSON.stringify(detail.newValue, null, 2)}
                  </pre>
                </div>
              </div>
            )}
            {detail.reason ? <p className="text-sm text-[var(--text-secondary)]">{detail.reason}</p> : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
