/** Spot market prices for dashboard (gold, oil, gas). */

export type SpotInstrument = 'gold' | 'oil' | 'gas';

export type SpotQuote = {
  id: SpotInstrument;
  fa: string;
  en: string;
  unitFa: string;
  unitEn: string;
  price: number;
  currency: string;
  changePct: number;
  changeAbs: number;
  updatedAt: string;
  source: 'live' | 'reference';
  sourceLabelFa: string;
  sourceLabelEn: string;
  reasonsFa: string[];
  reasonsEn: string[];
  summaryFa: string;
  summaryEn: string;
  outlookFa: string;
  outlookEn: string;
  riskFa: string;
  riskEn: string;
  refsFa: string[];
  refsEn: string[];
};

const META: Record<
  SpotInstrument,
  { price: number; fa: string; en: string; unitFa: string; unitEn: string }
> = {
  gold: {
    price: 2648.5,
    fa: 'طلا (انس جهانی)',
    en: 'Gold (spot oz)',
    unitFa: 'دالر / اونس',
    unitEn: 'USD / oz',
  },
  oil: {
    price: 78.42,
    fa: 'تیل خام (برنت)',
    en: 'Brent crude oil',
    unitFa: 'دالر / بشکه',
    unitEn: 'USD / bbl',
  },
  gas: {
    price: 3.18,
    fa: 'گاز طبیعی',
    en: 'Natural gas',
    unitFa: 'دالر / mmBtu',
    unitEn: 'USD / mmBtu',
  },
};

const UP_REASONS: Record<SpotInstrument, { fa: string[]; en: string[] }> = {
  gold: {
    fa: [
      'افزایش تقاضای پناهگاه امن با نوسان بازارهای مالی',
      'ضعیف‌شدن دلار آمریکا و جذابیت فلزات گرانبها',
      'خرید بانک‌های مرکزی و جریان سرمایه‌گذاری ETF طلا',
    ],
    en: [
      'Safe-haven demand amid financial market volatility',
      'Softer USD supporting precious metals',
      'Central-bank buying and gold ETF inflows',
    ],
  },
  oil: {
    fa: [
      'کاهش موجودی یا محدودیت عرضه اوپک‌پلاس',
      'تنش ژئوپلیتیک و ریسک قطع مسیرهای انتقال',
      'رشد تقاضای پالایشگاهی و سوخت حمل‌ونقل',
    ],
    en: [
      'Tighter supply / OPEC+ constraints or inventory draws',
      'Geopolitical risk along shipping routes',
      'Stronger refining and transport fuel demand',
    ],
  },
  gas: {
    fa: [
      'پیش‌بینی هوای سردتر و مصرف گرمایشی',
      'کاهش ذخایر فصلی یا توقف جزئی تولید',
      'تقاضای برق و صنایع انرژی‌بر',
    ],
    en: [
      'Colder weather outlook lifting heating demand',
      'Seasonal storage draws or production outages',
      'Power-generation and industrial demand',
    ],
  },
};

const DOWN_REASONS: Record<SpotInstrument, { fa: string[]; en: string[] }> = {
  gold: {
    fa: [
      'قوی‌تر شدن دلار و جذابیت دارایی‌های ریسک‌پذیر',
      'انتظار نرخ بهره بالاتر و فشار بر طلای بدون بهره',
      'کاهش تقاضا و خروج از ETFهای طلا',
    ],
    en: [
      'Stronger USD and risk-on appetite',
      'Higher-rate expectations weighing on non-yielding gold',
      'Softer retail demand and gold ETF outflows',
    ],
  },
  oil: {
    fa: [
      'افزایش تولید یا موجودی بالاتر از انتظار',
      'نگرانی از کندی رشد اقتصاد جهانی و تقاضا',
      'تقویت دلار و فشار بر کالاهای دلاری',
    ],
    en: [
      'Higher output or larger-than-expected inventories',
      'Weaker global growth / demand outlook',
      'Stronger USD pressure on dollar-priced crude',
    ],
  },
  gas: {
    fa: [
      'هوای معتدل‌تر و کاهش مصرف گرمایشی',
      'سطح بالای ذخایر و عرضه کافی LNG',
      'کاهش مصرف صنایع و تولید برق',
    ],
    en: [
      'Milder weather cutting heating demand',
      'Comfortable storage levels and ample LNG supply',
      'Softer industrial and power burn',
    ],
  },
};

function pickReasons(id: SpotInstrument, up: boolean) {
  const pack = up ? UP_REASONS[id] : DOWN_REASONS[id];
  return { reasonsFa: pack.fa.slice(0, 3), reasonsEn: pack.en.slice(0, 3) };
}

