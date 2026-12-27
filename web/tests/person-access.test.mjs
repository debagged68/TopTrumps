import { attributionStats, playerStats } from '../lib/player-stats.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { CHALLENGE_DEFAULTS } from '../lib/challenge-config.mjs';
import { memoryStore, key, op } from '../lib/challenge-store.mjs';
import * as svc from '../lib/challenge-service.mjs';
import * as pay from '../lib/payments.mjs';
import { drawHand } from '../lib/game.mjs';
import { personSlot } from '../lib/people.mjs';
import { authenticate } from '../lib/challenge-service.mjs';
import { hashCredential } from '../lib/guest.mjs';
import * as acct from '../lib/accounts.mjs';

const dataset = JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url)));
const SECRET = 'k'.repeat(48);
const T0 = 2_000_000;
const world = (now = T0) => {
  const store = memoryStore();
  return { store, ctx: { store, dataset, config: CHALLENGE_DEFAULTS, secret: async () => SECRET, now } };
};
const reason = fn => fn().then(() => null, e => e.code ?? e.name);
const farage = personSlot('Nigel Farage');
const trump = personSlot('Donald Trump');

async function grant(w, credential) {
  const guest = await authenticate(w.ctx, credential);
  await w.store.commit([op.put({ ...key.entitlement(guest.guestId, 'person'), grantedAt: T0 })]);
  return guest.guestId;
}

test('a person slot draws a card by that speaker from any pack', () => {
  const hand = drawHand(dataset, [farage, trump]);
  assert.equal(hand[0].speaker, 'Nigel Farage');
  assert.equal(hand[1].speaker, 'Donald Trump');
});

test('the same source twice still needs four cards', () => {
  assert.throws(() => drawHand(dataset, [farage, farage]), /someone else/i);
  assert.equal(drawHand(dataset, [personSlot('Joey Essex'), personSlot('Joey Essex')]).length, 2);
  assert.throws(() => drawHand(dataset, [personSlot('Nobody Real'), 'donald']));
});

test('without Person access a guest cannot choose by person', async () => {
  const w = world();
  assert.equal(await reason(() => svc.createDraft(w.ctx, null, { nickname: 'Ann', idempotencyKey: 'a1', packs: [farage, trump] })), 'entitlement');
  const ok = await svc.createDraft(w.ctx, null, { nickname: 'Ann', idempotencyKey: 'a2', packs: ['donald', 'westminster'] });
  assert.equal(ok.view.cards.length, 2);
});

test('with Person access a guest can choose by person', async () => {
  const w = world();
  const first = await svc.createDraft(w.ctx, null, { nickname: 'Ann', idempotencyKey: 'a1', packs: ['donald', 'donald'] });
  await grant(w, first.issuedCredential);
  const d = await svc.createDraft(w.ctx, first.issuedCredential, { nickname: 'Ann', idempotencyKey: 'a3', packs: [farage, trump] });
  assert.deepEqual(d.view.cards.map(c => c.speaker).sort(), ['Donald Trump', 'Nigel Farage']);
});

test('a buyer’s access does not pass to the friend they play: the friend may only pick packs', async () => {
  const w = world();
  const first = await svc.createDraft(w.ctx, null, { nickname: 'Ann', idempotencyKey: 'a1', packs: ['donald', 'donald'] });
  await grant(w, first.issuedCredential);
  const d = await svc.createDraft(w.ctx, first.issuedCredential, { nickname: 'Ann', idempotencyKey: 'a3', packs: [farage, trump] });
  const id = d.view.id;
  await svc.lock(w.ctx, first.issuedCredential, id, { category: 'Wrath', card: d.view.cards[0].id });
  const path = (await svc.invitation(w.ctx, first.issuedCredential, id)).path;
  const acc = await svc.accept(w.ctx, null, id, { invite: path.split('#')[1], nickname: 'Bob' });
  assert.equal(await reason(() => svc.dealHand(w.ctx, acc.issuedCredential, id, { packs: [trump, trump] })), 'entitlement');
  const hand = await svc.dealHand(w.ctx, acc.issuedCredential, id, { packs: ['donald', 'westminster'] });
  assert.equal(hand.cards.length, 2);
  const resp = await svc.respond(w.ctx, acc.issuedCredential, id, { card: hand.cards[0].id });
  assert.equal(resp.status, 'result_ready');
});

