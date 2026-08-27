'use client';

import { useMemo, useState } from 'react';
import { Copy, Phone } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useI18n } from '@/lib/i18n/store';
import { useOpsStore } from '@/lib/ops-store';

type ContactRow = {
  id: string;
  name: string;
  phone: string;
  company?: string;
  category: 'customer' | 'supplier' | 'representative' | 'employee' | 'driver' | 'contact';
};

export default function PhonebookPage() {
  const { tx } = useI18n();
  const customers = useOpsStore((s) => s.customers);
  const suppliers = useOpsStore((s) => s.suppliers);
  const representatives = useOpsStore((s) => s.representatives);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('all');
  const [copied, setCopied] = useState<string | null>(null);

  const rows = useMemo(() => {
    const list: ContactRow[] = [];
    for (const c of customers) {
      if (c.phone) {
        list.push({
          id: `cus-${c.id}`,
          name: c.name,
          phone: String(c.phone),
          company: c.code,
          category: 'customer',
        });
      }
    }
    for (const s of suppliers ?? []) {
      if (s.phone) {
        list.push({
          id: `sup-${s.id}`,
          name: s.name,
          phone: String(s.phone),
          company: s.country,
          category: 'supplier',
        });
      }
    }
    for (const r of representatives ?? []) {
      if (r.phone) {
        list.push({
          id: `rep-${r.id}`,
          name: r.name,
          phone: String(r.phone),
          company: r.region,
          category: 'representative',
        });
      }
    }
    return list;
  }, [customers, suppliers, representatives]);

  const filtered = rows.filter((r) => {
    if (cat !== 'all' && r.category !== cat) return false;
    if (!q.trim()) return true;
    const s = q.toLowerCase();
    return (
      r.name.toLowerCase().includes(s) ||
      r.phone.includes(s) ||
      (r.company ?? '').toLowerCase().includes(s) ||
      r.category.includes(s)
    );
  });

  const copy = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(phone);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* ignore */
    }
  };

  const isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches;

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('دفترچه تلفن', 'Phonebook')}
        description={tx(
          'نمای تجمیعی از Customers، Suppliers، Representatives و … — بدون کپی مستقل Contact',
          'Aggregated view from customers, suppliers, representatives — no duplicated contact master'
        )}
      />

      <div className="flex flex-wrap gap-3">
        <Input
          className="max-w-sm"
          placeholder={tx('جستجو: نام، تلفن، شرکت…', 'Search name, phone, company…')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Select className="w-44" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="all">{tx('همه', 'All')}</option>
          <option value="customer">{tx('مشتری', 'Customer')}</option>
          <option value="supplier">{tx('تأمین‌کننده', 'Supplier')}</option>
          <option value="representative">{tx('نماینده', 'Representative')}</option>
          <option value="employee">{tx('کارمند', 'Employee')}</option>
          <option value="driver">{tx('راننده', 'Driver')}</option>
        </Select>
      </div>

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="overflow-x-auto p-5">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b text-xs text-[var(--text-muted)]">
                <th className="py-2 text-start">{tx('نام', 'Name')}</th>
                <th className="py-2 text-start">{tx('تلفن', 'Phone')}</th>
                <th className="py-2 text-start">{tx('شرکت', 'Company')}</th>
                <th className="py-2 text-start">{tx('دسته', 'Category')}</th>
                <th className="py-2 text-start" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-[var(--border-subtle)]">
                  <td className="py-2 font-medium">{r.name}</td>
                  <td className="py-2 font-mono text-xs" dir="ltr">
                    {r.phone}
                  </td>
                  <td className="py-2">{r.company ?? '—'}</td>
                  <td className="py-2">{r.category}</td>
                  <td className="py-2">
                    {isMobile ? (
                      <a href={`tel:${r.phone}`}>
                        <Button size="sm" variant="outline">
                          <Phone className="h-3.5 w-3.5" />
                        </Button>
                      </a>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => copy(r.phone)}>
                        <Copy className="me-1 h-3.5 w-3.5" />
                        {copied === r.phone ? tx('انجام شد', 'OK') : tx('کپی', 'Copy')}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length ? (
            <p className="py-8 text-center text-[var(--text-muted)]">{tx('موردی نیست', 'No contacts')}</p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