const ANALYSIS: Record<
  SpotInstrument,
  {
    sourceFa: string;
    sourceEn: string;
    refsFa: string[];
    refsEn: string[];
    upSummaryFa: (p: number, c: number) => string;
    upSummaryEn: (p: number, c: number) => string;
    downSummaryFa: (p: number, c: number) => string;
    downSummaryEn: (p: number, c: number) => string;
    upOutlookFa: string;
    upOutlookEn: string;
    downOutlookFa: string;
    downOutlookEn: string;
    upRiskFa: string;
    upRiskEn: string;
    downRiskFa: string;
    downRiskEn: string;
  }
> = {
  gold: {
    sourceFa: 'LBMA / بازار اسپات طلا · بازتاب CME/COMEX',
    sourceEn: 'LBMA / gold spot · CME/COMEX reflection',
    refsFa: ['LBMA Gold Price', 'COMEX GC', 'World Gold Council (جریان ETF)'],
    refsEn: ['LBMA Gold Price', 'COMEX GC', 'World Gold Council (ETF flows)'],
    upSummaryFa: (p, c) =>
      `انس جهانی حدود ${p.toLocaleString('en-US', { maximumFractionDigits: 2 })} دلار است و حدود ${c.toFixed(2)}٪ رشد نشان می‌دهد. معمولاً با تقاضای پناهگاه امن، ضعف دلار یا خرید نهادی همراه است.`,
    upSummaryEn: (p, c) =>
      `Spot gold is near $${p.toFixed(2)}/oz, up about ${c.toFixed(2)}%. Moves often track safe-haven demand, a softer USD, or institutional buying.`,
    downSummaryFa: (p, c) =>
      `انس جهانی حدود ${p.toLocaleString('en-US', { maximumFractionDigits: 2 })} دلار است و حدود ${Math.abs(c).toFixed(2)}٪ کاهش دارد. فشار رایج از دلار قوی‌تر یا چشم‌انداز نرخ بهره بالاتر می‌آید.`,
    downSummaryEn: (p, c) =>
      `Spot gold is near $${p.toFixed(2)}/oz, down about ${Math.abs(c).toFixed(2)}%. Softer prices often follow a firmer USD or higher-rate expectations.`,
    upOutlookFa: 'تا وقتی دلار و بازده اوراق آرام بمانند، حمایت کوتاه‌مدت محتمل است.',
    upOutlookEn: 'Short-term support is likelier while the USD and yields stay soft.',
    downOutlookFa: 'اگر بازده واقعی بالا بماند، اصلاح یا تثبیت نزدیک حمایت‌های فنی محتمل است.',
    downOutlookEn: 'If real yields stay elevated, consolidation near technical supports is likely.',
    upRiskFa: 'گزارش اشتغال/تورم آمریکا یا تقویت ناگهانی دلار می‌تواند رشد را محدود کند.',
    upRiskEn: 'US jobs/inflation prints or a sharp USD rebound can cap the rally.',
    downRiskFa: 'شوک ژئوپلیتیک یا افت سریع بازده می‌تواند فروش را متوقف کند.',
    downRiskEn: 'A geopolitical shock or sharp yield drop can halt selling.',
  },
  oil: {
    sourceFa: 'ICE Brent · بازتاب EIA / OPEC+ (عرضه و موجودی)',
    sourceEn: 'ICE Brent · EIA / OPEC+ supply-inventory frame',
    refsFa: ['ICE Brent Futures', 'EIA Weekly Petroleum Status', 'OPEC Monthly Oil Market Report'],
    refsEn: ['ICE Brent Futures', 'EIA Weekly Petroleum Status', 'OPEC Monthly Oil Market Report'],
    upSummaryFa: (p, c) =>
      `برنت حدود ${p.toFixed(2)} دلار در بشکه است و حدود ${c.toFixed(2)}٪ صعود دارد. محرک‌های رایج: موجودی کمتر، محدودیت عرضه یا ریسک حمل.`,
    upSummaryEn: (p, c) =>
      `Brent is near $${p.toFixed(2)}/bbl, up about ${c.toFixed(2)}%. Common drivers: tighter inventories, supply curbs, or shipping risk.`,
    downSummaryFa: (p, c) =>
      `برنت حدود ${p.toFixed(2)} دلار در بشکه است و حدود ${Math.abs(c).toFixed(2)}٪ نزول دارد. فشار از موجودی بالاتر یا نگرانی تقاضا معمول است.`,
    downSummaryEn: (p, c) =>
      `Brent is near $${p.toFixed(2)}/bbl, down about ${Math.abs(c).toFixed(2)}%. Softer prices often follow larger inventories or demand worries.`,
    upOutlookFa: 'حفظ محدودیت اوپک‌پلاس و موجودی رو به کاهش، از قیمت حمایت می‌کند.',
    upOutlookEn: 'OPEC+ discipline and falling stocks would support prices.',
    downOutlookFa: 'اگر عرضه افزایش یابد یا رشد چین ضعیف بماند، فشار نزولی ادامه دارد.',
    downOutlookEn: 'Higher supply or softer China growth would keep downside pressure.',
    upRiskFa: 'افزایش غیرمنتظره تولید یا توافق دیپلماتیک می‌تواند صعود را محدود کند.',
    upRiskEn: 'Unexpected output hikes or diplomatic de-escalation can cap gains.',
    downRiskFa: 'اختلال در تنگه‌ها یا حمله به تأسیسات می‌تواند جهش کوتاه‌مدت بسازد.',
    downRiskEn: 'Strait disruptions or facility attacks can force a short squeeze higher.',
  },
  gas: {
    sourceFa: 'NYMEX Henry Hub · چارچوب EIA ذخایر گاز',
    sourceEn: 'NYMEX Henry Hub · EIA storage framework',
    refsFa: ['NYMEX NG Futures', 'EIA Weekly Natural Gas Storage', 'NOAA temperature outlook'],
    refsEn: ['NYMEX NG Futures', 'EIA Weekly Natural Gas Storage', 'NOAA temperature outlook'],
    upSummaryFa: (p, c) =>
      `گاز هنری‌هاب حدود ${p.toFixed(3)} دلار/mmBtu است و حدود ${c.toFixed(2)}٪ رشد دارد. محرک‌ها اغلب هوا، ذخایر و تقاضای برق است.`,
    upSummaryEn: (p, c) =>
      `Henry Hub is near $${p.toFixed(3)}/mmBtu, up about ${c.toFixed(2)}%. Weather, storage and power burn usually drive moves.`,
    downSummaryFa: (p, c) =>
      `گاز هنری‌هاب حدود ${p.toFixed(3)} دلار/mmBtu است و حدود ${Math.abs(c).toFixed(2)}٪ افت دارد. هوای ملایم یا ذخایر بالا فشار می‌آورد.`,
    downSummaryEn: (p, c) =>
      `Henry Hub is near $${p.toFixed(3)}/mmBtu, down about ${Math.abs(c).toFixed(2)}%. Mild weather or high storage typically weighs on prices.`,
    upOutlookFa: 'سرمای بیشتر و برداشت از ذخایر، حمایت کوتاه‌مدت می‌دهد.',
    upOutlookEn: 'Colder weather and storage draws would support the front of the curve.',
    downOutlookFa: 'تولید پایدار و ذخایر راحت، سقف قیمت را پایین نگه می‌دارد.',
    downOutlookEn: 'Steady output and comfortable inventories keep a lid on prices.',
    upRiskFa: 'گرم‌شدن ناگهانی هوا می‌تواند رالی را سریع برگرداند.',
    upRiskEn: 'A sudden warm-up can reverse the rally quickly.',
    downRiskFa: 'موج سرما یا اختلال تولید می‌تواند جهش کوتاه ایجاد کند.',
    downRiskEn: 'A cold snap or production outage can spark a short squeeze.',
  },
};

