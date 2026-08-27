'use client';

import { useEffect, useMemo, useState } from 'react';
import { GripVertical, Printer } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useI18n } from '@/lib/i18n/store';
import type { ReportTemplate } from '@/lib/admin/types';
import { exportToExcel } from '@/lib/export';

const MODULE_COLUMNS: Record<string, Array<{ key: string; label: string }>> = {
  customer: [
    { key: 'name', label: 'Name' },
    { key: 'phone', label: 'Phone' },
    { key: 'balance', label: 'Balance' },
    { key: 'lastPayment', label: 'Last Payment' },
    { key: 'status', label: 'Status' },
  ],
  supplier: [
    { key: 'name', label: 'Name' },
    { key: 'phone', label: 'Phone' },
    { key: 'balance', label: 'Balance' },
    { key: 'status', label: 'Status' },
  ],
  contract: [
    { key: 'code', label: 'Code' },
    { key: 'party', label: 'Party' },
    { key: 'qty', label: 'Qty' },
    { key: 'amount', label: 'Amount' },
    { key: 'status', label: 'Status' },
  ],
  inventory: [
    { key: 'product', label: 'Product' },
    { key: 'warehouse', label: 'Warehouse' },
    { key: 'qty', label: 'Qty' },
    { key: 'unit', label: 'Unit' },
  ],
  journal: [
    { key: 'date', label: 'Date' },
    { key: 'txn', label: 'TXN' },
    { key: 'description', label: 'Description' },
    { key: 'amount', label: 'Amount' },
  ],
  statement: [
    { key: 'date', label: 'Date' },
    { key: 'ref', label: 'Ref' },
    { key: 'debit', label: 'Debit' },
    { key: 'credit', label: 'Credit' },
    { key: 'balance', label: 'Balance' },
  ],
};

const FA_LABELS: Record<string, string> = {
  name: 'نام',
  phone: 'تلفن',
  balance: 'مانده',
  lastPayment: 'آخرین پرداخت',
  status: 'وضعیت',
  code: 'کد',
  party: 'پارتی',
  qty: 'مقدار',
  amount: 'مبلغ',
  product: 'کالا',
  warehouse: 'ذخیره',
  unit: 'واحد',
  date: 'تاریخ',
  txn: 'تراکنش',
  description: 'شرح',
  ref: 'مرجع',
  debit: 'بدهکار',
  credit: 'بستانکار',
};

const MODULE_LABELS: Record<string, [string, string]> = {
  customer: ['مشتری', 'Customer'],
  supplier: ['تأمین‌کننده', 'Supplier'],
  contract: ['قرارداد', 'Contract'],
  inventory: ['موجودی', 'Inventory'],
  journal: ['روزنامچه', 'Journal'],
  statement: ['صورت‌حساب', 'Statement'],
};

const emptyTemplate = (module: string): Omit<ReportTemplate, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'> => ({
  code: `${module}-custom`,
  name: '',
  module,
  columns: MODULE_COLUMNS[module]?.map((c) => ({ ...c, align: 'left' as const })) ?? [],
  layout: {
    orientation: 'portrait',
    pageSize: 'A4',
    showHeader: true,
    showFooter: true,
    showLogo: true,
    showCompanyName: true,
    showTitle: true,
    showGeneratedDate: true,
    showPageNumber: true,
    showSignature: false,
    title: '',
  },
  style: { fontSize: 12, boldHeader: true, borders: true },
  isDefault: false,
});