const WHSEC = 'whsec_test';
const event = (over = {}, session = {}) => JSON.stringify({
  type: 'checkout.session.completed',
  data: { object: { id: 'cs_test_1', payment_status: 'paid', amount_total: 350, currency: 'gbp', metadata: { product: 'person', guestId: 'g1' }, ...session } },
  ...over,
});
const sign = (body, t, secret = WHSEC) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;

test('webhook grants access and records a purchase once per Stripe session', async (t) => {
  const oldOwner = process.env.TOPTRUMPS_STATS_OWNER;
  process.env.TOPTRUMPS_STATS_OWNER = 'stats-owner';
  t.after(() => {
    if (oldOwner === undefined) delete process.env.TOPTRUMPS_STATS_OWNER;
    else process.env.TOPTRUMPS_STATS_OWNER = oldOwner;
  });
  const w = world();
  const body = event({}, { metadata: { product: 'person', guestId: 'g1', tt_source: 'facebook', tt_campaign: 'wind-turbine' } });
  const first = await pay.handleWebhook(w.ctx, body, sign(body, T0), WHSEC);
  const again = await pay.handleWebhook(w.ctx, body, sign(body, T0), WHSEC);
  assert.equal(first.granted, true);
  assert.equal(again.granted, false);
  assert(await w.store.get(key.entitlement('g1', 'person')));
  assert.equal((await playerStats(w.store)).purchases, 1);
  assert.deepEqual(await attributionStats(w.store), [
    { source: 'facebook', campaign: 'wind-turbine', type: 'signed-in', siteOpens: 0, players: 0, purchases: 1, miniGameStarts: 0, miniGameCompletions: 0, miniGameShares: 0, miniGameMainClicks: 0 },
  ]);
});

test('webhook rejects bad signatures, stale timestamps and wrong amounts', async () => {
  const w = world();
  const body = event();
  assert.equal(await reason(() => pay.handleWebhook(w.ctx, body, sign(body, T0, 'whsec_other'), WHSEC)), 'signature');
  assert.equal(await reason(() => pay.handleWebhook(w.ctx, body, sign(body, T0 - 3600), WHSEC)), 'signature');
  assert.equal(await reason(() => pay.handleWebhook(w.ctx, body, undefined, WHSEC)), 'signature');
  const cheap = event({}, { amount_total: 1 });
  assert.equal(await reason(() => pay.handleWebhook(w.ctx, cheap, sign(cheap, T0), WHSEC)), 'invalid');
  assert.equal(await w.store.get(key.entitlement('g1', 'person')), null);
});

test('webhook ignores unpaid sessions and other events', async () => {
  const w = world();
  const unpaid = event({}, { payment_status: 'unpaid' });
  assert.equal((await pay.handleWebhook(w.ctx, unpaid, sign(unpaid, T0), WHSEC)).granted, false);
  const other = event({ type: 'charge.refunded' });
  assert.equal((await pay.handleWebhook(w.ctx, other, sign(other, T0), WHSEC)).granted, false);
  assert.equal(await w.store.get(key.entitlement('g1', 'person')), null);
});

test('checkout asks Stripe for exactly £3.50 named Unlock Every Character, bound to the account', async () => {
  const w = world();
  const signed = await acct.signUp(w.ctx, null, { username: 'ann', password: 'x' });
  let sent;
  const fetchImpl = async (url, init) => { sent = { url, init }; return { ok: true, status: 200, json: async () => ({ url: 'https://checkout.stripe.test/x' }) }; };
  const out = await pay.startCheckout(w.ctx, signed.issuedCredential, { origin: 'https://site.test', secretKey: 'sk_test', consent: true, fetchImpl });
  const form = new URLSearchParams(sent.init.body);
  assert.equal(form.get('line_items[0][price_data][unit_amount]'), '350');
  assert.equal(form.get('line_items[0][price_data][currency]'), 'gbp');
  assert.equal(form.get('line_items[0][price_data][product_data][name]'), 'Unlock Every Character');
  assert.equal(form.get('mode'), 'payment');
  assert.equal(form.get('metadata[guestId]'), form.get('client_reference_id'));
  assert.equal(out.body.url, 'https://checkout.stripe.test/x');
});

