'use client';

import { useCallback, useEffect, useState } from 'react';
import { Eye, RotateCcw, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useI18n } from '@/lib/i18n/store';
import { useAuthStore } from '@/lib/auth-store';
import { canPerformAction } from '@/lib/action-permissions';
import type { RecycledItem } from '@/lib/admin/types';

type Row = RecycledItem & { restoreCheck?: { ok: boolean; warnings: string[] } };

export default function RecycleBinPage() {
  const { tx } = useI18n();
  const role = useAuthStore((s) => s.role);
  const canRestore = canPerformAction(role, 'deleted_data.restore');
  const canPermanent = canPerformAction(role, 'deleted_data.permanent_delete');
  const [items, setItems] = useState<Row[]>([]);
  const [selected, setSelected] = useState<Row | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/recycle');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'error');
    setItems(data.items ?? []);
  }, []);

  useEffect(() => {
    // Initial server synchronization hydrates the recycle-bin listing.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch((e) => setMsg(e.message));
  }, [load]);

  const act = async (action: 'restore' | 'permanent_delete', id: string) => {
    if (action === 'permanent_delete') {
      if (
        !window.confirm(
          tx(
            'حذف دائمی غیرقابل بازگشت است. ادامه؟',
            'Permanent delete cannot be undone. Continue?'
          )
        )
      )
        return;
    }
    const res = await fetch('/api/admin/recycle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, id }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'error');
      return;
    }
    if (data.check?.warnings?.length) {
      setMsg(data.check.warnings.join(' · '));
    } else {
      setMsg(tx('انجام شد', 'Done'));
    }
    setSelected(null);
    await load();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('اطلاعات حذف‌شده', 'Recycle bin')}
        description={tx(
          'Soft delete برای Master Data و Draft — اسناد مالی Posted از Reverse/Void استفاده می‌کنند',
          'Soft delete for master data & drafts — posted financials use Reverse/Void'
        )}
      />
      {msg ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-2 text-sm">{msg}</div>
      ) : null}
      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="overflow-x-auto p-5">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b text-xs text-[var(--text-muted)]">
                <th className="py-2 pe-3 text-start">{tx('نوع', 'Type')}</th>
                <th className="py-2 pe-3 text-start">{tx('نام / شماره', 'Name / No')}</th>
                <th className="py-2 pe-3 text-start">{tx('بخش', 'Module')}</th>
                <th className="py-2 pe-3 text-start">{tx('حذف‌کننده', 'Deleted by')}</th>
                <th className="py-2 pe-3 text-start">{tx('زمان', 'Time')}</th>
                <th className="py-2 pe-3 text-start">{tx('دلیل', 'Reason')}</th>
                <th className="py-2 pe-3 text-start">{tx('شرکت', 'Company')}</th>
                <th className="py-2 text-start">{tx('عملیات', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {items
                .filter((i) => !i.restoredAt)
                .map((i) => (
                  <tr key={i.id} className="border-b border-[var(--border-subtle)]">
                    <td className="py-2 pe-3">{i.entityType}</td>
                    <td className="py-2 pe-3 font-medium">{i.entityLabel}</td>
                    <td className="py-2 pe-3">{i.module}</td>
                    <td className="py-2 pe-3">{i.deletedBy}</td>
                    <td className="py-2 pe-3 whitespace-nowrap">
                      {new Date(i.deletedAt).toLocaleString()}
                    </td>
                    <td className="py-2 pe-3 max-w-[140px] truncate">{i.reason}</td>
                    <td className="py-2 pe-3">{i.companyKey ?? '—'}</td>
                    <td className="py-2">
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setSelected(i)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!canRestore}
                          onClick={() => act('restore', i.id)}
                        >
                          <RotateCcw className="me-1 h-3 w-3" />
                          {tx('بازیابی', 'Restore')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={!canPermanent}
                          className="text-rose-700"
                          onClick={() => act('permanent_delete', i.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {!items.filter((i) => !i.restoredAt).length ? (
            <p className="py-8 text-center text-[var(--text-muted)]">
              {tx('سطل بازیافت خالی است', 'Recycle bin is empty')}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {selected ? (
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="space-y-3 p-5">
            <h3 className="font-bold">{tx('مشاهده', 'View')} — {selected.entityLabel}</h3>
            {selected.restoreCheck?.warnings?.length ? (
              <div className="space-y-1">
                {selected.restoreCheck.warnings.map((w) => (
                  <Badge key={w} variant="muted" className="bg-amber-100 text-amber-900">
                    {w}
                  </Badge>
                ))}
              </div>
            ) : null}
            <pre className="max-h-64 overflow-auto rounded-lg bg-[var(--text-primary)] p-3 text-xs text-[var(--surface)]">
              {JSON.stringify(selected.snapshot, null, 2)}
            </pre>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
