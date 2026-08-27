'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { useI18n } from '@/lib/i18n/store';
import { useCompanyStore } from '@/lib/company-store';
import { useOpsStore, type OpsRow } from '@/lib/ops-store';
import { normalizeParty } from '@/lib/stock-lots';
import { runGlobalSearch } from '@/lib/global-search';
import type { SaleOrder } from '@/lib/sales-flow';

/** Stable empty refs — never use `?? []` inside zustand selectors (infinite loop). */
const EMPTY_ROWS: OpsRow[] = [];
const EMPTY_SALES: SaleOrder[] = [];

export function GlobalSearch() {
  const { t, tx } = useI18n();
  const router = useRouter();
  const { company } = useCompanyStore();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const contracts = useOpsStore((s) => s.contracts);
  const partiesRaw = useOpsStore((s) => s.lists.parties);
  const wagons = useOpsStore((s) => s.wagons);
  const customers = useOpsStore((s) => s.customers);
  const suppliers = useOpsStore((s) => s.suppliers);
  const invoices = useOpsStore((s) => s.purchaseInvoices);
  const orders = useOpsStore((s) => s.purchaseOrders);
  const companyPurchases = useOpsStore((s) => s.companyPurchases);
  const sales = useOpsStore((s) => s.saleOrders);

  const parties = useMemo(() => {
    const raw = partiesRaw ?? EMPTY_ROWS;
    return raw.map((r) => {
      const p = normalizeParty(r);
      return {
        id: p.id,
        number: p.number,
        contractNumber: p.contractNumber,
        supplierName: p.supplierName,
      };
    });
  }, [partiesRaw]);

  const hits = useMemo(
    () =>
      runGlobalSearch(q, {
        contracts,
        parties,
        wagons,
        customers,
        suppliers,
        invoices,
        orders,
        companyPurchases,
        sales: sales ?? EMPTY_SALES,
        company,
      }),
    [
      q,
      contracts,
      parties,
      wagons,
      customers,
      suppliers,
      invoices,
      orders,
      companyPurchases,
      sales,
      company,
    ]
  );

  useEffect(() => {
    const onFocusSearch = () => {
      wrapRef.current?.querySelector('input')?.focus();
      setOpen(true);
    };
    window.addEventListener('turkman:focus-search', onFocusSearch);
    return () => window.removeEventListener('turkman:focus-search', onFocusSearch);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        wrapRef.current?.querySelector('input')?.focus();
        setOpen(true);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDoc);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDoc);
    };
  }, []);

  return (
    <div ref={wrapRef} className="relative w-full max-w-xl">
      <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={tx('جستجوی قرارداد، پارتی، واگن، فاکتور…', 'Search contract, party, wagon, invoice…')}
        aria-label={t('search')}
        className="h-11 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] pe-16 ps-10 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-[var(--input-placeholder)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--focus-ring)]"
      />
      <kbd className="pointer-events-none absolute end-3 top-1/2 hidden -translate-y-1/2 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)] xl:inline">
        Ctrl K
      </kbd>

      {open && q.trim().length >= 2 && (
        <div className="absolute start-0 end-0 top-[calc(100%+6px)] z-50 max-h-80 overflow-auto rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-primary)]">
          {hits.length === 0 ? (
            <p className="px-4 py-3 text-sm opacity-60">{tx('نتیجه‌ای نیست', 'No results')}</p>
          ) : (
            <ul className="py-1">
              {hits.map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    className="flex w-full flex-col gap-0.5 px-4 py-2.5 text-start text-sm transition hover:bg-[var(--surface-secondary)]"
                    onClick={() => {
                      setOpen(false);
                      setQ('');
                      router.push(h.href);
                    }}
                  >
                    <span className="font-semibold">{h.title}</span>
                    <span className="text-xs text-[var(--text-muted)]">
                      {h.kind} · {h.subtitle}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
