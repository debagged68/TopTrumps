import { createHash } from 'node:crypto';
import { op } from './challenge-store.mjs';
import { campaignKey, sourceKey } from './attribution.mjs';

const total = { pk: 'PLAYERSTATS', sk: 'TOTAL' };
const marker = identity => ({
  pk: `PLAYED#${createHash('sha256').update(identity).digest('hex')}`,
  sk: 'META',
});

export function statsOwner(env = process.env) {
  const username = env.TOPTRUMPS_STATS_OWNER?.toLowerCase();
  return /^[a-z0-9._-]{3,24}$/.test(username ?? '') ? username : null;
}

export function playerAttribution(attribution, guest) {
  return {
    source: sourceKey(attribution?.source),
    campaign: campaignKey(attribution?.campaign),
    type: guest?.accountId === statsOwner() && !!guest?.accountId
      ? 'owner' : guest?.accountId ? 'signed-in' : 'guest',
  };
}

const attributionMarker = (identity) => ({ ...marker(identity), sk: 'ATTRIBUTED' });

export function attributionStep(attribution, field, amount = 1) {
  const { source, campaign, type } = attribution;
  return op.add({ pk: total.pk, sk: `ATTR#${source}#${campaign}#${type}` }, field, amount);
}

export async function recordPlayers(store, identities, attribution) {
  const unique = [...new Set(identities)];
  const players = unique.map(marker);
  const attributed = attribution ? unique.map(attributionMarker) : [];
  for (let attempt = 0; attempt < 4; attempt++) {
    const unrecorded = async keys => {
      const existing = await Promise.all(keys.map(key => store.get(key)));
      return keys.filter((_, index) => !existing[index]);
    };
    const [unseen, unknownSource] = await Promise.all([unrecorded(players), unrecorded(attributed)]);
    if (!unseen.length && !unknownSource.length) return;
    if (await store.commit([
      ...unseen.map(key => op.create(key)),
      ...unknownSource.map(key => op.create(key)),
      ...(unseen.length ? [op.add(total, 'players', unseen.length)] : []),
      ...(unknownSource.length ? [attributionStep(attribution, 'players', unknownSource.length)] : []),
    ])) return;
  }
  throw new Error('Player count update conflicted.');
}

export const funnelStep = (field) => op.add(total, field, 1);

export async function recordFunnelStep(store, field, attribution) {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (await store.commit([
      funnelStep(field),
      ...(attribution ? [attributionStep(attribution, field)] : []),
    ])) return;
  }
  throw new Error('Funnel count update conflicted.');
}

export async function attributionStats(store) {
  const rows = [];
  let before;
  while (true) {
    const batch = await store.query(total.pk, 'ATTR#', 100, before);
    for (const item of batch) {
      const [, source, campaign, type] = item.sk.split('#');
      rows.push({
        source, campaign, type,
        siteOpens: item.siteOpens ?? 0,
        players: item.players ?? 0,
        purchases: item.purchases ?? 0,
        miniGameStarts: item.miniGameStarts ?? 0,
        miniGameCompletions: item.miniGameCompletions ?? 0,
        miniGameShares: item.miniGameShares ?? 0,
        miniGameMainClicks: item.miniGameMainClicks ?? 0,
      });
    }
    if (batch.length < 100) return rows;
    before = batch.at(-1).sk;
  }
}

export const recordCardCreated = store => recordFunnelStep(store, 'cardsCreated');

export async function playerStats(store) {
  const record = await store.get(total);
  return {
    players: record?.players ?? 0,
    cardsCreated: record?.cardsCreated ?? 0,
    siteOpens: record?.siteOpens ?? 0,
    computerSelected: record?.computerSelected ?? 0,
    rivalSelected: record?.rivalSelected ?? 0,
    friendSelected: record?.friendSelected ?? 0,
    sendSinSelected: record?.sendSinSelected ?? 0,
    purchaseScreenViews: record?.purchaseScreenViews ?? 0,
    coffeeOfferViews: record?.coffeeOfferViews ?? 0,
    purchaseButtonClicks: record?.purchaseButtonClicks ?? 0,
    checkoutButtonClicks: record?.checkoutButtonClicks ?? 0,
    checkoutsStarted: record?.checkoutsStarted ?? 0,
    purchases: record?.purchases ?? 0,
    miniGameStarts: record?.miniGameStarts ?? 0,
    miniGameCompletions: record?.miniGameCompletions ?? 0,
    miniGameShares: record?.miniGameShares ?? 0,
    miniGameMainClicks: record?.miniGameMainClicks ?? 0,
  };
}