test('buying needs an account', async () => {
  const w = world();
  const guest = await svc.createDraft(w.ctx, null, { nickname: 'Ann', idempotencyKey: 'a1', packs: ['donald', 'donald'] });
  const noStripe = async () => { throw Error('must not call Stripe'); };
  assert.equal(await reason(() => pay.startCheckout(w.ctx, null, { origin: 'https://x', secretKey: 'sk', consent: true, fetchImpl: noStripe })), 'account_required');
  assert.equal(await reason(() => pay.startCheckout(w.ctx, guest.issuedCredential, { origin: 'https://x', secretKey: 'sk', consent: true, fetchImpl: noStripe })), 'account_required');
});

test('account flags: Pack is always YES, Person is YES only after buying', async () => {
  const w = world();
  const anon = await acct.me(w.ctx, null);
  assert.deepEqual(anon.access, { packs: true, person: false });
  assert.equal(anon.account, null);
  const signed = await acct.signUp(w.ctx, null, { username: 'Ann.B', password: 'a' });
  let me = await acct.me(w.ctx, signed.issuedCredential);
  // `payments` mirrors TOPTRUMPS_PAYMENTS, which the deploy build sets, so it is not asserted here.
  assert.deepEqual(me.account, { username: 'Ann.B' });
  assert.deepEqual(me.access, { packs: true, person: false });
  assert.equal(typeof me.payments, 'boolean');
  const guestId = (await authenticate(w.ctx, signed.issuedCredential)).guestId;
  const body = event({}, { metadata: { product: 'person', guestId } });
  await pay.handleWebhook(w.ctx, body, sign(body, T0), WHSEC);
  me = await acct.me(w.ctx, signed.issuedCredential);
  assert.deepEqual(me.access, { packs: true, person: true });
});

test('Person access follows the account to a new device and survives logging out', async () => {
  const w = world();
  const signed = await acct.signUp(w.ctx, null, { username: 'ann', password: 'pw' });
  const guestId = (await authenticate(w.ctx, signed.issuedCredential)).guestId;
  const body = event({}, { metadata: { product: 'person', guestId } });
  await pay.handleWebhook(w.ctx, body, sign(body, T0), WHSEC);
  await acct.logOut(w.ctx, signed.issuedCredential);
  assert.equal((await acct.me(w.ctx, signed.issuedCredential)).access.person, false, 'logged-out browser loses access');
  const later = { ...w.ctx, now: T0 + 400 * 86400 }; // well past the 30-day guest expiry
  const phone = await acct.logIn(later, { username: 'ANN', password: 'pw' });
  assert.notEqual(phone.issuedCredential, signed.issuedCredential);
  assert.deepEqual((await acct.me(later, phone.issuedCredential)).access, { packs: true, person: true });
  const d = await svc.createDraft(later, phone.issuedCredential, { nickname: 'Ann', idempotencyKey: 'p1', packs: [farage, trump] });
  assert.equal(d.view.cards.length, 2);
});

test('simple accounts: no password rules, but usernames are unique and logins are checked', async () => {
  const w = world();
  await acct.signUp(w.ctx, null, { username: 'bob', password: '1' });
  assert.equal(await reason(() => acct.signUp(w.ctx, null, { username: 'BOB', password: 'other' })), 'username_taken');
  assert.equal(await reason(() => acct.logIn(w.ctx, { username: 'bob', password: '2' })), 'login');
  assert.equal(await reason(() => acct.logIn(w.ctx, { username: 'nobody', password: '1' })), 'login');
  assert.equal(await reason(() => acct.signUp(w.ctx, null, { username: 'x', password: '1' })), 'username');
  assert.equal(await reason(() => acct.signUp(w.ctx, null, { username: 'carol', password: '' })), 'password');
  const stored = await w.store.get(key.account('bob'));
  assert(!JSON.stringify(stored).includes('"1"') && stored.passwordHash.startsWith('s1$'), 'password is stored only as a hash');
});

test('someone who already has Person access is not asked to pay again', async () => {
  const w = world();
  const first = await svc.createDraft(w.ctx, null, { nickname: 'Ann', idempotencyKey: 'a1', packs: ['donald', 'donald'] });
  await acct.signUp(w.ctx, first.issuedCredential, { username: 'ann', password: 'x' });
  await grant(w, first.issuedCredential);
  assert.equal(await reason(() => pay.startCheckout(w.ctx, first.issuedCredential, { origin: 'https://x', secretKey: 'sk', consent: true, fetchImpl: async () => { throw Error('must not call Stripe'); } })), 'already_entitled');
});

