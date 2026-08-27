'use client';

import { useEffect, useState } from 'react';
import { Pin, Plus } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { AutoGrowTextarea } from '@/components/shared/auto-grow-textarea';
import { useI18n } from '@/lib/i18n/store';
import { useAuthStore } from '@/lib/auth-store';
import type { AdminNote } from '@/lib/admin/types';

export default function NotesPage() {
  const { tx } = useI18n();
  const email = useAuthStore((s) => s.email);
  const [notes, setNotes] = useState<AdminNote[]>([]);
  const [draft, setDraft] = useState({
    title: '',
    body: '',
    noteType: 'personal' as AdminNote['noteType'],
    reminderAt: '',
    relatedEntityType: '',
    relatedEntityId: '',
    pinned: false,
  });

  const load = () =>
    fetch('/api/admin/system?kind=notes')
      .then((r) => r.json())
      .then((d) => setNotes(d.notes ?? []));

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  const save = async () => {
    await fetch('/api/admin/system', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'note',
        note: {
          ...draft,
          reminderAt: draft.reminderAt || undefined,
          createdBy: email || 'user',
        },
      }),
    });
    setDraft({
      title: '',
      body: '',
      noteType: 'personal',
      reminderAt: '',
      relatedEntityType: '',
      relatedEntityId: '',
      pinned: false,
    });
    await load();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('یادداشت‌ها', 'Notes')}
        description={tx(
          'شخصی، تیمی، یادآوری و مرتبط با رکورد — با Pin و Reminder',
          'Personal, team, reminder and related notes — with pin & reminder'
        )}
      />

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="grid gap-3 p-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <Label>{tx('عنوان', 'Title')}</Label>
            <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </div>
          <div className="md:col-span-2">
            <Label>{tx('متن', 'Body')}</Label>
            <AutoGrowTextarea
              value={draft.body}
              onChange={(body) => setDraft({ ...draft, body })}
              minRows={3}
            />
          </div>
          <div>
            <Label>{tx('نوع', 'Type')}</Label>
            <Select
              value={draft.noteType}
              onChange={(e) =>
                setDraft({ ...draft, noteType: e.target.value as AdminNote['noteType'] })
              }
            >
              <option value="personal">{tx('شخصی', 'Personal')}</option>
              <option value="team">{tx('تیمی', 'Team')}</option>
              <option value="reminder">{tx('یادآوری', 'Reminder')}</option>
              <option value="related">{tx('مرتبط', 'Related')}</option>
            </Select>
          </div>
          <div>
            <Label>{tx('زمان یادآوری', 'Reminder')}</Label>
            <Input
              type="datetime-local"
              value={draft.reminderAt}
              onChange={(e) => setDraft({ ...draft, reminderAt: e.target.value })}
            />
          </div>
          <div>
            <Label>{tx('نوع رکورد مرتبط', 'Related type')}</Label>
            <Select
              value={draft.relatedEntityType}
              onChange={(e) => setDraft({ ...draft, relatedEntityType: e.target.value })}
            >
              <option value="">—</option>
              <option value="customer">{tx('مشتری', 'Customer')}</option>
              <option value="supplier">{tx('تأمین‌کننده', 'Supplier')}</option>
              <option value="contract">{tx('قرارداد', 'Contract')}</option>
              <option value="party">{tx('پارتی', 'Party')}</option>
              <option value="invoice">{tx('فاکتور', 'Invoice')}</option>
              <option value="payment">{tx('پرداخت', 'Payment')}</option>
            </Select>
          </div>
          <div>
            <Label>{tx('شناسه رکورد', 'Entity id')}</Label>
            <Input
              value={draft.relatedEntityId}
              onChange={(e) => setDraft({ ...draft, relatedEntityId: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.pinned}
              onChange={(e) => setDraft({ ...draft, pinned: e.target.checked })}
            />
            <Pin className="h-3.5 w-3.5" />
            {tx('سنجاق', 'Pin')}
          </label>
          <div className="md:col-span-2">
            <Button onClick={save} disabled={!draft.title.trim()}>
              <Plus className="me-1 h-4 w-4" />
              {tx('ذخیره یادداشت', 'Save note')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        {notes.map((n) => (
          <Card key={n.id} className="border-[var(--border)] shadow-none">
            <CardContent className="p-4">
              <div className="mb-1 flex items-center gap-2">
                {n.pinned ? <Pin className="h-3.5 w-3.5 text-amber-600" /> : null}
                <p className="font-bold text-[var(--text-primary)]">{n.title}</p>
                <span className="text-[10px] text-[var(--text-muted)]">{n.noteType}</span>
              </div>
              <p className="whitespace-pre-wrap text-sm text-[var(--text-secondary)]">{n.body}</p>
              {n.reminderAt ? (
                <p className="mt-2 text-xs text-indigo-700">
                  Reminder: {new Date(n.reminderAt).toLocaleString()}
                </p>
              ) : null}
              {n.relatedEntityType ? (
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {n.relatedEntityType}:{n.relatedEntityId}
                </p>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
