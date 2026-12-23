import { NextResponse } from 'next/server';
import { challengeStore, PRIVATE_HEADERS } from '../../../../lib/challenge-http';
import { playerStats, attributionStats, statsOwner } from '../../../../lib/player-stats.mjs';
import { verifyStudioAnalyticsToken } from '../../../../lib/studio-analytics-auth.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Read-only service access for the private Owner Studio. The player-facing
// analytics page keeps its existing account-based authorization unchanged.
export async function GET(request: Request) {
  if (!statsOwner() || !verifyStudioAnalyticsToken(request.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404, headers: PRIVATE_HEADERS });
  }
  try {
    const store = challengeStore();
    const [stats, attribution] = await Promise.allSettled([playerStats(store), attributionStats(store)]);
    if (stats.status !== 'fulfilled') {
      return NextResponse.json({ error: 'Player totals temporarily unavailable.' }, { status: 503, headers: PRIVATE_HEADERS });
    }
    return NextResponse.json({
      version: 1,
      fetchedAt: new Date().toISOString(),
      totals: stats.value,
      attribution: attribution.status === 'fulfilled' ? attribution.value : null,
      basis: 'Cumulative totals since tracking began; site opens/selection/offer events may repeat; players are deduplicated by identity or session.',
    }, { headers: PRIVATE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Player stats temporarily unavailable.' }, { status: 503, headers: PRIVATE_HEADERS });
  }
}
