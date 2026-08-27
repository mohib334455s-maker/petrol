'use client';

import { useCallback, useEffect, useMemo, useState, type SVGProps } from 'react';
import Link from 'next/link';
import { RefreshCw, TrendingDown, TrendingUp, Minus, X, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Sparkline } from '@/components/shared/sparkline';
import type { MarketInstrument, MarketOverviewResponse } from '@/lib/market/overview';
import { useI18n } from '@/lib/i18n/store';
import { cn, formatNumber } from '@/lib/utils';

function GoldBarIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M4.5 16.5 7 9.5h10l2.5 7H4.5Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M7 9.5h10L15.2 5.8a1 1 0 0 0-.9-.55H9.7a1 1 0 0 0-.9.55L7 9.5Z"
        fill="currentColor"
        fillOpacity="0.32"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function OilBarrelIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <ellipse cx="12" cy="5.5" rx="6.5" ry="2.2" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M5.5 5.5v11c0 1.2 2.9 2.2 6.5 2.2s6.5-1 6.5-2.2v-11"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M5.5 11.5c0 1 2.9 1.8 6.5 1.8s6.5-.8 6.5-1.8"
        stroke="currentColor"
        strokeWidth="1.5"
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
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const ICONS = {
  gold: GoldBarIcon,
  brent: OilBarrelIcon,
  wti: OilBarrelIcon,
  gas: NaturalGasIcon,
} as const;

const THEME = {
  gold: {
    icon: 'bg-amber-50 text-amber-700',
    card: '',
    chart: 'var(--warning)',
    chartUp: 'var(--success)',
    chartDown: 'var(--danger)',
    ring: 'hover:border-amber-300',
  },
  brent: {
    icon: 'bg-blue-50 text-blue-700',
    card: '',
    chart: 'var(--info)',
    chartUp: 'var(--success)',
    chartDown: 'var(--danger)',
    ring: 'hover:border-blue-300',
  },
  wti: {
    icon: 'bg-orange-50 text-orange-700',
    card: '',
    chart: 'var(--warning)',
    chartUp: 'var(--success)',
    chartDown: 'var(--danger)',
    ring: 'hover:border-orange-300',
  },
  gas: {
    icon: 'bg-teal-50 text-teal-700',
    card: '',
    chart: 'var(--accent)',
    chartUp: 'var(--success)',
    chartDown: 'var(--danger)',
    ring: 'hover:border-teal-300',
  },
} as const;

const DASH_SYMBOLS = ['XAUUSD', 'BRENT', 'NATGAS'] as const;

function ChangeBadge({ pct }: { pct: number | null }) {
  if (pct == null) {
    return <span className="text-[11px] font-semibold text-[var(--text-muted)]">—</span>;
  }
  const up = pct > 0;
  const flat = pct === 0;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-bold num backdrop-blur-sm',
        flat && 'bg-[var(--surface-secondary)] text-[var(--text-muted)]',
        up && 'bg-emerald-500/12 text-emerald-700',
        !up && !flat && 'bg-rose-500/12 text-rose-700'
      )}
    >
      {!flat ? (up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />) : null}
      {up ? '+' : ''}
      {formatNumber(pct, 2)}%
    </span>
  );
}

