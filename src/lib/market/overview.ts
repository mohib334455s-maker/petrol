/**
 * Unified market overview — FX + commodities.
 * Fetched server-side, cached, never invents fake live prices.
 */

export type AssetType = 'fx' | 'commodity';

export type MarketInstrument = {
  symbol: string;
  nameFa: string;
  nameEn: string;
  assetType: AssetType;
  price: number | null;
  currency: string;
  unit: string;
  change: number | null;
  changePercent: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  previousClose: number | null;
  history: number[];
  timestamp: string | null;
  marketStatus: 'open' | 'closed' | 'unknown' | 'unavailable';
  source: 'live' | 'stale' | 'unavailable';
  flagId?: 'usd' | 'aed' | 'eur' | 'try' | 'cny' | 'afn';
  icon?: 'gold' | 'brent' | 'wti' | 'gas';
};

export type MarketOverviewResponse = {
  fetchedAt: string;
  cacheAgeMs: number;
  status: 'live' | 'partial' | 'unavailable';
  stale: boolean;
  fx: MarketInstrument[];
  commodities: MarketInstrument[];
  messageFa?: string;
  messageEn?: string;
};

type YahooChart = {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        previousClose?: number;
        chartPreviousClose?: number;
        currency?: string;
        marketState?: string;
      };
      timestamp?: number[];
      indicators?: { quote?: Array<{ close?: Array<number | null> }> };
    }>;
  };
};

const FX_DEFS: Array<{
  yahoo: string;
  symbol: string;
  nameFa: string;
  nameEn: string;
  flagId: MarketInstrument['flagId'];
  decimals: number;
}> = [
  { yahoo: 'USDAFN=X', symbol: 'USD/AFN', nameFa: 'دالر / افغانی', nameEn: 'USD / AFN', flagId: 'afn', decimals: 2 },
  { yahoo: 'USDAED=X', symbol: 'USD/AED', nameFa: 'دالر / درهم', nameEn: 'USD / AED', flagId: 'aed', decimals: 4 },
  { yahoo: 'USDEUR=X', symbol: 'USD/EUR', nameFa: 'دالر / یورو', nameEn: 'USD / EUR', flagId: 'eur', decimals: 4 },
  { yahoo: 'USDTRY=X', symbol: 'USD/TRY', nameFa: 'دالر / لیر', nameEn: 'USD / TRY', flagId: 'try', decimals: 3 },
  { yahoo: 'USDCNY=X', symbol: 'USD/CNY', nameFa: 'دالر / یوان', nameEn: 'USD / CNY', flagId: 'cny', decimals: 4 },
];

const COMM_DEFS: Array<{
  yahoo: string;
  symbol: string;
  nameFa: string;
  nameEn: string;
  unit: string;
  icon: NonNullable<MarketInstrument['icon']>;
  decimals: number;
}> = [
  { yahoo: 'GC=F', symbol: 'XAUUSD', nameFa: 'طلا (انس)', nameEn: 'Gold (oz)', unit: 'USD/oz', icon: 'gold', decimals: 2 },
  { yahoo: 'BZ=F', symbol: 'BRENT', nameFa: 'برنت', nameEn: 'Brent Crude', unit: 'USD/bbl', icon: 'brent', decimals: 2 },
  { yahoo: 'CL=F', symbol: 'WTI', nameFa: 'WTI', nameEn: 'WTI Crude', unit: 'USD/bbl', icon: 'wti', decimals: 2 },
  { yahoo: 'NG=F', symbol: 'NATGAS', nameFa: 'گاز طبیعی', nameEn: 'Natural Gas', unit: 'USD/mmBtu', icon: 'gas', decimals: 3 },
];

const CACHE_TTL_MS = 45_000;
const STALE_AFTER_MS = 5 * 60_000;

type CacheEntry = {
  at: number;
  payload: MarketOverviewResponse;
};

let cache: CacheEntry | null = null;

