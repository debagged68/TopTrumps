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

export async function playerCount(store) {
  return (await store.get(total))?.players ?? 0;
}
