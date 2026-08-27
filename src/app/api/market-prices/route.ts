import { NextResponse } from 'next/server';
import { buildSpotQuotes, fetchLiveSpotQuotes } from '@/lib/market-prices';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const quotes = await fetchLiveSpotQuotes();
    const liveCount = quotes.filter((q) => q.source === 'live').length;
    return NextResponse.json({
      source: liveCount > 0 ? 'live' : 'reference',
      quotes,
    });
  } catch {
    return NextResponse.json({
      source: 'reference',
      quotes: buildSpotQuotes(),
    });
  }
}
