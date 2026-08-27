import { NextRequest, NextResponse } from 'next/server';
import { fetchMarketOverview } from '@/lib/market/overview';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const force = request.nextUrl.searchParams.get('refresh') === '1';
  try {
    const data = await fetchMarketOverview(force);
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'private, max-age=30',
      },
    });
  } catch {
    return NextResponse.json(
      {
        fetchedAt: new Date().toISOString(),
        cacheAgeMs: 0,
        status: 'unavailable',
        stale: true,
        fx: [],
        commodities: [],
        messageFa: 'دریافت نرخ بازار ناموفق بود',
        messageEn: 'Failed to load market data',
      },
      { status: 503 }
    );
  }
}
