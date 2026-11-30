import { NextRequest } from 'next/server';
import { handle } from '../../../../lib/challenge-http';
import * as pay from '../../../../lib/payments.mjs';
import { stripeSecrets } from '../../../../lib/stripe-config.mjs';
import { GameError } from '../../../../lib/game.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Starts a Stripe Checkout session for Person access and returns its hosted URL.
export async function POST(req: NextRequest) {
  // Stripe returns the buyer to this site. Behind Amplify the public host is in x-forwarded-*.
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  const proto = req.headers.get('x-forwarded-proto') ?? new URL(req.url).protocol.replace(':', '');
  const base = host ? `${proto}://${host}` : new URL(req.url).origin;
  return handle(async ({ ctx, credential, input }) => {
    if (!pay.paymentsEnabled()) throw new GameError('Payments are not open yet.', 404, 'disabled');
    const keys = await stripeSecrets();
    if (!keys) throw new GameError('Payments are not available right now.', 503, 'unconfigured');
    return pay.startCheckout(ctx, credential, { origin: base, secretKey: keys.secretKey, consent: input.consent === true });
  }, { mutate: true, limit: 'create' })(req);
}
