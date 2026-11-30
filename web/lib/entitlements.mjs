// Paid access to features. Entitlements live on the guest (GUEST#<id> | ENT#<name>) and are
// written only by a verified payment webhook, never by the browser.
import { key } from "./challenge-store.mjs";
import { GameError } from "./game.mjs";
import { isPersonSlot } from "./people.mjs";

export const PERSON_ACCESS = "person";

export const hasPersonSlot = (packs) => Array.isArray(packs) && packs.some(isPersonSlot);

export async function hasPersonAccess(store, guestId) {
  if (!guestId) return false;
  return !!(await store.get(key.entitlement(guestId, PERSON_ACCESS)));
}

// Choosing by person is paid. Packs stay free and need no entitlement.
export async function requirePersonAccess(store, guestId, packs) {
  if (hasPersonSlot(packs) && !(await hasPersonAccess(store, guestId)))
    throw new GameError("Choose by person needs Person access.", 403, "entitlement");
}
