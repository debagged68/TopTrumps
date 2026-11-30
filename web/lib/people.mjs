// A "person" is a speaker across every pack. Their stable key is derived from the display
// name, so the server and the browser always agree on which cards belong to whom.
import { speakerName } from "./packs.mjs";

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

export const cardPerson = (card) => personKey(speakerName(card.speaker));
