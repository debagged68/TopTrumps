import { handle } from '../../../../lib/challenge-http';
import { browserFunnelEvents, type BrowserFunnelEvent } from '../../../../lib/funnel-events';
import { recordFunnelStep, statsOwner } from '../../../../lib/player-stats.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handle(async ({ ctx, input }) => {
  if (!statsOwner()) return { body: { error: 'Not found.' }, status: 404 };
  if (!browserFunnelEvents.includes(input.event as BrowserFunnelEvent)) {
    return { body: { error: 'Invalid funnel event.' }, status: 400 };
  }
  await recordFunnelStep(ctx.store, input.event);
  return { body: { recorded: true } };
}, { mutate: true, limit: 'funnel' });