async function fetchYahooChart(symbol: string, signal: AbortSignal): Promise<YahooChart | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=15m&range=1d`;
  try {
    const res = await fetch(url, {
      signal,
      cache: 'no-store',
      headers: { 'User-Agent': 'Mozilla/5.0 TurkmanERP/1.0' },
    });
    if (!res.ok) return null;
    return (await res.json()) as YahooChart;
  } catch {
    return null;
  }
}

function parseYahoo(
  data: YahooChart | null,
  decimals: number
): {
  price: number | null;
  change: number | null;
  changePercent: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  previousClose: number | null;
  history: number[];
  timestamp: string | null;
  marketStatus: MarketInstrument['marketStatus'];
} {
  const result = data?.chart?.result?.[0];
  if (!result) {
    return {
      price: null,
      change: null,
      changePercent: null,
      open: null,
      high: null,
      low: null,
      previousClose: null,
      history: [],
      timestamp: null,
      marketStatus: 'unavailable',
    };
  }
  const closes = (result.indicators?.quote?.[0]?.close ?? []).filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
  );
  const priceRaw = result.meta?.regularMarketPrice ?? closes[closes.length - 1] ?? null;
  if (!priceRaw || priceRaw <= 0) {
    return {
      price: null,
      change: null,
      changePercent: null,
      open: closes[0] ?? null,
      high: closes.length ? Math.max(...closes) : null,
      low: closes.length ? Math.min(...closes) : null,
      previousClose: null,
      history: closes.slice(-24),
      timestamp: null,
      marketStatus: 'unavailable',
    };
  }
  const price = Number(priceRaw.toFixed(decimals));
  const prev =
    result.meta?.previousClose ??
    result.meta?.chartPreviousClose ??
    closes[closes.length - 2] ??
    price;
  const previousClose = Number(Number(prev).toFixed(decimals));
  const change = Number((price - previousClose).toFixed(decimals));
  const changePercent = previousClose
    ? Number((((price - previousClose) / previousClose) * 100).toFixed(2))
    : null;
  const state = (result.meta?.marketState || '').toUpperCase();
  const marketStatus: MarketInstrument['marketStatus'] =
    state.includes('OPEN') || state === 'REGULAR'
      ? 'open'
      : state
        ? 'closed'
        : 'unknown';
  const ts =
    result.timestamp && result.timestamp.length
      ? new Date(result.timestamp[result.timestamp.length - 1]! * 1000).toISOString()
      : new Date().toISOString();

  const history =
    closes.length <= 24
      ? closes
      : closes.filter((_, i) => i % Math.ceil(closes.length / 24) === 0).slice(-24);

  const open = closes[0] != null ? Number(closes[0].toFixed(decimals)) : previousClose;
  const high = closes.length
    ? Number(Math.max(...closes, price).toFixed(decimals))
    : price;
  const low = closes.length
    ? Number(Math.min(...closes, price).toFixed(decimals))
    : price;

  return {
    price,
    change,
    changePercent,
    open,
    high,
    low,
    previousClose,
    history,
    timestamp: ts,
    marketStatus,
  };
}

function unavailableFx(def: (typeof FX_DEFS)[number]): MarketInstrument {
  return {
    symbol: def.symbol,
    nameFa: def.nameFa,
    nameEn: def.nameEn,
    assetType: 'fx',
    price: null,
    currency: 'USD',
    unit: def.symbol.split('/')[1] || '',
    change: null,
    changePercent: null,
    open: null,
    high: null,
    low: null,
    previousClose: null,
    history: [],
    timestamp: null,
    marketStatus: 'unavailable',
    source: 'unavailable',
    flagId: def.flagId,
  };
}

function unavailableComm(def: (typeof COMM_DEFS)[number]): MarketInstrument {
  return {
    symbol: def.symbol,
    nameFa: def.nameFa,
    nameEn: def.nameEn,
    assetType: 'commodity',
    price: null,
    currency: 'USD',
    unit: def.unit,
    change: null,
    changePercent: null,
    open: null,
    high: null,
    low: null,
    previousClose: null,
    history: [],
    timestamp: null,
    marketStatus: 'unavailable',
    source: 'unavailable',
    icon: def.icon,
  };
}

export async function fetchMarketOverview(force = false): Promise<MarketOverviewResponse> {
  const now = Date.now();
  if (!force && cache && now - cache.at < CACHE_TTL_MS) {
    return {
      ...cache.payload,
      cacheAgeMs: now - cache.at,
      stale: now - cache.at > STALE_AFTER_MS,
    };
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);

  try {
    const [fxCharts, commCharts] = await Promise.all([
      Promise.all(FX_DEFS.map((d) => fetchYahooChart(d.yahoo, ctrl.signal))),
      Promise.all(COMM_DEFS.map((d) => fetchYahooChart(d.yahoo, ctrl.signal))),
    ]);
    clearTimeout(timer);

    const fx: MarketInstrument[] = FX_DEFS.map((def, i) => {
      const parsed = parseYahoo(fxCharts[i], def.decimals);
      if (parsed.price == null) return unavailableFx(def);
      return {
        symbol: def.symbol,
        nameFa: def.nameFa,
        nameEn: def.nameEn,
        assetType: 'fx',
        price: parsed.price,
        currency: 'USD',
        unit: def.symbol.split('/')[1] || '',
        change: parsed.change,
        changePercent: parsed.changePercent,
        open: parsed.open,
        high: parsed.high,
        low: parsed.low,
        previousClose: parsed.previousClose,
        history: parsed.history,
        timestamp: parsed.timestamp,
        marketStatus: parsed.marketStatus,
        source: 'live',
        flagId: def.flagId,
      };
    });

    const commodities: MarketInstrument[] = COMM_DEFS.map((def, i) => {
      const parsed = parseYahoo(commCharts[i], def.decimals);
      if (parsed.price == null) return unavailableComm(def);
      return {
        symbol: def.symbol,
        nameFa: def.nameFa,
        nameEn: def.nameEn,
        assetType: 'commodity',
        price: parsed.price,
        currency: 'USD',
        unit: def.unit,
        change: parsed.change,
        changePercent: parsed.changePercent,
        open: parsed.open,
        high: parsed.high,
        low: parsed.low,
        previousClose: parsed.previousClose,
        history: parsed.history,
        timestamp: parsed.timestamp,
        marketStatus: parsed.marketStatus,
        source: 'live',
        icon: def.icon,
      };
    });

    const liveCount =
      fx.filter((x) => x.source === 'live').length +
      commodities.filter((x) => x.source === 'live').length;
    const total = fx.length + commodities.length;
    const status: MarketOverviewResponse['status'] =
      liveCount === 0 ? 'unavailable' : liveCount < total ? 'partial' : 'live';

    const payload: MarketOverviewResponse = {
      fetchedAt: new Date().toISOString(),
      cacheAgeMs: 0,
      status,
      stale: false,
      fx,
      commodities,
      messageFa:
        status === 'unavailable'
          ? 'دریافت نرخ بازار ناموفق بود'
          : status === 'partial'
            ? 'برخی نرخ‌ها موقتاً در دسترس نیستند'
            : undefined,
      messageEn:
        status === 'unavailable'
          ? 'Market data unavailable'
          : status === 'partial'
            ? 'Some quotes temporarily unavailable'
            : undefined,
    };

    // Keep previous live quotes if new fetch fully failed
    if (status === 'unavailable' && cache) {
      return {
        ...cache.payload,
        cacheAgeMs: now - cache.at,
        stale: true,
        status: 'unavailable',
        messageFa: 'آخرین داده ثبت‌شده — بروزرسانی ناموفق',
        messageEn: 'Showing last known data — refresh failed',
      };
    }

    cache = { at: now, payload };
    return payload;
  } catch {
    clearTimeout(timer);
    if (cache) {
      return {
        ...cache.payload,
        cacheAgeMs: now - cache.at,
        stale: true,
        status: 'unavailable',
        messageFa: 'آخرین داده ثبت‌شده — بروزرسانی ناموفق',
        messageEn: 'Showing last known data — refresh failed',
      };
    }
    return {
      fetchedAt: new Date().toISOString(),
      cacheAgeMs: 0,
      status: 'unavailable',
      stale: true,
      fx: FX_DEFS.map(unavailableFx),
      commodities: COMM_DEFS.map(unavailableComm),
      messageFa: 'داده موقتاً در دسترس نیست',
      messageEn: 'Market data temporarily unavailable',
    };
  }
}