test('ten wrong passwords lock a username for 15 minutes, even against the right password', async () => {
  const w = world();
  await acct.signUp(w.ctx, null, { username: 'dan', password: 'right' });
  for (let i = 0; i < acct.LOCKOUT.attempts; i++)
    assert.equal(await reason(() => acct.logIn(w.ctx, { username: 'dan', password: 'wrong' + i })), 'login');
  assert.equal(await reason(() => acct.logIn(w.ctx, { username: 'dan', password: 'right' })), 'locked');
  const during = { ...w.ctx, now: T0 + 899 };
  assert.equal(await reason(() => acct.logIn(during, { username: 'DAN', password: 'right' })), 'locked');
  const after = { ...w.ctx, now: T0 + 901 };
  assert((await acct.logIn(after, { username: 'dan', password: 'right' })).issuedCredential);
});

test('a few wrong tries do not lock, and a correct login clears the count', async () => {
  const w = world();
  await acct.signUp(w.ctx, null, { username: 'sam', password: 'right' });
  for (let i = 0; i < 9; i++) await reason(() => acct.logIn(w.ctx, { username: 'sam', password: 'no' }));
  assert((await acct.logIn(w.ctx, { username: 'sam', password: 'right' })).issuedCredential);
  for (let i = 0; i < 9; i++) await reason(() => acct.logIn(w.ctx, { username: 'sam', password: 'no' }));
  assert((await acct.logIn(w.ctx, { username: 'sam', password: 'right' })).issuedCredential, 'count restarted after success');
});

test('old failures expire after the window', async () => {
  const w = world();
  await acct.signUp(w.ctx, null, { username: 'kim', password: 'right' });
  for (let i = 0; i < 9; i++) await reason(() => acct.logIn(w.ctx, { username: 'kim', password: 'no' }));
  const later = { ...w.ctx, now: T0 + 1000 };
  await reason(() => acct.logIn(later, { username: 'kim', password: 'no' }));
  assert((await acct.logIn(later, { username: 'kim', password: 'right' })).issuedCredential);
});

test('unknown usernames are counted and locked the same way, so existence is not revealed', async () => {
  const w = world();
  for (let i = 0; i < acct.LOCKOUT.attempts; i++) await reason(() => acct.logIn(w.ctx, { username: 'ghost', password: 'x' }));
  assert.equal(await reason(() => acct.logIn(w.ctx, { username: 'ghost', password: 'x' })), 'locked');
});

test('wrong passwords on one username never lock another', async () => {
  const w = world();
  await acct.signUp(w.ctx, null, { username: 'amy', password: 'right' });
  await acct.signUp(w.ctx, null, { username: 'ben', password: 'right' });
  for (let i = 0; i < 12; i++) await reason(() => acct.logIn(w.ctx, { username: 'amy', password: 'no' }));
  assert((await acct.logIn(w.ctx, { username: 'ben', password: 'right' })).issuedCredential);
});

test('checkout refuses to start until the buyer agrees to immediate access and losing the cancellation right', async () => {
  const w = world();
  const signed = await acct.signUp(w.ctx, null, { username: 'cara', password: 'x' });
  const noStripe = async () => { throw Error('must not call Stripe'); };
  for (const consent of [undefined, false, 'yes', 1])
    assert.equal(await reason(() => pay.startCheckout(w.ctx, signed.issuedCredential, { origin: 'https://x', secretKey: 'sk', consent, fetchImpl: noStripe })), 'consent_required');
  let form;
  const ok = async (url, init) => { form = new URLSearchParams(init.body); return { ok: true, status: 200, json: async () => ({ url: 'https://checkout.stripe.test/y' }) }; };
  await pay.startCheckout(w.ctx, signed.issuedCredential, { origin: 'https://x', secretKey: 'sk', consent: true, fetchImpl: ok });
  assert.equal(form.get('metadata[consent]'), 'immediate-access-waives-14-day-cancellation', 'the agreement is recorded on the Stripe payment');
});

