'use client';

import { useEffect, useState, type SVGProps } from 'react';
import { ExternalLink, TrendingDown, TrendingUp, X } from 'lucide-react';
import { buildSpotQuotes, type SpotQuote } from '@/lib/market-prices';
import { useI18n } from '@/lib/i18n/store';
import { cn, formatNumber } from '@/lib/utils';

function GoldBarIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M4.5 16.5 7 9.5h10l2.5 7H4.5Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M7 9.5h10L15.2 5.8a1 1 0 0 0-.9-.55H9.7a1 1 0 0 0-.9.55L7 9.5Z"
        fill="currentColor"
        fillOpacity="0.35"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M6 13.2h12" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.55" />
    </svg>
  );
}

function OilBarrelIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <ellipse cx="12" cy="5.5" rx="6.5" ry="2.2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M5.5 5.5v11c0 1.2 2.9 2.2 6.5 2.2s6.5-1 6.5-2.2v-11"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M5.5 10c0 1.2 2.9 2.2 6.5 2.2s6.5-1 6.5-2.2"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeOpacity="0.7"
      />
      <path
        d="M5.5 14c0 1.2 2.9 2.2 6.5 2.2s6.5-1 6.5-2.2"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeOpacity="0.55"
      />
    </svg>
  );
}

function NaturalGasIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M12 3.5c2.2 2.4 4.8 4.6 4.8 8.1a4.8 4.8 0 1 1-9.6 0c0-3.5 2.6-5.7 4.8-8.1Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M12 14.2c.9-.2 1.7-.9 1.7-1.9 0-1.1-.8-1.8-1.7-2.5-.9.7-1.7 1.4-1.7 2.5 0 1 .8 1.7 1.7 1.9Z"
        fill="currentColor"
        fillOpacity="0.45"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}

const ICONS = { gold: GoldBarIcon, oil: OilBarrelIcon, gas: NaturalGasIcon } as const;

const VISUAL = {
  gold: {
    icon: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    spark: 'var(--warning)',
    soft: 'text-amber-700/80 dark-theme:text-amber-200/80',
  },
  oil: {
    icon: 'bg-[var(--surface-secondary)] text-[var(--text-primary)]',
    spark: 'var(--success)',
    soft: 'text-slate-600',
  },
  gas: {
    icon: 'bg-[var(--info-soft)] text-[var(--info)]',
    spark: 'var(--info)',
    soft: 'text-cyan-800/70',
  },
} as const;

function sparkPoints(seed: number, up: boolean): string {
  const pts: string[] = [];
  let v = 28;
  for (let i = 0; i < 18; i++) {
    const wave = Math.sin(i * 0.55 + seed) * 6 + Math.cos(i * 0.3 + seed * 2) * 3;
    const drift = up ? i * 0.55 : -i * 0.4;
    v = Math.min(36, Math.max(6, 22 + wave + drift * 0.35));
    pts.push(`${i * 6},${(42 - v).toFixed(1)}`);
  }
  return pts.join(' ');
}

function Sparkline({ seed, up, color }: { seed: number; up: boolean; color: string }) {
  const points = sparkPoints(seed, up);
  return (
    <svg viewBox="0 0 102 42" className="h-10 w-full" preserveAspectRatio="none" aria-hidden>
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={points}
      />
    </svg>
  );
}

function useSpotQuotes() {
  const [quotes, setQuotes] = useState<SpotQuote[]>(() => buildSpotQuotes());

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch('/api/market-prices', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { quotes?: SpotQuote[] };
        if (alive && data.quotes?.length) setQuotes(data.quotes);
      } catch {
        if (alive) setQuotes(buildSpotQuotes());
      }
    };
    void load();
    const id = window.setInterval(load, 60_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  return quotes;
}

