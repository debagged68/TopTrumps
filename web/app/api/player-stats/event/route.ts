import { handle } from '../../../../lib/challenge-http';
import { browserFunnelEvents, type BrowserFunnelEvent } from '../../../../lib/funnel-events';
import { authenticate } from '../../../../lib/challenge-service.mjs';
import { playerAttribution, recordFunnelStep, statsOwner } from '../../../../lib/player-stats.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handle(async ({ ctx, credential, input }) => {
  if (!statsOwner()) return { body: { error: 'Not found.' }, status: 404 };
  if (!browserFunnelEvents.includes(input.event as BrowserFunnelEvent)) {
    return { body: { error: 'Invalid funnel event.' }, status: 400 };
  }
  const guest = input.event === 'siteOpens' ? await authenticate(ctx, credential) : null;
  const attribution = input.event === 'siteOpens' ? playerAttribution(ctx.attribution, guest) : undefined;
  await recordFunnelStep(ctx.store, input.event, attribution);
  return { body: { recorded: true } };
}, { mutate: true, limit: 'funnel' });