function buildAnalysis(id: SpotInstrument, price: number, changePct: number, live: boolean) {
  const a = ANALYSIS[id];
  const up = changePct >= 0;
  const reasons = pickReasons(id, up);
  return {
    ...reasons,
    sourceLabelFa: live ? `${a.sourceFa} · زنده` : `${a.sourceFa} · مرجع`,
    sourceLabelEn: live ? `${a.sourceEn} · live` : `${a.sourceEn} · reference`,
    summaryFa: up ? a.upSummaryFa(price, changePct) : a.downSummaryFa(price, changePct),
    summaryEn: up ? a.upSummaryEn(price, changePct) : a.downSummaryEn(price, changePct),
    outlookFa: up ? a.upOutlookFa : a.downOutlookFa,
    outlookEn: up ? a.upOutlookEn : a.downOutlookEn,
    riskFa: up ? a.upRiskFa : a.downRiskFa,
    riskEn: up ? a.upRiskEn : a.downRiskEn,
    refsFa: a.refsFa,
    refsEn: a.refsEn,
  };
}

function jitter(seed: number, span: number) {
  const x = Math.sin(seed) * 10000;
  return (x - Math.floor(x) - 0.5) * 2 * span;
}

export function buildSpotQuotes(
  now = Date.now(),
  overrides?: Partial<
    Record<SpotInstrument, { price: number; changePct?: number; source?: 'live' | 'reference' }>
  >
): SpotQuote[] {
  const slot = Math.floor(now / (5 * 60 * 1000));
  return (Object.keys(META) as SpotInstrument[]).map((id, i) => {
    const b = META[id];
    const ov = overrides?.[id];
    const changePct = Number((ov?.changePct ?? jitter(slot + i * 17, 1.8)).toFixed(2));
    const price = Number(
      (ov?.price ?? b.price * (1 + changePct / 100)).toFixed(id === 'gas' ? 3 : 2)
    );
    const prev =
      ov?.changePct != null
        ? price / (1 + ov.changePct / 100)
        : ov?.price
          ? META[id].price
          : b.price;
    const changeAbs = Number((price - prev).toFixed(id === 'gas' ? 3 : 2));
    const live = (ov?.source ?? 'reference') === 'live';
    const analysis = buildAnalysis(id, price, changePct, live);
    return {
      id,
      fa: b.fa,
      en: b.en,
      unitFa: b.unitFa,
      unitEn: b.unitEn,
      price,
      currency: 'USD',
      changePct,
      changeAbs,
      updatedAt: new Date(now).toISOString(),
      source: ov?.source ?? 'reference',
      ...analysis,
    };
  });
}

