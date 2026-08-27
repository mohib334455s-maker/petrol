'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, CornerDownLeft, X } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useI18n } from '@/lib/i18n/store';
import { useAuthStore } from '@/lib/auth-store';
import { canPerformAction } from '@/lib/action-permissions';
import type { ApprovalRow } from '@/lib/admin/types';

export default function ApprovalsCenterPage() {
  const { tx } = useI18n();
  const role = useAuthStore((s) => s.role);
  const canDecide = canPerformAction(role, 'approval.decide');
  const canBulk = canPerformAction(role, 'approval.bulk');
  const [rows, setRows] = useState<ApprovalRow[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<ApprovalRow | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/approvals?status=pending_approval');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'error');
    setRows(data.approvals ?? []);
  }, []);

  useEffect(() => {
    load().catch((e) => setMsg(e.message));
  }, [load]);

  const decide = async (id: string, decision: 'approved' | 'rejected' | 'returned') => {
    const res = await fetch('/api/admin/approvals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'decide', id, decision }),
    });
    const data = await res.json();
    if (!res.ok) setMsg(data.error);
    else {
      setMsg(tx('ثبت شد', 'Saved'));
      setDetail(null);
      await load();
    }
  };

  const bulk = async () => {
    const res = await fetch('/api/admin/approvals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'bulk_approve', ids: [...selected] }),
    });
    const data = await res.json();
    if (!res.ok) setMsg(data.error);
    else {
      const failed = (data.results ?? []).filter((r: { ok: boolean }) => !r.ok);
      setMsg(
        failed.length
          ? tx(
              `${failed.length} مورد نیاز به تأیید تکی داشتند`,
              `${failed.length} items need individual approval`
            )
          : tx('تأیید گروهی انجام شد', 'Bulk approved')
      );
      setSelected(new Set());
      await load();
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('مرکز تأییدها', 'Approval center')}
        description={tx(
          'عملیات Pending: پرداخت، مصرف، ژورنال، تعدیل موجودی، خرید، قرارداد و تغییرات حساس',
          'Pending ops: payment, expense, journal, stock adjust, purchase, contract, sensitive changes'
        )}
      />
      {msg ? <div className="rounded-lg bg-[var(--surface-secondary)] px-4 py-2 text-sm">{msg}</div> : null}
      <div className="flex gap-2">
        <Button disabled={!canBulk || selected.size === 0} onClick={bulk}>
          <Check className="me-1 h-4 w-4" />
          {tx('تأیید موارد انتخاب‌شده', 'Approve selected')}
        </Button>
      </div>
      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="overflow-x-auto p-5">
          <table className="w-full min-w-[800px] text-sm">
            <thead>
              <tr className="border-b text-xs text-[var(--text-muted)]">
                <th className="py-2 pe-2" />
                <th className="py-2 pe-3 text-start">{tx('نوع', 'Kind')}</th>
                <th className="py-2 pe-3 text-start">{tx('مرجع', 'Reference')}</th>
                <th className="py-2 pe-3 text-start">{tx('مبلغ', 'Amount')}</th>
                <th className="py-2 pe-3 text-start">{tx('کاربر', 'User')}</th>
                <th className="py-2 pe-3 text-start">{tx('شرکت', 'Company')}</th>
                <th className="py-2 pe-3 text-start">{tx('ریسک', 'Risk')}</th>
                <th className="py-2 text-start">{tx('عملیات', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-[var(--border-subtle)]">
                  <td className="py-2 pe-2">
                    <input
                      type="checkbox"
                      checked={selected.has(r.id)}
                      onChange={(e) => {
                        const next = new Set(selected);
                        if (e.target.checked) next.add(r.id);
                        else next.delete(r.id);
                        setSelected(next);
                      }}
                    />
                  </td>
                  <td className="py-2 pe-3">{r.kind}</td>
                  <td className="py-2 pe-3">
                    <button type="button" className="font-medium text-[var(--accent)]" onClick={() => setDetail(r)}>
                      {r.entityName}
                    </button>
                  </td>
                  <td className="py-2 pe-3">
                    {r.amount != null ? `${r.amount} ${r.currency ?? ''}` : '—'}
                  </td>
                  <td className="py-2 pe-3">{r.requestedBy}</td>
                  <td className="py-2 pe-3">{r.companyKey}</td>
                  <td className="py-2 pe-3">
                    <Badge
                      variant="muted"
                      className={
                        r.riskLevel === 'critical'
                          ? 'bg-rose-100 text-rose-800'
                          : r.riskLevel === 'high'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-[var(--surface-secondary)]'
                      }
                    >
                      {r.riskLevel}
                    </Badge>
                  </td>
                  <td className="py-2">
                    <div className="flex gap-1">
                      <Button size="sm" disabled={!canDecide} onClick={() => decide(r.id, 'approved')}>
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!canDecide}
                        onClick={() => decide(r.id, 'rejected')}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!canDecide}
                        onClick={() => decide(r.id, 'returned')}
                      >
                        <CornerDownLeft className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {detail ? (
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="space-y-2 p-5 text-sm">
            <h3 className="text-base font-bold">{detail.entityName}</h3>
            <p>
              {tx('نوع', 'Kind')}: {detail.kind} · {tx('مرجع', 'Ref')}: {detail.reference}
            </p>
            <p>
              {tx('توضیحات', 'Notes')}: {detail.notes}
            </p>
            {detail.riskWarning ? (
              <p className="text-amber-800">{detail.riskWarning}</p>
            ) : null}
            <p className="text-xs text-[var(--text-muted)]">
              {new Date(detail.requestedAt).toLocaleString()} — {detail.requestedBy}
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
