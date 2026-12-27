import { handle } from '../../../../lib/challenge-http';
import { browserFunnelEvents, type BrowserFunnelEvent } from '../../../../lib/funnel-events';
import { authenticate } from '../../../../lib/challenge-service.mjs';
import { playerAttribution, recordFunnelStep, statsOwner } from '../../../../lib/player-stats.mjs';

import { miniGames } from '../../../../lib/mini-games.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handle(async ({ ctx, credential, input }) => {
  if (!statsOwner()) return { body: { error: 'Not found.' }, status: 404 };
  if (!browserFunnelEvents.includes(input.event as BrowserFunnelEvent)) {
    return { body: { error: 'Invalid funnel event.' }, status: 400 };
  }
  const miniGameEvent = typeof input.event === 'string' && input.event.startsWith('miniGame');
  if (miniGameEvent && !miniGames.some(game => game.slug === input.game)) {
    return { body: { error: 'Invalid mini game.' }, status: 400 };
  }
  const attributedEvent = input.event === 'siteOpens' || miniGameEvent;
  const guest = attributedEvent ? await authenticate(ctx, credential) : null;
  const attribution = attributedEvent ? playerAttribution(ctx.attribution, guest) : undefined;
  if (miniGameEvent && attribution && !attribution.campaign) attribution.campaign = String(input.game);
  await recordFunnelStep(ctx.store, input.event, attribution);
  return { body: { recorded: true } };
}, { mutate: true, limit: 'funnel' });
