import { NextRequest, NextResponse } from 'next/server';
import * as pay from '../../../../lib/payments.mjs';
import { stripeSecrets } from '../../../../lib/stripe-config.mjs';
import { GameError } from '../../../../lib/game.mjs';
import { paymentStore } from '../../../../lib/challenge-http';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY = 65536;

// Stripe calls this server-to-server. It is not a browser route: no origin check or cookie.
// The signature over the raw body is the only proof that Stripe sent it.
export async function POST(req: NextRequest) {
  if (!pay.paymentsEnabled()) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const raw = await req.text();
  if (raw.length > MAX_BODY) return NextResponse.json({ error: 'Too large.' }, { status: 413 });
  const keys = await stripeSecrets();
  if (!keys) return NextResponse.json({ error: 'Unavailable.' }, { status: 503 });
  try {
    const ctx = { store: paymentStore(), now: Math.floor(Date.now() / 1000) };
    const result = await pay.handleWebhook(ctx, raw, req.headers.get('stripe-signature'), keys.webhookSecret);
    return NextResponse.json({ received: true, granted: result.granted });
  } catch (e) {
    if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('Payment webhook failed', e instanceof Error ? e.name : 'error');
    // 5xx tells Stripe to retry later, which is safe because granting is idempotent.
    return NextResponse.json({ error: 'Unavailable.' }, { status: 503 });
  }
}