function formatClock(iso: string | null, locale: string) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleTimeString(locale === 'en' ? 'en-GB' : 'fa-AF', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function timeAgo(iso: string | null, locale: string) {
  if (!iso) return '—';
  const sec = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (sec < 60) return locale === 'en' ? `${sec}s ago` : `${sec} ثانیه قبل`;
  const m = Math.floor(sec / 60);
  return locale === 'en' ? `${m}m ago` : `${m} دقیقه قبل`;
}

type TrendDirection = 'up' | 'down' | 'neutral';
type TrendStrength = 'strong' | 'moderate' | 'weak';

type TrendAnalysis = {
  direction: TrendDirection;
  strength: TrendStrength;
  headlineFa: string;
  headlineEn: string;
  summaryFa: string;
  summaryEn: string;
  bulletsFa: string[];
  bulletsEn: string[];
  rangePosition: number | null;
  sessionChangePct: number | null;
  intradaySlopePct: number | null;
  vsPrevClosePct: number | null;
};

function trendStrengthLabel(strength: TrendStrength, locale: string) {
  if (locale === 'en') {
    return strength === 'strong' ? 'Strong' : strength === 'moderate' ? 'Moderate' : 'Mild';
  }
  return strength === 'strong' ? 'قوی' : strength === 'moderate' ? 'متوسط' : 'ملایم';
}

function analyzeTrend(item: MarketInstrument): TrendAnalysis | null {
  if (item.price == null) return null;

  const history = item.history.filter((v) => Number.isFinite(v) && v > 0);
  const sessionChangePct = item.changePercent;
  let intradaySlopePct: number | null = null;
  if (history.length >= 2) {
    const first = history[0]!;
    const last = history[history.length - 1]!;
    intradaySlopePct = Number((((last - first) / first) * 100).toFixed(2));
  }

  const vsPrevClosePct =
    item.previousClose && item.previousClose > 0
      ? Number((((item.price - item.previousClose) / item.previousClose) * 100).toFixed(2))
      : sessionChangePct;

  const combined =
    (vsPrevClosePct ?? 0) * 0.55 + (intradaySlopePct ?? 0) * 0.35 + (sessionChangePct ?? 0) * 0.1;

  const direction: TrendDirection =
    combined > 0.12 ? 'up' : combined < -0.12 ? 'down' : 'neutral';
  const abs = Math.abs(combined);
  const strength: TrendStrength = abs > 0.75 ? 'strong' : abs > 0.28 ? 'moderate' : 'weak';

  let rangePosition: number | null = null;
  if (item.high != null && item.low != null && item.high > item.low) {
    rangePosition = Math.min(100, Math.max(0, ((item.price - item.low) / (item.high - item.low)) * 100));
  }

  const isGold = item.symbol === 'XAUUSD';
  const headlineFa =
    direction === 'up'
      ? isGold
        ? 'روند صعودی — فشار خرید در انس جهانی'
        : 'روند صعودی'
      : direction === 'down'
        ? isGold
          ? 'روند نزولی — فشار فروش در انس جهانی'
          : 'روند نزولی'
        : isGold
          ? 'روند خنثی — انس جهانی در محدوده'
          : 'روند خنثی';
  const headlineEn =
    direction === 'up'
      ? isGold
        ? 'Bullish — buying pressure on global ounce'
        : 'Uptrend'
      : direction === 'down'
        ? isGold
          ? 'Bearish — selling pressure on global ounce'
          : 'Downtrend'
        : isGold
          ? 'Neutral — global ounce in range'
          : 'Sideways';

  const summaryFa =
    direction === 'up'
      ? `قیمت نسبت به بسته قبلی ${vsPrevClosePct != null && vsPrevClosePct >= 0 ? '+' : ''}${formatNumber(vsPrevClosePct ?? 0, 2)}٪ است و حرکت درون‌روزی ${intradaySlopePct != null && intradaySlopePct >= 0 ? '+' : ''}${formatNumber(intradaySlopePct ?? 0, 2)}٪ نشان می‌دهد خریداران فعلاً برتری دارند.`
      : direction === 'down'
        ? `قیمت نسبت به بسته قبلی ${formatNumber(vsPrevClosePct ?? 0, 2)}٪ است و شیب درون‌روزی ${formatNumber(intradaySlopePct ?? 0, 2)}٪ فشار فروش را تأیید می‌کند.`
        : `تغییر روزانه محدود (${formatNumber(vsPrevClosePct ?? 0, 2)}٪) — بازار در انتظار سیگنال جهت‌دار.`;

  const summaryEn =
    direction === 'up'
      ? `Price is ${vsPrevClosePct != null && vsPrevClosePct >= 0 ? '+' : ''}${formatNumber(vsPrevClosePct ?? 0, 2)}% vs prior close; intraday slope ${intradaySlopePct != null && intradaySlopePct >= 0 ? '+' : ''}${formatNumber(intradaySlopePct ?? 0, 2)}% suggests buyers have the edge.`
      : direction === 'down'
        ? `Price is ${formatNumber(vsPrevClosePct ?? 0, 2)}% vs prior close; intraday slope ${formatNumber(intradaySlopePct ?? 0, 2)}% confirms selling pressure.`
        : `Day change is limited (${formatNumber(vsPrevClosePct ?? 0, 2)}%) — market is waiting for a clearer direction.`;

  const bulletsFa: string[] = [];
  const bulletsEn: string[] = [];

  if (rangePosition != null) {
    const zone =
      rangePosition >= 66 ? 'نزدیک سقف روز' : rangePosition <= 33 ? 'نزدیک کف روز' : 'میانه محدوده روز';
    bulletsFa.push(`موقعیت در محدوده روز: ${formatNumber(rangePosition, 0)}٪ (${zone})`);
    bulletsEn.push(
      `Intraday range position: ${formatNumber(rangePosition, 0)}% (${
        rangePosition >= 66 ? 'near day high' : rangePosition <= 33 ? 'near day low' : 'mid-range'
      })`
    );
  }
  if (item.open != null) {
    const vsOpen = item.open > 0 ? ((item.price - item.open) / item.open) * 100 : 0;
    bulletsFa.push(
      `نسبت به بازگشایی: ${vsOpen >= 0 ? '+' : ''}${formatNumber(vsOpen, 2)}٪`
    );
    bulletsEn.push(`Vs session open: ${vsOpen >= 0 ? '+' : ''}${formatNumber(vsOpen, 2)}%`);
  }
  if (item.high != null && item.low != null) {
    bulletsFa.push(
      `محدوده روز: ${formatNumber(item.low, 2)} – ${formatNumber(item.high, 2)} ${item.unit}`
    );
    bulletsEn.push(
      `Day range: ${formatNumber(item.low, 2)} – ${formatNumber(item.high, 2)} ${item.unit}`
    );
  }
  bulletsFa.push(`قدرت روند: ${trendStrengthLabel(strength, 'fa')}`);
  bulletsEn.push(`Trend strength: ${trendStrengthLabel(strength, 'en')}`);

  return {
    direction,
    strength,
    headlineFa,
    headlineEn,
    summaryFa,
    summaryEn,
    bulletsFa,
    bulletsEn,
    rangePosition,
    sessionChangePct,
    intradaySlopePct,
    vsPrevClosePct,
  };
}

function TrendHero({
  analysis,
  locale,
  theme,
}: {
  analysis: TrendAnalysis;
  locale: string;
  theme: (typeof THEME)[keyof typeof THEME];
}) {
  const isFa = locale !== 'en';
  const Icon =
    analysis.direction === 'up'
      ? ArrowUpRight
      : analysis.direction === 'down'
        ? ArrowDownRight
        : Minus;
  const tone =
    analysis.direction === 'up'
      ? 'border-emerald-500/30 bg-emerald-500/8 text-emerald-800'
      : analysis.direction === 'down'
        ? 'border-rose-500/30 bg-rose-500/8 text-rose-800'
        : 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]';

  return (
    <div className={cn('rounded-2xl border p-4', tone)}>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
            analysis.direction === 'up' && 'bg-emerald-500/15 text-emerald-700',
            analysis.direction === 'down' && 'bg-rose-500/15 text-rose-700',
            analysis.direction === 'neutral' && 'bg-[var(--card-muted)] text-[var(--text-muted)]'
          )}
        >
          <Icon className="h-5 w-5" strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold leading-snug">
            {isFa ? analysis.headlineFa : analysis.headlineEn}
          </p>
          <p className="mt-1.5 text-[12px] leading-6 opacity-90">
            {isFa ? analysis.summaryFa : analysis.summaryEn}
          </p>
        </div>
      </div>
      {analysis.rangePosition != null ? (
        <div className="mt-4">
          <div className="mb-1.5 flex justify-between text-[10px] font-semibold text-[var(--text-muted)]">
            <span>{isFa ? 'کف روز' : 'Day low'}</span>
            <span className="num">{formatNumber(analysis.rangePosition, 0)}%</span>
            <span>{isFa ? 'سقف روز' : 'Day high'}</span>
          </div>
          <div className="relative h-2 overflow-hidden rounded-full bg-[var(--border)]">
            <div
              className="absolute inset-y-0 start-0 rounded-full opacity-40"
              style={{
                width: '100%',
                background: `linear-gradient(to right, ${theme.chartDown}, ${theme.chartUp})`,
              }}
            />
            <div
              className="absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
              style={{
                insetInlineStart: `calc(${analysis.rangePosition}% - 7px)`,
                backgroundColor:
                  analysis.direction === 'up'
                    ? 'var(--success)'
                    : analysis.direction === 'down'
                      ? 'var(--danger)'
                      : 'var(--text-muted)',
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CommodityCard({
  item,
  locale,
  detail,
  onOpen,
}: {
  item: MarketInstrument;
  locale: string;
  detail?: string | null;
  onOpen: () => void;
}) {
  const unavailable = item.price == null;
  const Icon = item.icon ? ICONS[item.icon] : null;
  const theme = item.icon ? THEME[item.icon] : THEME.gold;
  const up = (item.changePercent ?? 0) >= 0;
  const sparkColor = unavailable ? theme.chart : up ? theme.chartUp : theme.chartDown;
  const decimals = item.unit.includes('mmBtu') ? 3 : 2;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'group relative flex min-h-[168px] flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-0 text-start transition',
        theme.card,
        theme.ring
      )}
    >
      <div className="relative z-10 flex flex-1 flex-col p-4 pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {Icon ? (
              <span
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                  theme.icon
                )}
              >
                <Icon className="h-5 w-5" />
              </span>
            ) : null}
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-[var(--text-primary)]">
                {locale === 'en' ? item.nameEn : item.nameFa}
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] num">
                {item.symbol}
              </p>
            </div>
          </div>
          <ChangeBadge pct={item.changePercent} />
        </div>

        <div className="mt-4 min-w-0">
          {unavailable ? (
            <p className="text-sm font-bold leading-snug text-[var(--text-muted)]">
              {locale === 'en' ? 'Temporarily unavailable' : 'داده موقتاً در دسترس نیست'}
            </p>
          ) : (
            <p className="text-[1.85rem] font-extrabold leading-none tracking-tight num text-[var(--text-primary)] sm:text-[2rem]">
              ${formatNumber(item.price!, decimals)}
              <span className="ms-1.5 align-middle text-[10px] font-semibold text-[var(--text-muted)]">
                {item.unit}
              </span>
            </p>
          )}
          <p className="mt-1.5 text-[10px] text-[var(--text-muted)]">
            {locale === 'en' ? 'Updated' : 'آخرین بروزرسانی'}:{' '}
            <span className="num font-medium">{formatClock(item.timestamp, locale)}</span>
            {detail ? <span className="num"> · {detail}</span> : null}
          </p>
        </div>
      </div>

      <div className="relative mt-auto h-14 w-full shrink-0 px-3 pb-3">
        {!unavailable && item.history.length > 1 ? (
            <div className="h-full w-full opacity-80">
              <Sparkline
                points={item.history}
                color={sparkColor}
                className="h-full w-full"
                strokeWidth={1.8}
              />
            </div>
        ) : (
          <div className="flex h-full items-center justify-center text-[10px] text-[var(--text-muted)]">
            —
          </div>
        )}
      </div>

    </button>
  );
}

