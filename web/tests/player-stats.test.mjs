import assert from 'node:assert/strict';
import test from 'node:test';
import { memoryStore, dynamoStore } from '../lib/challenge-store.mjs';
import { attributionStats, playerAttribution, playerStats, recordCardCreated, recordFunnelStep, recordPlayers, statsOwner } from '../lib/player-stats.mjs';

test('repeat and concurrent completions count each identity once', async () => {
  const store = memoryStore();
  assert.equal((await playerStats(store)).players, 0);
  await Promise.all([
    recordPlayers(store, ['guest:alice', 'guest:bob']),
    recordPlayers(store, ['guest:bob', 'session:browser']),
    recordPlayers(store, ['guest:alice', 'guest:alice']),
  ]);
  await recordPlayers(store, ['guest:alice', 'session:browser']);
  assert.equal((await playerStats(store)).players, 3);
});

test('DynamoDB writes the hashed identity and increments the total in one transaction', async () => {
  const calls = [];
  const store = dynamoStore({ table: 'test', client: {
    async send(command) { calls.push(command.input); return {}; },
  } });
  await recordPlayers(store, ['session:example']);
  const [, commit] = calls;
  const [{ Put }, { Update }] = commit.TransactItems;
  assert.match(Put.Item.pk, /^PLAYED#[0-9a-f]{64}$/);
  assert.equal(Put.ConditionExpression, 'attribute_not_exists(pk)');
  assert.equal(Update.UpdateExpression, 'ADD #field :amount');
  assert.equal(Update.ExpressionAttributeValues[':amount'], 1);
});

test('a stats owner must be a valid configured account username', () => {
  assert.equal(statsOwner({}), null);
  assert.equal(statsOwner({ TOPTRUMPS_STATS_OWNER: 'Game.Owner' }), 'game.owner');
  assert.equal(statsOwner({ TOPTRUMPS_STATS_OWNER: '*' }), null);
});

test('card exports increment their own counter without changing the player total', async () => {
  const store = memoryStore();
  await recordPlayers(store, ['guest:alice']);
  await Promise.all([recordCardCreated(store), recordCardCreated(store)]);
  await recordFunnelStep(store, 'siteOpens');
  await recordFunnelStep(store, 'sendSinSelected');
  const stats = await playerStats(store);
  assert.equal(stats.players, 1);
  assert.equal(stats.cardsCreated, 2);
  assert.equal(stats.siteOpens, 1);
  assert.equal(stats.sendSinSelected, 1);
  assert.equal(stats.purchases, 0);
});


test('source breakdown counts opens and first tracked plays separately from historical totals', async () => {
  const store = memoryStore();
  await recordPlayers(store, ['guest:existing']);
  const x = playerAttribution({ source: 'twitter', campaign: 'Wind-Turbine' }, { accountId: 'regular' });
  const facebook = playerAttribution({ source: 'facebook' }, null);
  await recordFunnelStep(store, 'siteOpens', x);
  await recordPlayers(store, ['guest:existing'], x);
  await recordPlayers(store, ['guest:existing'], facebook);
  assert.equal((await playerStats(store)).players, 1);
  assert.deepEqual(await attributionStats(store), [
    { source: 'x', campaign: 'wind-turbine', type: 'signed-in', siteOpens: 1, players: 1, purchases: 0, miniGameStarts: 0, miniGameCompletions: 0, miniGameShares: 0, miniGameMainClicks: 0 },
  ]);
});

test('referrers are reduced to known sources and campaign tags reject URLs', async () => {
  const { referralSource, campaignKey } = await import('../lib/attribution.mjs');
  assert.equal(referralSource('https://l.facebook.com/l.php?name=someone'), 'facebook');
  assert.equal(referralSource('https://www.google.co.uk/search?q=foo'), 'google');
  assert.equal(referralSource('https://t.co/example'), 'x');
  assert.equal(referralSource('https://www.trumpthatquote.com/videos'), null);
  assert.equal(referralSource('https://checkout.stripe.com/c/pay'), null);
  assert.equal(referralSource('https://other.example/private/path'), 'other');
  assert.equal(campaignKey('https://example.com/name'), '');
});

test('the coffee funnel measures offer visibility, purchase intent and payment attempts independently', async () => {
  const store = memoryStore();
  const initial = await playerStats(store);
  assert.equal(initial.coffeeOfferViews, 0);
  assert.equal(initial.purchaseButtonClicks, 0);
  assert.equal(initial.checkoutButtonClicks, 0);
  await recordFunnelStep(store, 'purchaseScreenViews');
  await recordFunnelStep(store, 'coffeeOfferViews');
  await recordFunnelStep(store, 'purchaseButtonClicks');
  await recordFunnelStep(store, 'purchaseButtonClicks');
  await recordFunnelStep(store, 'checkoutButtonClicks');
  const result = await playerStats(store);
  assert.equal(result.purchaseScreenViews, 1);
  assert.equal(result.coffeeOfferViews, 1);
  assert.equal(result.purchaseButtonClicks, 2);
  assert.equal(result.checkoutButtonClicks, 1);
  assert.equal(result.checkoutsStarted, 0);
  assert.equal(result.purchases, 0);
});

test('mini game actions do not inflate main-game player counts', async () => {
  const store = memoryStore();
  const attribution = playerAttribution({source:'instagram', campaign:'vegetable'}, null);
  for (const event of ['miniGameStarts','miniGameCompletions','miniGameShares','miniGameMainClicks']) await recordFunnelStep(store, event, attribution);
  const totals = await playerStats(store);
  assert.equal(totals.players, 0);
  assert.equal(totals.miniGameCompletions, 1);
  const [row] = await attributionStats(store);
  assert.equal(row.campaign, 'vegetable');
  assert.equal(row.miniGameStarts, 1);
  assert.equal(row.miniGameMainClicks, 1);
});
