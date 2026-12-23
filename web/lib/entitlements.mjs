// Paid access to features. Entitlements live on the guest (GUEST#<id> | ENT#<name>) and are
// written by a verified payment webhook. The configured owner also has access.
import { key, op } from "./challenge-store.mjs";
import { GameError } from "./game.mjs";
import { isPersonSlot } from "./people.mjs";
import { statsOwner } from "./player-stats.mjs";

export const PERSON_ACCESS = "person";

export const hasPersonSlot = (packs) => Array.isArray(packs) && packs.some(isPersonSlot);

export async function hasPersonAccess(store, guestId) {
  if (!guestId) return false;
  if (await store.get(key.entitlement(guestId, PERSON_ACCESS))) return true;
  const owner = statsOwner();
  return !!owner && (await store.get(key.guestAccount(guestId)))?.username === owner;
}

// Choosing by person is paid. Packs stay free and need no entitlement.
export async function requirePersonAccess(store, guestId, packs) {
  if (hasPersonSlot(packs) && !(await hasPersonAccess(store, guestId)))
    throw new GameError("Unlock every character to choose by person.", 403, "entitlement");
}

// Separate receipts for the two free features. The guest ID survives account creation.
const freeUseKey = (guestId, feature) => key.op(guestId, `free-${feature}`);

export async function freeFeatureLocked(store, guestId, feature, useId) {
  if (!guestId) return false;
  const receipt = await store.get(freeUseKey(guestId, feature));
  return !!receipt && receipt.useId !== useId && !(await hasPersonAccess(store, guestId));
}

function freeUseError(feature) {
  const name = feature === "friend" ? "friend challenge" : "Pick Your Rival matchup";
  return new GameError(`You’ve used your free ${name}. Unlock every character to use it again.`, 403, "free_used");
}

export async function requireFreeFeature(store, guestId, feature, useId) {
  if (await freeFeatureLocked(store, guestId, feature, useId)) throw freeUseError(feature);
}

export async function freeFeatureOps(store, guestId, feature, useId) {
  if (await hasPersonAccess(store, guestId)) return [];
  const receipt = await store.get(freeUseKey(guestId, feature));
  if (receipt?.useId === useId) return [];
  if (receipt) throw freeUseError(feature);
  return [op.create({ ...freeUseKey(guestId, feature), useId })];
}


export async function recordFreeFeatureUse(store, guestId, feature, useId) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const ops = await freeFeatureOps(store, guestId, feature, useId);
    if (!ops.length || await store.commit(ops)) return;
  }
  throw new GameError("Please try again.", 409, "conflict");
}
