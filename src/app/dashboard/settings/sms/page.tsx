'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { AutoGrowTextarea } from '@/components/shared/auto-grow-textarea';
import { useI18n } from '@/lib/i18n/store';
import type { SmsMessage, SmsTemplate } from '@/lib/admin/types';

export default function SmsCenterPage() {
  const { tx } = useI18n();
  const [templates, setTemplates] = useState<SmsTemplate[]>([]);
  const [messages, setMessages] = useState<SmsMessage[]>([]);
  const [form, setForm] = useState({
    recipientType: 'customer',
    recipientName: '',
    phone: '',
    message: '',
    templateCode: '',
  });

  const load = () =>
    fetch('/api/admin/system?kind=sms')
      .then((r) => r.json())
      .then((d) => {
        setTemplates(d.templates ?? []);
        setMessages(d.messages ?? []);
      });

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  const applyTemplate = (code: string) => {
    const t = templates.find((x) => x.code === code);
    setForm((f) => ({ ...f, templateCode: code, message: t?.body ?? f.message }));
  };

  const send = async () => {
    await fetch('/api/admin/system', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'sms',
        sms: { ...form, sentBy: 'user' },
      }),
    });
    setForm({ recipientType: 'customer', recipientName: '', phone: '', message: '', templateCode: '' });
    await load();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('مرکز پیامک', 'SMS center')}
        description={tx(
          'معماری آماده — Provider بعداً؛ لاگ، Template و تنظیمات API Key سمت سرور',
          'Architecture ready — provider later; logs, templates, server-side API key settings'
        )}
      />

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="grid gap-3 p-5 md:grid-cols-2">
          <div>
            <Label>{tx('گیرنده', 'Recipient')}</Label>
            <Select
              value={form.recipientType}
              onChange={(e) => setForm({ ...form, recipientType: e.target.value })}
            >
              <option value="customer">{tx('مشتری', 'Customer')}</option>
              <option value="supplier">{tx('تأمین‌کننده', 'Supplier')}</option>
              <option value="employee">{tx('کارمند', 'Employee')}</option>
              <option value="representative">{tx('نماینده', 'Representative')}</option>
              <option value="custom">{tx('تلفن دلخواه', 'Custom phone')}</option>
            </Select>
          </div>
          <div>
            <Label>{tx('نام', 'Name')}</Label>
            <Input
              value={form.recipientName}
              onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
            />
          </div>
          <div>
            <Label>{tx('تلفن', 'Phone')}</Label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <Label>{tx('قالب', 'Template')}</Label>
            <Select value={form.templateCode} onChange={(e) => applyTemplate(e.target.value)}>
              <option value="">—</option>
              {templates.map((t) => (
                <option key={t.id} value={t.code}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="md:col-span-2">
            <Label>{tx('پیام', 'Message')}</Label>
            <AutoGrowTextarea
              value={form.message}
              onChange={(message) => setForm({ ...form, message })}
              minRows={3}
            />
          </div>
          <div>
            <Button onClick={send} disabled={!form.phone || !form.message}>
              {tx('صف ارسال', 'Queue SMS')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="overflow-x-auto p-5">
          <h3 className="mb-3 font-bold">{tx('گزارش پیامک', 'SMS log')}</h3>
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="border-b text-xs text-[var(--text-muted)]">
                <th className="py-2 text-start">{tx('گیرنده', 'Recipient')}</th>
                <th className="py-2 text-start">{tx('تلفن', 'Phone')}</th>
                <th className="py-2 text-start">{tx('پیام', 'Message')}</th>
                <th className="py-2 text-start">{tx('وضعیت', 'Status')}</th>
                <th className="py-2 text-start">{tx('کاربر', 'User')}</th>
                <th className="py-2 text-start">{tx('تاریخ', 'Date')}</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((m) => (
                <tr key={m.id} className="border-b border-[var(--border-subtle)]">
                  <td className="py-2">{m.recipientName || m.recipientType}</td>
                  <td className="py-2 font-mono text-xs">{m.phone}</td>
                  <td className="py-2 max-w-[220px] truncate">{m.message}</td>
                  <td className="py-2">{m.status}</td>
                  <td className="py-2">{m.sentBy}</td>
                  <td className="py-2 whitespace-nowrap text-xs">
                    {new Date(m.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