test('sign-up gives a recovery code, and it resets a forgotten password and signs the browser in', async () => {
  const w = world();
  const signed = await acct.signUp(w.ctx, null, { username: 'rita', password: 'old' });
  assert.match(signed.recoveryCode, /^[A-Z2-9]{4}(-[A-Z2-9]{4}){4}$/);
  const stored = await w.store.get(key.account('rita'));
  assert(!JSON.stringify(stored).includes(signed.recoveryCode.replace(/-/g, '')), 'only the hash of the code is stored');
  const typed = signed.recoveryCode.toLowerCase().replace(/-/g, ' ');
  const reset = await acct.resetPassword(w.ctx, { username: 'RITA', recoveryCode: typed, newPassword: 'new' });
  assert(reset.issuedCredential);
  assert.notEqual(reset.recoveryCode, signed.recoveryCode, 'a fresh code replaces the used one');
  assert.equal(await reason(() => acct.logIn(w.ctx, { username: 'rita', password: 'old' })), 'login');
  assert((await acct.logIn(w.ctx, { username: 'rita', password: 'new' })).issuedCredential);
  assert.equal(await reason(() => acct.resetPassword(w.ctx, { username: 'rita', recoveryCode: signed.recoveryCode, newPassword: 'x' })), 'reset', 'the old code no longer works');
});

test('a password reset keeps Person access', async () => {
  const w = world();
  const signed = await acct.signUp(w.ctx, null, { username: 'paul', password: 'old' });
  await grant(w, signed.issuedCredential);
  const reset = await acct.resetPassword(w.ctx, { username: 'paul', recoveryCode: signed.recoveryCode, newPassword: 'new' });
  assert.deepEqual((await acct.me(w.ctx, reset.issuedCredential)).access, { packs: true, person: true });
});

test('wrong recovery codes are rejected and locked separately from the login', async () => {
  const w = world();
  const signed = await acct.signUp(w.ctx, null, { username: 'gus', password: 'pw' });
  for (let i = 0; i < acct.LOCKOUT.attempts; i++)
    assert.equal(await reason(() => acct.resetPassword(w.ctx, { username: 'gus', recoveryCode: 'AAAA-BBBB-CCCC-DDDD-EEEE', newPassword: 'x' })), 'reset');
  assert.equal(await reason(() => acct.resetPassword(w.ctx, { username: 'gus', recoveryCode: signed.recoveryCode, newPassword: 'x' })), 'locked');
  assert((await acct.logIn(w.ctx, { username: 'gus', password: 'pw' })).issuedCredential, 'reset guessing never locks the real login');
  assert.equal(await reason(() => acct.resetPassword(w.ctx, { username: 'nobody', recoveryCode: signed.recoveryCode, newPassword: 'x' })), 'reset');
});

test('a signed-in user can make a new recovery code after confirming their password', async () => {
  const w = world();
  const signed = await acct.signUp(w.ctx, null, { username: 'nia', password: 'pw' });
  assert.equal(await reason(() => acct.newRecoveryCode(w.ctx, signed.issuedCredential, { password: 'wrong' })), 'login');
  assert.equal(await reason(() => acct.newRecoveryCode(w.ctx, null, { password: 'pw' })), 'login');
  const fresh = await acct.newRecoveryCode(w.ctx, signed.issuedCredential, { password: 'pw' });
  assert.notEqual(fresh.recoveryCode, signed.recoveryCode);
  assert.equal(await reason(() => acct.resetPassword(w.ctx, { username: 'nia', recoveryCode: signed.recoveryCode, newPassword: 'x' })), 'reset');
  assert((await acct.resetPassword(w.ctx, { username: 'nia', recoveryCode: fresh.recoveryCode, newPassword: 'x' })).issuedCredential);
});


test('the configured owner can select people without a purchase', async (t) => {
  const oldOwner = process.env.TOPTRUMPS_STATS_OWNER;
  process.env.TOPTRUMPS_STATS_OWNER = 'stats-owner';
  t.after(() => {
    if (oldOwner === undefined) delete process.env.TOPTRUMPS_STATS_OWNER;
    else process.env.TOPTRUMPS_STATS_OWNER = oldOwner;
  });
  const w = world();
  const owner = await acct.signUp(w.ctx, null, { username: 'Stats-Owner', password: 'x' });
  const other = await acct.signUp(w.ctx, null, { username: 'visitor', password: 'x' });
  const ownerAccess = await acct.me(w.ctx, owner.issuedCredential);
  const otherAccess = await acct.me(w.ctx, other.issuedCredential);
  assert.equal(ownerAccess.owner, true);
  assert.equal(ownerAccess.access.person, true);
  assert.equal(otherAccess.owner, undefined);
  assert.equal(otherAccess.access.person, false);
});
