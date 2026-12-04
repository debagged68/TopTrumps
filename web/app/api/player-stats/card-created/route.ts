import { handle } from '../../../../lib/challenge-http';
import { recordCardCreated, statsOwner } from '../../../../lib/player-stats.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handle(async ({ ctx }) => {
  if (!statsOwner()) return { body: { error: 'Not found.' }, status: 404 };
  await recordCardCreated(ctx.store);
  return { body: { recorded: true } };
}, { mutate: true, limit: 'card-created' });