function DetailDrawer({
  item,
  locale,
  closeLabel,
  onClose,
}: {
  item: MarketInstrument;
  locale: string;
  closeLabel: string;
  onClose: () => void;
}) {
  const decimals = item.unit.includes('mmBtu') ? 3 : 2;
  const theme = item.icon ? THEME[item.icon] : THEME.gold;
  const up = (item.changePercent ?? 0) >= 0;
  const sparkColor = up ? theme.chartUp : theme.chartDown;
  const analysis = useMemo(() => analyzeTrend(item), [item]);
  const isGold = item.symbol === 'XAUUSD';
  const isFa = locale !== 'en';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 sm:items-center">
      <button type="button" className="absolute inset-0" aria-label={closeLabel} onClick={onClose} />
      <div className="relative z-10 max-h-[min(92vh,720px)] w-full max-w-lg overflow-y-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow-modal)]">
        <div className="px-5 pt-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-base font-extrabold text-[var(--text-primary)]">
                {isFa ? item.nameFa : item.nameEn}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                <span className="num">{item.symbol}</span>
                {isGold ? (
                  <span>
                    {' '}
                    · {isFa ? 'انس جهانی (XAU/USD)' : 'Global ounce (XAU/USD)'}
                  </span>
                ) : null}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-secondary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {item.price == null ? (
            <p className="mt-6 pb-5 text-sm text-[var(--text-muted)]">
              {isFa ? 'داده موقتاً در دسترس نیست' : 'Temporarily unavailable'}
            </p>
          ) : (
            <div className="mt-4 flex items-end justify-between gap-3 pb-2">
              <div>
                <p className="text-3xl font-extrabold num text-[var(--text-primary)]">
                  ${formatNumber(item.price, decimals)}
                </p>
                {item.change != null ? (
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {isFa ? 'تغییر روز' : 'Day change'}:{' '}
                    <span
                      className={cn(
                        'num font-bold',
                        (item.change ?? 0) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      )}
                    >
                      {item.change >= 0 ? '+' : ''}
                      {formatNumber(item.change, decimals)} ({item.changePercent != null && item.changePercent >= 0 ? '+' : ''}
                      {formatNumber(item.changePercent ?? 0, 2)}%)
                    </span>
                  </p>
                ) : null}
              </div>
              <ChangeBadge pct={item.changePercent} />
            </div>
          )}
        </div>
        {item.price != null ? (
          <div className="space-y-4 px-5 pb-5">
            {analysis ? <TrendHero analysis={analysis} locale={locale} theme={theme} /> : null}
            {item.history.length > 1 ? (
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  {isFa ? 'نمودار درون‌روزی' : 'Intraday chart'}
                </p>
                <div className="h-28 rounded-2xl border border-[var(--border)] bg-[var(--card-muted)]/50 px-2 pt-3">
                  <Sparkline points={item.history} color={sparkColor} className="h-full" strokeWidth={2.8} />
                </div>
              </div>
            ) : null}
            {analysis ? (
              <ul className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card-muted)]/40 p-3.5">
                <p className="text-[11px] font-bold text-[var(--text-secondary)]">
                  {isFa ? 'جمع‌بندی تحلیل' : 'Analysis summary'}
                </p>
                {(isFa ? analysis.bulletsFa : analysis.bulletsEn).map((line) => (
                  <li key={line} className="flex gap-2 text-[12px] leading-6 text-[var(--text-secondary)]">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
                    {line}
                  </li>
                ))}
              </ul>
            ) : null}
            <dl className="grid grid-cols-2 gap-2 text-xs">
              {[
                [isFa ? 'بازگشایی' : 'Open', item.open],
                [isFa ? 'بالا' : 'High', item.high],
                [isFa ? 'پایین' : 'Low', item.low],
                [isFa ? 'بسته قبلی' : 'Prev close', item.previousClose],
              ].map(([label, val]) => (
                <div
                  key={String(label)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--card-muted)] px-3 py-2"
                >
                  <dt className="text-[var(--text-muted)]">{label}</dt>
                  <dd className="mt-0.5 font-bold num text-[var(--text-primary)]">
                    {val == null ? '—' : `$${formatNumber(Number(val), decimals)}`}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-[11px] text-[var(--text-muted)]">
              {isFa ? 'بروزرسانی' : 'Updated'}: {timeAgo(item.timestamp, locale)} · Yahoo Finance
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function MarketOverviewPanel({ className }: { className?: string }) {
  const { locale, tx } = useI18n();
  const [data, setData] = useState<MarketOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tick, setTick] = useState(0);
  const [detail, setDetail] = useState<MarketInstrument | null>(null);

  const load = useCallback(async (force = false) => {
    try {
      if (force) setRefreshing(true);
      const res = await fetch(`/api/market/overview${force ? '?refresh=1' : ''}`, {
        cache: 'no-store',
      });
      const json = (await res.json()) as MarketOverviewResponse;
      setData(json);
    } catch {
      setData((prev) =>
        prev
          ? { ...prev, stale: true, status: 'unavailable' }
          : {
              fetchedAt: new Date().toISOString(),
              cacheAgeMs: 0,
              status: 'unavailable',
              stale: true,
              fx: [],
              commodities: [],
              messageFa: 'داده بازار موقتاً در دسترس نیست',
              messageEn: 'Market data temporarily unavailable',
            }
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch synchronizes remote market state.
    void load();
    const id = window.setInterval(() => void load(false), 45_000);
    const tickId = window.setInterval(() => setTick((t) => t + 1), 5_000);
    return () => {
      window.clearInterval(id);
      window.clearInterval(tickId);
    };
  }, [load]);

  const cards = useMemo(() => {
    const list = data?.commodities ?? [];
    return DASH_SYMBOLS.map((sym) => list.find((c) => c.symbol === sym)).filter(
      Boolean
    ) as MarketInstrument[];
  }, [data]);

  const wti = data?.commodities?.find((c) => c.symbol === 'WTI');
  const oilDetail = wti?.price != null ? `WTI ${formatNumber(wti.price, 2)}` : null;
  const live = data?.status === 'live' && !data.stale;
  void tick;

  return (
    <section className={cn('rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-4', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
            {tx('بازار امروز', 'Market today')}
          </h3>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold',
              live
                ? 'bg-emerald-500/12 text-emerald-700'
                : 'bg-[var(--surface-secondary)] text-[var(--text-muted)]'
            )}
          >
            <i
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                live ? 'bg-emerald-500 animate-pulse' : 'bg-[var(--text-muted)]'
              )}
            />
            {live
              ? tx('زنده', 'Live')
              : data?.stale
                ? tx(
                    `آخرین بروزرسانی ${timeAgo(data.fetchedAt, locale)}`,
                    `Updated ${timeAgo(data.fetchedAt, locale)}`
                  )
                : tx('آفلاین', 'Offline')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            className="inline-flex h-8 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-2.5 text-[11px] font-bold text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)]"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
            {tx('بروزرسانی', 'Refresh')}
          </button>
          <Link
            href="/dashboard/exchange"
            className="text-[11px] font-bold text-[var(--accent)] hover:underline"
          >
            {tx('صرافی و بانک', 'Exchange & banks')}
          </Link>
        </div>
      </div>

      {(data?.status === 'unavailable' || data?.messageFa) && !cards.some((c) => c.price != null) ? (
        <p className="mt-3 text-xs text-[var(--warning)]">
          {locale === 'en'
            ? data?.messageEn || 'Market data temporarily unavailable'
            : data?.messageFa || 'داده بازار موقتاً در دسترس نیست'}
        </p>
      ) : null}

      <div className="mt-4">
        {loading && !data ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-[168px] animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]"
              />
            ))}
          </div>
        ) : cards.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-sm text-[var(--text-muted)]">
            {tx('داده بازار موقتاً در دسترس نیست', 'Market data temporarily unavailable')}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((item) => (
              <CommodityCard
                key={item.symbol}
                item={item}
                locale={locale}
                detail={item.symbol === 'BRENT' ? oilDetail : null}
                onOpen={() => setDetail(item)}
              />
            ))}
          </div>
        )}
      </div>

      {detail ? (
        <DetailDrawer
          item={detail}
          locale={locale}
          closeLabel={tx('بستن', 'Close')}
          onClose={() => setDetail(null)}
        />
      ) : null}
    </section>
  );
}