export default function ReportDesignerPage() {
  const { tx } = useI18n();
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [draft, setDraft] = useState(emptyTemplate('customer'));
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const load = () =>
    fetch('/api/admin/system?kind=reports')
      .then((r) => r.json())
      .then((d) => setTemplates(d.templates ?? []));

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  const available = useMemo(() => MODULE_COLUMNS[draft.module] ?? [], [draft.module]);

  const toggleCol = (key: string, label: string) => {
    const exists = draft.columns.find((c) => c.key === key);
    if (exists) {
      setDraft({ ...draft, columns: draft.columns.filter((c) => c.key !== key) });
    } else {
      setDraft({ ...draft, columns: [...draft.columns, { key, label, align: 'left' }] });
    }
  };

  const onDrop = (to: number) => {
    if (dragIdx == null || dragIdx === to) return;
    const cols = [...draft.columns];
    const [item] = cols.splice(dragIdx, 1);
    cols.splice(to, 0, item);
    setDraft({ ...draft, columns: cols });
    setDragIdx(null);
  };

  const save = async () => {
    await fetch('/api/admin/system', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'report',
        template: {
          ...draft,
          name: draft.name || draft.layout.title || draft.code,
          layout: { ...draft.layout, title: draft.layout.title || draft.name },
        },
      }),
    });
    await load();
  };

  const exportExcel = () => {
    exportToExcel(
      `${draft.code || 'report'}.xlsx`,
      draft.columns.map((c) => ({ key: c.key, label: c.label })),
      [Object.fromEntries(draft.columns.map((c) => [c.key, c.key]))]
    );
  };

  const printPdf = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    const cols = draft.columns.map((c) => `<th>${c.label}</th>`).join('');
    w.document.write(`<!doctype html><html><head><title>${draft.layout.title}</title>
      <style>
        body{font-family:Tahoma,sans-serif;font-size:${draft.style.fontSize}px;padding:24px}
        table{width:100%;border-collapse:collapse}
        th,td{padding:6px;${draft.style.borders ? 'border:1px solid rgb(204 204 204);' : ''}}
        th{${draft.style.boldHeader ? 'font-weight:700;' : ''}}
        @page{size:${draft.layout.pageSize} ${draft.layout.orientation}}
      </style></head><body>
      ${draft.layout.showHeader ? `<header><h1>${draft.layout.title}</h1>
        ${draft.layout.showCompanyName ? `<div>${tx('شرکت', 'Company')}</div>` : ''}
        ${draft.layout.showGeneratedDate ? `<div>${new Date().toLocaleString()}</div>` : ''}
      </header>` : ''}
      <table><thead><tr>${cols}</tr></thead><tbody><tr>${draft.columns.map(() => '<td>—</td>').join('')}</tr></tbody></table>
      ${draft.layout.showSignature ? `<div style="margin-top:48px">${tx('امضا', 'Signature')}: ____________</div>` : ''}
      ${draft.layout.showFooter && draft.layout.showPageNumber ? `<footer style="margin-top:24px">${tx('صفحه', 'Page')} 1</footer>` : ''}
      </body></html>`);
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('طراح گزارش', 'Report designer')}
        description={tx(
          'Template، ستون‌ها، ترتیب Drag&Drop، Layout و خروجی PDF/Excel/Print',
          'Templates, columns, drag-drop order, layout, PDF/Excel/Print'
        )}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="space-y-3 p-5">
            <div>
              <Label>{tx('ماژول', 'Module')}</Label>
              <Select
                value={draft.module}
                onChange={(e) => setDraft(emptyTemplate(e.target.value))}
              >
                {Object.keys(MODULE_COLUMNS).map((m) => (
                  <option key={m} value={m}>
                    {tx(MODULE_LABELS[m]?.[0] ?? m, MODULE_LABELS[m]?.[1] ?? m)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>{tx('نام قالب', 'Template name')}</Label>
              <Input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder={tx('گزارش مشتری — مدیریت', 'Customer report — Management')}
              />
            </div>
            <div>
              <Label>{tx('عنوان گزارش', 'Report title')}</Label>
              <Input
                value={draft.layout.title}
                onChange={(e) =>
                  setDraft({ ...draft, layout: { ...draft.layout, title: e.target.value } })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{tx('جهت صفحه', 'Orientation')}</Label>
                <Select
                  value={draft.layout.orientation}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      layout: {
                        ...draft.layout,
                        orientation: e.target.value as 'portrait' | 'landscape',
                      },
                    })
                  }
                >
                  <option value="portrait">{tx('عمودی', 'Portrait')}</option>
                  <option value="landscape">{tx('افقی', 'Landscape')}</option>
                </Select>
              </div>
              <div>
                <Label>{tx('اندازه صفحه', 'Page size')}</Label>
                <Select
                  value={draft.layout.pageSize}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      layout: { ...draft.layout, pageSize: e.target.value as 'A4' | 'Letter' },
                    })
                  }
                >
                  <option value="A4">A4</option>
                  <option value="Letter">Letter</option>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              {(
                [
                  ['showLogo', tx('لوگو', 'Logo')],
                  ['showCompanyName', tx('شرکت', 'Company')],
                  ['showGeneratedDate', tx('تاریخ', 'Date')],
                  ['showPageNumber', tx('شماره صفحه', 'Page #')],
                  ['showSignature', tx('امضا', 'Signature')],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={draft.layout[k]}
                    onChange={(e) =>
                      setDraft({ ...draft, layout: { ...draft.layout, [k]: e.target.checked } })
                    }
                  />
                  {label}
                </label>
              ))}
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={draft.isDefault}
                  onChange={(e) => setDraft({ ...draft, isDefault: e.target.checked })}
                />
                {tx('پیش‌فرض ماژول', 'Module default')}
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={save}>{tx('ذخیره قالب', 'Save template')}</Button>
              <Button variant="outline" onClick={exportExcel}>
                Excel
              </Button>
              <Button variant="outline" onClick={printPdf}>
                <Printer className="me-1 h-4 w-4" />
                {tx('PDF / چاپ', 'PDF / Print')}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[var(--border)] shadow-none">
          <CardContent className="space-y-4 p-5">
            <div>
              <p className="mb-2 text-sm font-bold">{tx('ستون‌ها', 'Columns')}</p>
              <div className="flex flex-wrap gap-2">
                {available.map((c) => (
                  <label key={c.key} className="flex items-center gap-1 rounded border px-2 py-1 text-xs">
                    <input
                      type="checkbox"
                      checked={draft.columns.some((x) => x.key === c.key)}
                    onChange={() => toggleCol(c.key, tx(FA_LABELS[c.key] ?? c.label, c.label))}
                    />
                    {tx(FA_LABELS[c.key] ?? c.label, c.label)}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-bold">{tx('ترتیب (بکشید)', 'Order (drag)')}</p>
              <ul className="space-y-1">
                {draft.columns.map((c, idx) => (
                  <li
                    key={c.key}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => onDrop(idx)}
                    className="flex cursor-grab items-center gap-2 rounded border border-[var(--border)] bg-[var(--surface-primary)] px-2 py-1.5 text-sm"
                  >
                    <GripVertical className="h-4 w-4 text-[var(--text-muted)]" />
                    {c.label}
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <div>
                <Label>{tx('اندازه قلم', 'Font size')}</Label>
                <Input
                  type="number"
                  value={draft.style.fontSize}
                  onChange={(e) =>
                    setDraft({ ...draft, style: { ...draft.style, fontSize: Number(e.target.value) } })
                  }
                />
              </div>
              <label className="flex items-end gap-2">
                <input
                  type="checkbox"
                  checked={draft.style.boldHeader}
                  onChange={(e) =>
                    setDraft({ ...draft, style: { ...draft.style, boldHeader: e.target.checked } })
                  }
                />
                {tx('سرستون ضخیم', 'Bold header')}
              </label>
              <label className="flex items-end gap-2">
                <input
                  type="checkbox"
                  checked={draft.style.borders}
                  onChange={(e) =>
                    setDraft({ ...draft, style: { ...draft.style, borders: e.target.checked } })
                  }
                />
                {tx('خطوط جدول', 'Borders')}
              </label>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-[var(--border)] shadow-none">
        <CardContent className="p-5">
          <h3 className="mb-3 font-bold">{tx('قالب‌های ذخیره‌شده', 'Saved templates')}</h3>
          <div className="space-y-2 text-sm">
            {templates.map((t) => (
              <button
                key={t.id}
                type="button"
                className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-start hover:bg-[var(--surface-secondary)]"
                onClick={() =>
                  setDraft({
                    code: t.code,
                    name: t.name,
                    module: t.module,
                    columns: t.columns,
                    layout: t.layout,
                    style: t.style,
                    isDefault: t.isDefault,
                  })
                }
              >
                <span>
                  {t.name} <span className="text-xs text-[var(--text-muted)]">({t.module})</span>
                </span>
                {t.isDefault ? <span className="text-xs text-[var(--accent)]">{tx('پیش‌فرض', 'Default')}</span> : null}
              </button>
            ))}
            {!templates.length ? (
              <p className="text-[var(--text-muted)]">{tx('هنوز قالبی نیست', 'No templates yet')}</p>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
