// Person access purchase through Stripe Checkout (hosted page, so no card data touches us).
// Money goes to the bank account nominated in the Stripe dashboard; nothing here stores it.
//
// Access is granted only from a signed `checkout.session.completed` webhook, and only once
// per Stripe session. The browser's return to /packs is never proof of payment.
import { createHmac, timingSafeEqual } from "node:crypto";
import { GameError } from "./game.mjs";
import { key, op, isId } from "./challenge-store.mjs";
import { authenticate } from "./challenge-service.mjs";
import { hasPersonAccess, PERSON_ACCESS } from "./entitlements.mjs";
import { attributionStep, funnelStep, playerAttribution, recordFunnelStep, statsOwner } from "./player-stats.mjs";

export const PRODUCT = Object.freeze({
  id: PERSON_ACCESS,
  name: "Unlock Every Character",
  amount: 350, // pence
  currency: "gbp",
});

const STRIPE_API = "https://api.stripe.com/v1";
const TOLERANCE_SECONDS = 300;
const SESSION_ID = /^cs_[A-Za-z0-9_]{1,200}$/;

// Payments are off unless explicitly enabled, so a missing Stripe setup never affects play.
export function paymentsEnabled(env = process.env) {
  return env.TOPTRUMPS_PAYMENTS === "1";
}

export function checkoutBody({ guestId, origin }) {
  const body = new URLSearchParams();
  body.set("mode", "payment");
  body.set("success_url", `${origin}/packs?paid=person`);
  body.set("cancel_url", `${origin}/packs?cancelled=person`);
  body.set("client_reference_id", guestId);
  body.set("metadata[guestId]", guestId);
  body.set("metadata[product]", PRODUCT.id);
  body.set("metadata[consent]", "immediate-access-waives-14-day-cancellation");
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", PRODUCT.currency);
  body.set("line_items[0][price_data][unit_amount]", String(PRODUCT.amount));
  body.set("line_items[0][price_data][product_data][name]", PRODUCT.name);
  return body;
}

// Wording the buyer agrees to before paying (UK Consumer Contracts Regulations, digital content).
export const CONSENT_TEXT =
  "I want access to all characters to start straight away, and I understand I lose my 14-day right to cancel once it starts.";

export async function startCheckout(ctx, credential, { origin, secretKey, consent, fetchImpl = fetch }) {
  if (consent !== true)
    throw new GameError("Please agree to access starting straight away before you pay.", 400, "consent_required");
  // The purchase belongs to an account, so it survives a lost cookie and works on a new phone.
  const guest = await authenticate(ctx, credential);
  const linked = guest && (await ctx.store.get(key.guestAccount(guest.guestId)));
  if (!linked) throw new GameError("Create an account or log in before buying.", 401, "account_required");
  const who = { guestId: guest.guestId, issuedCredential: undefined };
  if (await hasPersonAccess(ctx.store, who.guestId))
    throw new GameError("You have already unlocked every character.", 409, "already_entitled");
  const body = checkoutBody({ guestId: who.guestId, origin });
  if (statsOwner()) {
    const attribution = playerAttribution(ctx.attribution, guest);
    body.set('metadata[tt_source]', attribution.source);
    if (attribution.campaign) body.set('metadata[tt_campaign]', attribution.campaign);
  }
  const res = await fetchImpl(`${STRIPE_API}/checkout/sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data.url !== "string")
    throw Error(`Stripe checkout failed with status ${res.status}`);
  if (statsOwner()) {
    try {
      await recordFunnelStep(ctx.store, "checkoutsStarted");
    } catch (error) {
      console.error("Unable to record checkout start", error instanceof Error ? error.name : "error");
    }
  }
  return { body: { url: data.url }, issuedCredential: who.issuedCredential };
}

// Stripe signs `${timestamp}.${rawBody}` with HMAC-SHA256 and sends `t=...,v1=...`.
export function verifySignature(rawBody, header, secret, now, tolerance = TOLERANCE_SECONDS) {
  const parts = String(header ?? "").split(",").map((part) => part.trim().split("="));
  const timestamp = parts.find(([name]) => name === "t")?.[1];
  const signatures = parts.filter(([name]) => name === "v1").map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false;
  if (Math.abs(now - Number(timestamp)) > tolerance) return false;
  const expected = Buffer.from(
    createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex"),
    "hex",
  );
  return signatures.some(
    (sig) => /^[a-f0-9]{64}$/.test(sig) && timingSafeEqual(expected, Buffer.from(sig, "hex")),
  );
}

export async function handleWebhook(ctx, rawBody, signature, webhookSecret) {
  if (!verifySignature(rawBody, signature, webhookSecret, ctx.now))
    throw new GameError("Invalid signature.", 400, "signature");
  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    throw new GameError("Invalid event.", 400, "invalid");
  }
  const session = event?.data?.object;
  const ours =
    event?.type === "checkout.session.completed" &&
    session?.payment_status === "paid" &&
    session?.metadata?.product === PRODUCT.id;
  if (!ours) return { received: true, granted: false };
  if (
    !SESSION_ID.test(session.id) ||
    !isId(session.metadata.guestId) ||
    session.amount_total !== PRODUCT.amount ||
    session.currency !== PRODUCT.currency
  )
    throw new GameError("Unexpected payment details.", 400, "invalid");
  const guestId = session.metadata.guestId;
  const tracking = statsOwner();
  const purchaseAttribution = tracking ? {
    ...playerAttribution({ source: session.metadata.tt_source, campaign: session.metadata.tt_campaign }),
    type: 'signed-in',
  } : null;
  // One commit: the payment record fails on a repeated event, so access is granted exactly once.
  const granted = await ctx.store.commit([
    op.create({
      ...key.payment(session.id),
      guestId,
      amount: PRODUCT.amount,
      currency: PRODUCT.currency,
      grantedAt: ctx.now,
    }),
    op.put({
      ...key.entitlement(guestId, PERSON_ACCESS),
      sessionId: session.id,
      grantedAt: ctx.now,
    }),
    ...(purchaseAttribution ? [funnelStep("purchases"), attributionStep(purchaseAttribution, "purchases")] : []),
  ]);
  if (!granted && !(await ctx.store.get(key.payment(session.id)))) {
    throw new Error("Payment transaction conflicted; retry webhook.");
  }
  return { received: true, granted };
}

