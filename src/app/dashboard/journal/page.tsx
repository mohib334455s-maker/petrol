'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Link2,
  Search,
  Undo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/shared/page-header';
import { PageShell } from '@/components/design-system';
import { ExportButtons } from '@/components/shared/export-buttons';
import { JournalActionSelector } from '@/components/journal/action-selector';
import { JournalEntryPanel } from '@/components/journal/journal-entry-panel';
import { RelatedRecordsDrawer } from '@/components/transactions/related-records-drawer';
import { companyBrandName } from '@/lib/brand';
import { matchesCompany, useCompanyStore } from '@/lib/company-store';
import { useOpsStore } from '@/lib/ops-store';
import { useI18n, useUiStore } from '@/lib/i18n/store';
import {
  formatGregorian,
  formatJalali,
  formatJalaliWeekday,
  parseIsoDate,
  todayIso,
} from '@/lib/date-utils';
import { matchesDateQuery } from '@/lib/date-normalize';
import { PreferredDateInput } from '@/components/shared/preferred-date-input';
import { journalActionDef } from '@/lib/journal/actions';
import { txnStatusLabel, txnStatusTone } from '@/lib/journal/txn-status-labels';
import { txnTypeMeta, type TransactionType } from '@/lib/transactions/types';
import { cn, formatCurrency, formatNumber } from '@/lib/utils';
import type { BusinessTransaction } from '@/lib/transactions/types';