function AnalysisPanel({ quote, onClose }: { quote: SpotQuote; onClose: () => void }) {
  const { locale, tx } = useI18n();
  const up = quote.changePct >= 0;
  const reasons = locale === 'en' ? quote.reasonsEn : quote.reasonsFa;
  const refs = locale === 'en' ? quote.refsEn : quote.refsFa;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--text-primary)]/55 p-3 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal
        className="dash-glass max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[var(--radius-card)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative overflow-hidden px-5 pb-4 pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  'flex h-12 w-12 items-center justify-center rounded-2xl',
                  VISUAL[quote.id].icon
                )}
              >
                {(() => {
                  const Icon = ICONS[quote.id];
                  return <Icon className="h-6 w-6" />;
                })()}
              </span>
              <div>
                <p className="text-base font-extrabold text-[var(--ink)]">
                  {locale === 'en' ? quote.en : quote.fa}
                </p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  {locale === 'en' ? quote.unitEn : quote.unitFa}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={tx('بستن', 'Close')}
              className="rounded-xl p-2 text-[var(--muted)] hover:bg-[var(--brand-soft)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
            <p className="text-3xl font-extrabold tracking-tight num text-[var(--ink)]">
              {formatNumber(quote.price, quote.id === 'gas' ? 3 : 2)}
              <span className="ms-2 text-sm font-semibold text-[var(--muted)]">USD</span>
            </p>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-sm font-bold',
                up ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
              )}
            >
              {up ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
              <span className="num">
                {up ? '+' : ''}
                {formatNumber(quote.changePct, 2)}%
              </span>
            </span>
          </div>
        </div>

        <div className="space-y-4 border-t border-[var(--border)] px-5 py-5">
          <section>
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
              {tx('تحلیل خلاصه', 'Summary analysis')}
            </p>
            <p className="mt-2 text-sm leading-7 text-[var(--ink)]">
              {locale === 'en' ? quote.summaryEn : quote.summaryFa}
            </p>
          </section>
          <section>
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
              {tx('محرک‌های اصلی', 'Key drivers')}
            </p>
            <ul className="mt-2 space-y-2">
              {reasons.map((r) => (
                <li
                  key={r}
                  className="rounded-xl border border-[var(--border)] bg-[var(--card-muted)] px-3 py-2.5 text-sm leading-6 text-[var(--ink)]"
                >
                  {r}
                </li>
              ))}
            </ul>
          </section>
          <div className="grid gap-3 sm:grid-cols-2">
            <section className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3">
              <p className="text-xs font-bold text-emerald-400">{tx('چشم‌انداز', 'Outlook')}</p>
              <p className="mt-1.5 text-sm leading-6 text-[var(--ink)]">
                {locale === 'en' ? quote.outlookEn : quote.outlookFa}
              </p>
            </section>
            <section className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3">
              <p className="text-xs font-bold text-amber-400">{tx('ریسک', 'Risk')}</p>
              <p className="mt-1.5 text-sm leading-6 text-[var(--ink)]">
                {locale === 'en' ? quote.riskEn : quote.riskFa}
              </p>
            </section>
          </div>
          <section>
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
              {tx('منابع مرجع', 'Reference sources')}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {refs.map((ref) => (
                <span
                  key={ref}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-[11px] font-semibold text-[var(--muted)]"
                >
                  <ExternalLink className="h-3 w-3" />
                  {ref}
                </span>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function MarketSpotCards({ className }: { className?: string }) {
  const { locale, tx } = useI18n();
  const quotes = useSpotQuotes();
  const [openId, setOpenId] = useState<SpotQuote['id'] | null>(null);
  const selected = quotes.find((q) => q.id === openId) ?? null;

  return (
    <>
      <div className={cn('grid gap-4 md:grid-cols-3', className)}>
        {quotes.map((q, idx) => {
          const Icon = ICONS[q.id];
          const v = VISUAL[q.id];
          const up = q.changePct >= 0;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setOpenId(q.id)}
              className="group text-start"
            >
              <div className="dash-glass relative overflow-hidden rounded-[var(--radius-card)] p-5 transition group-hover:-translate-y-0.5">
                <div className="pointer-events-none absolute -end-6 -top-8 h-28 w-28 rounded-full bg-[var(--brand)]/10 blur-2xl" />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        'flex h-12 w-12 items-center justify-center rounded-[var(--radius-control)] shadow-[var(--shadow-card)]',
                        v.icon
                      )}
                    >
                      <Icon className="h-6 w-6" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-[var(--ink)]">
                        {locale === 'en' ? q.en : q.fa}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                        {locale === 'en' ? q.unitEn : q.unitFa}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold',
                      up ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                    )}
                  >
                    {up ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                    <span className="num">
                      {up ? '+' : ''}
                      {formatNumber(q.changePct, 2)}%
                    </span>
                  </span>
                </div>

                <div className="relative mt-4 flex items-end justify-between gap-3">
                  <p className="text-[1.85rem] font-extrabold tracking-tight num text-[var(--gold)]">
                    {formatNumber(q.price, q.id === 'gas' ? 3 : 2)}
                    <span className="ms-1.5 text-xs font-semibold text-[var(--muted)]">USD</span>
                  </p>
                  <div className="w-[42%] min-w-[100px]">
                    <Sparkline seed={idx * 17 + q.price} up={up} color={v.spark} />
                  </div>
                </div>
                <p className="relative mt-3 text-[11px] font-semibold text-[var(--brand)]">
                  {tx('مشاهده تحلیل کامل ←', 'View full analysis →')}
                </p>
              </div>
            </button>
          );
        })}
      </div>
      {selected ? <AnalysisPanel quote={selected} onClose={() => setOpenId(null)} /> : null}
    </>
  );
}

/** @deprecated hero panel kept for compatibility — unused on new dashboard */
export function MarketSpotHeroPanel({ className }: { className?: string }) {
  return <MarketSpotCards className={className} />;
}
