import assert from 'node:assert/strict';
import test from 'node:test';
import { memoryStore, dynamoStore } from '../lib/challenge-store.mjs';
import { playerStats, recordCardCreated, recordFunnelStep, recordPlayers, statsOwner } from '../lib/player-stats.mjs';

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