async function fetchJson(url: string, signal: AbortSignal) {
  const res = await fetch(url, {
    signal,
    cache: 'no-store',
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!res.ok) return null;
  return res.json();
}

function extractMetalsPrice(data: unknown): number | null {
  if (Array.isArray(data) && data[0] && typeof data[0] === 'object') {
    const row = data[0] as Record<string, unknown>;
    const p = Number(row.price ?? row.ask ?? row.bid);
    return Number.isFinite(p) && p > 0 ? p : null;
  }
  if (data && typeof data === 'object') {
    const row = data as Record<string, unknown>;
    const p = Number(row.price ?? row.ask ?? row.bid);
    return Number.isFinite(p) && p > 0 ? p : null;
  }
  return null;
}

async function fetchYahooLast(symbol: string, signal: AbortSignal) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
  const data = (await fetchJson(url, signal)) as {
    chart?: {
      result?: Array<{
        meta?: {
          regularMarketPrice?: number;
          previousClose?: number;
          chartPreviousClose?: number;
        };
        indicators?: { quote?: Array<{ close?: Array<number | null> }> };
      }>;
    };
  } | null;
  const result = data?.chart?.result?.[0];
  if (!result) return null;
  const closes = (result.indicators?.quote?.[0]?.close ?? []).filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v)
  );
  const price = result.meta?.regularMarketPrice ?? closes[closes.length - 1] ?? null;
  if (!price || price <= 0) return null;
  const prev =
    result.meta?.previousClose ??
    result.meta?.chartPreviousClose ??
    closes[closes.length - 2] ??
    price;
  const changePct = Number((((price - prev) / prev) * 100).toFixed(2));
  return {
    price: Number(price.toFixed(symbol === 'NG=F' ? 3 : 2)),
    changePct,
  };
}

/** Best-effort live quotes; falls back to reference on any failure. */
export async function fetchLiveSpotQuotes(): Promise<SpotQuote[]> {
  const overrides: Partial<
    Record<SpotInstrument, { price: number; changePct?: number; source?: 'live' | 'reference' }>
  > = {};

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const [goldRaw, goldY, oil, gas] = await Promise.all([
      fetchJson('https://api.metals.live/v1/spot/gold', ctrl.signal),
      fetchYahooLast('GC=F', ctrl.signal),
      fetchYahooLast('BZ=F', ctrl.signal),
      fetchYahooLast('NG=F', ctrl.signal),
    ]);
    clearTimeout(timer);

    const gp = extractMetalsPrice(goldRaw);
    if (gp) {
      overrides.gold = {
        price: gp,
        changePct: goldY?.changePct,
        source: 'live',
      };
    } else if (goldY) {
      overrides.gold = { ...goldY, source: 'live' };
    }
    if (oil) overrides.oil = { ...oil, source: 'live' };
    if (gas) overrides.gas = { ...gas, source: 'live' };
  } catch {
    /* reference fallback */
  }

  return buildSpotQuotes(Date.now(), overrides);
}
