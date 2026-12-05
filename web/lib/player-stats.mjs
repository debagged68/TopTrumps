import { createHash } from 'node:crypto';
import { op } from './challenge-store.mjs';

const total = { pk: 'PLAYERSTATS', sk: 'TOTAL' };
const marker = identity => ({
  pk: `PLAYED#${createHash('sha256').update(identity).digest('hex')}`,
  sk: 'META',
});

export function statsOwner(env = process.env) {
  const username = env.TOPTRUMPS_STATS_OWNER?.toLowerCase();
  return /^[a-z0-9._-]{3,24}$/.test(username ?? '') ? username : null;
}

export async function recordPlayers(store, identities) {
  const keys = [...new Set(identities)].map(marker);
  for (let attempt = 0; attempt < 4; attempt++) {
    const existing = await Promise.all(keys.map(key => store.get(key)));
    const unseen = keys.filter((_, index) => !existing[index]);
    if (!unseen.length) return;
    if (await store.commit([
      ...unseen.map(key => op.create(key)),
      op.add(total, 'players', unseen.length),
    ])) return;
  }
  throw new Error('Player count update conflicted.');
}

export const funnelStep = (field) => op.add(total, field, 1);

export async function recordFunnelStep(store, field) {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (await store.commit([funnelStep(field)])) return;
  }
  throw new Error('Funnel count update conflicted.');
}

export const recordCardCreated = store => recordFunnelStep(store, 'cardsCreated');

export async function playerStats(store) {
  const record = await store.get(total);
  return {
    players: record?.players ?? 0,
    cardsCreated: record?.cardsCreated ?? 0,
    siteOpens: record?.siteOpens ?? 0,
    computerSelected: record?.computerSelected ?? 0,
    friendSelected: record?.friendSelected ?? 0,
    sendSinSelected: record?.sendSinSelected ?? 0,
    purchaseScreenViews: record?.purchaseScreenViews ?? 0,
    checkoutsStarted: record?.checkoutsStarted ?? 0,
    purchases: record?.purchases ?? 0,
  };
}