function shiftIso(iso: string, days: number) {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function typeBadgeClass(type: TransactionType) {
  const g = txnTypeMeta(type).group;
  if (g === 'customer') return 'bg-sky-500/10 text-sky-700 dark:text-sky-300';
  if (g === 'supplier' || g === 'contract')
    return 'bg-amber-500/10 text-amber-700 dark:text-amber-300';
  if (g === 'inventory') return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
  return 'bg-[var(--surface-secondary)] text-[var(--text-secondary)]';
}

export default function JournalPage() {
  const { tx, locale } = useI18n();
  const isFa = locale !== 'en';
  const searchParams = useSearchParams();
  const calendarType = useUiStore((s) => s.calendarType);
  const { company } = useCompanyStore();
  const txns = useOpsStore((s) => s.businessTransactions);
  const customers = useOpsStore((s) => s.customers);
  const suppliers = useOpsStore((s) => s.suppliers);
  const parties = useOpsStore((s) => (s.lists.parties ?? []) as Array<{ id?: number; number?: string; name?: string }>);
  const reverseTxn = useOpsStore((s) => s.reverseBusinessTransaction);
  const [apiTxns, setApiTxns] = useState<BusinessTransaction[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch(
          `/api/transactions?companyKey=${company}&limit=100`,
          { credentials: 'include' }
        );
        if (!res.ok) return;
        const json = await res.json();
        const rows = (json.data || []) as Array<Record<string, unknown>>;
        setApiTxns(
          rows.map((r) => {
            const customerId = r.customerId != null ? Number(r.customerId) : undefined;
            const supplierId = r.supplierId != null ? Number(r.supplierId) : undefined;
            const txnType = String(r.transactionType || r.type || '') as BusinessTransaction['transactionType'];
            return {
              id: Number(r.id),
              transactionNumber: String(r.transactionNumber || ''),
              transactionType: txnType,
              status: (r.status as BusinessTransaction['status']) || 'posted',
              company: (r.companyKey as BusinessTransaction['company']) || company,
              transactionDate: String(r.transactionDate || r.date || '').slice(0, 10),
              amount: Number(r.amount || 0),
              currency: String(r.currency || 'USD'),
              description: String(r.description || ''),
              customerId,
              customerName:
                r.customerName != null
                  ? String(r.customerName)
                  : customerId
                    ? customers.find((c) => c.id === customerId)?.name
                    : undefined,
              supplierId,
              supplierName:
                r.supplierName != null
                  ? String(r.supplierName)
                  : supplierId
                    ? suppliers.find((s) => s.id === supplierId)?.name
                    : undefined,
              contractId: r.contractId != null ? Number(r.contractId) : undefined,
              partyId: r.partyId != null ? Number(r.partyId) : undefined,
              warehouseId: r.warehouseId != null ? Number(r.warehouseId) : undefined,
              paymentLines: [],
              allocations: [],
              createdBy: String(r.createdBy || ''),
              createdAt: String(r.createdAt || ''),
              postedAt: r.postedAt ? String(r.postedAt) : undefined,
              updatedAt: String(r.updatedAt || r.createdAt || ''),
            };
          })
        );
      } catch {
        /* offline */
      }
    })();
  }, [company, customers, suppliers]);

  const urlType = searchParams.get('type');
  const urlContractId = searchParams.get('contractId') || undefined;
  const urlPartyId = searchParams.get('partyId') || undefined;

  const mergedTxns = useMemo(() => {
    const byId = new Map<number, BusinessTransaction>();
    for (const t of txns) byId.set(t.id, t);
    for (const t of apiTxns) byId.set(t.id, t);
    return Array.from(byId.values()).sort((a, b) => b.id - a.id);
  }, [txns, apiTxns]);

  const [dayIso, setDayIso] = useState(todayIso());
  const [activeType, setActiveType] = useState<TransactionType>(() => {
    if (urlType && journalActionDef(urlType as TransactionType)) {
      return urlType as TransactionType;
    }
    return 'CUSTOMER_RECEIPT';
  });
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [saveAndNew, setSaveAndNew] = useState(true);
  const [drawerTxnId, setDrawerTxnId] = useState<number | null>(null);
  const [flash, setFlash] = useState('');

  const dayDate = parseIsoDate(dayIso);
  const dayJalali = formatJalali(dayDate);
  const dayGregorian = formatGregorian(dayDate);
  const dayWeekday = formatJalaliWeekday(dayDate);
  const primaryDate = calendarType === 'jalali' ? dayJalali : dayGregorian;

  const companyTxns = useMemo(
    () =>
      mergedTxns.filter(
        (t) =>
          matchesCompany(t.company, company) &&
          t.transactionDate === dayIso &&
          t.status !== 'voided'
      ),
    [mergedTxns, company, dayIso]
  );
  const availableTransactionTypes = useMemo(
    () =>
      Array.from(new Set(companyTxns.map((transaction) => transaction.transactionType))).filter(
        (transactionType): transactionType is TransactionType => Boolean(transactionType)
      ),
    [companyTxns]
  );

  const filtered = useMemo(() => {
    let rows = companyTxns;
    if (typeFilter !== 'all') {
      rows = rows.filter((t) => t.transactionType === typeFilter);
    }
    if (!q.trim()) return rows;
    const n = q.trim().toLowerCase();
    return rows.filter((t) => {
      if (
        `${t.transactionNumber} ${t.description} ${t.customerName || ''} ${t.supplierName || ''} ${t.transactionType}`
          .toLowerCase()
          .includes(n)
      ) {
        return true;
      }
      return matchesDateQuery(q, [t.transactionDate]);
    });
  }, [companyTxns, q, typeFilter]);

  const typeLabel = (type: TransactionType) => {
    const def = journalActionDef(type);
    if (def) return isFa ? def.fa : def.en;
    const m = txnTypeMeta(type);
    return isFa ? m.fa : m.en;
  };

  const partyCell = (t: (typeof filtered)[0]) => {
    if (t.customerName) return t.customerName;
    if (t.supplierName) return t.supplierName;
    if (t.partyId) {
      const p = parties.find((x) => Number(x.id) === t.partyId);
      if (p) return String(p.number || p.name || t.partyId);
    }
    return '—';
  };

  const measureCell = (t: (typeof filtered)[0]) => {
    const def = journalActionDef(t.transactionType);
    const measure = def?.measure || 'money';
    if (measure === 'qty' || (measure === 'mixed' && t.amount === 0 && t.qty)) {
      return `${formatNumber(Number(t.qty) || 0, 1)} ${t.unit || ''}`.trim();
    }
    if (measure === 'mixed' && t.qty) {
      return `${formatCurrency(t.amount)} · ${formatNumber(t.qty, 1)} ${t.unit || ''}`;
    }
    return formatCurrency(t.amount, t.currency || 'USD');
  };

  const scrollToForm = () => {
    document.getElementById('journal-entry')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <PageShell className="journal-page space-y-4">
      <PageHeader
        title={tx('روزنامچه', 'Journal')}
        description={tx(
          'هاب عملیات سریع — هر نوع، فرم و ثبت مخصوص خودش',
          'Smart quick-ops hub — each type has its own form and posting'
        )}
        breadcrumbs={[
          { label: tx('داشبورد', 'Dashboard'), href: '/dashboard' },
          { label: tx('روزنامچه', 'Journal') },
        ]}
        actions={
          <ExportButtons
            filename={`journal-${dayIso}`}
            title={tx('روزنامچه', 'Journal')}
            columns={[
              { key: 'no', label: tx('شماره', 'No.') },
              { key: 'type', label: tx('نوع', 'Type') },
              { key: 'party', label: tx('طرف', 'Party') },
              { key: 'desc', label: tx('شرح', 'Desc') },
              { key: 'measure', label: tx('مبلغ/مقدار', 'Amt/Qty') },
              { key: 'status', label: tx('وضعیت', 'Status') },
            ]}
            rows={filtered.map((t) => ({
              no: t.transactionNumber,
              type: typeLabel(t.transactionType),
              party: t.customerName || t.supplierName || '—',
              desc: t.description,
              measure: measureCell(t),
              status: txnStatusLabel(t.status, locale),
            }))}
          />
        }
      />

      {/* Day strip */}
      <section className="journal-day-strip rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="journal-section-title text-sm font-bold text-[var(--text-primary)]">
              {tx('تاریخ ثبت', 'Posting date')}
            </h2>
            <p className="journal-section-hint mt-0.5 text-xs leading-5 text-[var(--text-muted)]">
              {tx('همه عملیات زیر به این روز ثبت می‌شوند', 'All entries below post to this day')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="rounded-xl"
              onClick={() => setDayIso(shiftIso(dayIso, -1))}
              aria-label={tx('روز قبل', 'Previous day')}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <div className="min-w-[12rem] rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-2.5">
              <p className="text-[13px] font-bold leading-6 text-[var(--text-primary)]">
                {dayWeekday} · {primaryDate}
              </p>
              <p className="text-[11px] leading-5 text-[var(--text-muted)]">
                {calendarType === 'jalali'
                  ? `${tx('میلادی', 'Gregorian')}: ${dayGregorian}`
                  : `${tx('شمسی خورشیدی', 'Solar Hijri')}: ${dayJalali}`}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="rounded-xl"
              onClick={() => setDayIso(shiftIso(dayIso, 1))}
              aria-label={tx('روز بعد', 'Next day')}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-xl text-[var(--accent)]"
              onClick={() => setDayIso(todayIso())}
            >
              {tx('امروز', 'Today')}
            </Button>
            <div className="w-[10.5rem]">
              <PreferredDateInput value={dayIso} onChange={setDayIso} className="h-10 rounded-xl" />
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card-muted)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={saveAndNew}
                onChange={(e) => setSaveAndNew(e.target.checked)}
                className="accent-teal-600"
              />
              {tx('ثبت و جدید', 'Save & new')}
            </label>
          </div>
        </div>
      </section>

      {/* Action selector + form */}
      <div className="space-y-4">
        <section className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {tx('عملیات سریع', 'Quick operations')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {tx('نوع عملیات را برای ثبت انتخاب کنید', 'Choose an operation to start an entry')}
              </p>
            </div>
          </div>
            <JournalActionSelector value={activeType} onChange={setActiveType} />
        </section>

        <div id="journal-entry" className="w-full">
          <JournalEntryPanel
          type={activeType}
          dayIso={dayIso}
          onDayChange={setDayIso}
          saveAndNew={saveAndNew}
          initialContractId={urlContractId}
          initialPartyId={urlPartyId}
          onSaved={(r) => {
            if (r.ok) {
              const book = companyBrandName(company, locale === 'en' ? 'en' : 'fa');
              setFlash(
                `${tx('ثبت شد در', 'Saved to')} ${book}${r.message ? `: ${r.message}` : ''}`
              );
              if (r.txnId) setDrawerTxnId(r.txnId);
            } else setFlash(r.message);
            window.setTimeout(() => setFlash(''), 2500);
          }}
          />
        </div>
      </div>
      {flash ? (
        <p className="text-center text-sm font-medium text-[var(--accent)]">{flash}</p>
      ) : null}

      {/* Today's table */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="journal-section-title text-sm font-extrabold text-[var(--text-primary)]">
              {tx('تراکنش‌های امروز', "Today's transactions")}
              <span className="ms-2 text-xs font-normal text-[var(--text-muted)]">
                ({filtered.length})
              </span>
            </h2>
            <p className="journal-section-hint mt-0.5 text-xs leading-5 text-[var(--text-muted)]">
              {tx('فهرست ثبت‌های همین روز — برای جزئیات روی ردیف کلیک کنید', 'Entries for this day — click a row for details')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              className="rounded-xl ps-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tx('جستجو…', 'Search…')}
            />
          </div>
          <select
            className="h-10 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-xs"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">{tx('همه انواع', 'All types')}</option>
            {availableTransactionTypes.map((t) => (
              <option key={t} value={t}>
                {typeLabel(t)}
              </option>
            ))}
          </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-10 text-center">
            <p className="text-sm text-[var(--text-muted)]">
              {tx('امروز هنوز تراکنشی ثبت نشده است.', 'No transactions posted for today yet.')}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3 rounded-xl"
              onClick={scrollToForm}
            >
              + {tx('ثبت عملیات', 'New entry')}
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
            <Table>
              <TableHeader>
                <TableRow className="h-9 bg-[var(--surface-secondary)] hover:bg-[var(--surface-secondary)]">
                  <TableHead>{tx('شماره', 'No.')}</TableHead>
                  <TableHead>{tx('زمان', 'Time')}</TableHead>
                  <TableHead>{tx('نوع', 'Type')}</TableHead>
                  <TableHead>{tx('طرف حساب', 'Party')}</TableHead>
                  <TableHead>{tx('شرح', 'Desc')}</TableHead>
                  <TableHead>{tx('مبلغ / مقدار', 'Amt / Qty')}</TableHead>
                  <TableHead>{tx('وضعیت', 'Status')}</TableHead>
                  <TableHead>{tx('کاربر', 'User')}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((t) => (
                  <TableRow
                    key={t.id}
                    className="h-10 cursor-pointer"
                    onClick={() => setDrawerTxnId(t.id)}
                  >
                    <TableCell className="py-1.5 font-semibold num text-[var(--accent)]">
                      {t.transactionNumber}
                    </TableCell>
                    <TableCell className="py-1.5 text-xs num text-[var(--text-muted)]">
                      {t.postedAt
                        ? new Date(t.postedAt).toLocaleTimeString(
                            locale === 'fa' ? 'fa-AF' : 'en-GB',
                            { hour: '2-digit', minute: '2-digit' }
                          )
                        : '—'}
                    </TableCell>
                    <TableCell className="py-1.5">
                      <span
                        className={cn(
                          'inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold',
                          typeBadgeClass(t.transactionType)
                        )}
                      >
                        {typeLabel(t.transactionType)}
                      </span>
                    </TableCell>
                    <TableCell className="py-1.5 text-xs">{partyCell(t)}</TableCell>
                    <TableCell className="max-w-[14rem] truncate py-1.5 text-xs text-[var(--text-muted)]">
                      {t.description || '—'}
                    </TableCell>
                    <TableCell className="py-1.5 text-xs font-semibold num">{measureCell(t)}</TableCell>
                    <TableCell className={cn('py-1.5 text-xs font-semibold', txnStatusTone(t.status))}>
                      {txnStatusLabel(t.status, locale)}
                    </TableCell>
                    <TableCell className="py-1.5 text-xs text-[var(--text-muted)]">
                      {t.createdBy}
                    </TableCell>
                    <TableCell className="py-1" onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 rounded-lg"
                          onClick={() => setDrawerTxnId(t.id)}
                          title={tx('جزئیات', 'Details')}
                        >
                          <Link2 className="h-3.5 w-3.5" />
                        </Button>
                        {t.status === 'posted' ? (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 rounded-lg text-[var(--danger)]"
                            onClick={() => reverseTxn(t.id, 'journal-user')}
                            title={tx('برگشت', 'Reverse')}
                          >
                            <Undo2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <RelatedRecordsDrawer
        transactionId={drawerTxnId}
        open={drawerTxnId != null}
        onClose={() => setDrawerTxnId(null)}
      />
    </PageShell>
  );
}
