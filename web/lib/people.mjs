// Person slots use the same display identity as the picker, including the distinct
// President Donald entry for the extended deck.
import { cardPersonName } from "./packs.mjs";

export const PERSON_PREFIX = "person:";

export function personKey(name) {
  return String(name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const personSlot = (name) => PERSON_PREFIX + personKey(name);

export const isPersonSlot = (value) =>
  typeof value === "string" &&
  value.startsWith(PERSON_PREFIX) &&
  value.length > PERSON_PREFIX.length;

export const personOfSlot = (slot) => slot.slice(PERSON_PREFIX.length);

export const cardPerson = (card) => personKey(cardPersonName(card));
