import speakerPortraits from "./speaker-portraits.json" with { type: "json" };

// Shared catalogue. Ownership stays server controlled until checkout is connected.
export const PACKS = [
  {
    id: "donald",
    art: "/packs/donald.webp",
    name: "The Donald Deck",
    short: "Donald",
    blurb: "An all-round favourite demonstrating strength of character across all the sins.",
    cards: 54,
    owned: true,
    available: true,
  },
  {
    id: "westminster",
    art: "/packs/westminster.webp",
    name: "The Westminster Pack",
    short: "Westminster",
    blurb: "When you need to win on Greed, Pride or Wrath.",
    cards: 25,
    owned: true,
    available: true,
  },
  {
    id: "unreality-tv",
    art: "/packs/unreality-tv.webp",
    name: "Un-Reality TV",
    short: "Un-Reality TV",
    blurb: "Surely more Stupid than the Donald?",
    cards: 29,
    owned: true,
    available: true,
  },
  {
    id: "washington-roast",
    art: "/packs/washington-roast.webp",
    name: "The Washington Roast",
    short: "The Washington Roast",
    blurb: "Presidential punchlines and political gaffes from across the Atlantic.",
    cards: 28,
    owned: true,
    available: true,
  },
];

// Select two distinct available, owned decks for the one-tap Donald game.
// The selected deck IDs are passed unchanged to the existing server-side deal.
export function chooseQuickDealPacks(random = Math.random) {
  const available = PACKS.filter((pack) => pack.available && pack.owned && pack.cards > 0);
  if (available.length < 2) throw new Error("Two free decks are required for a quick deal.");
  const first = available[Math.floor(random() * available.length)];
  const remaining = available.filter((pack) => pack.id !== first.id);
  return [first.id, remaining[Math.floor(random() * remaining.length)].id];
}

export function speakerName(speaker) {
  return speaker?.replace(/^Attributed to /i, "").trim();
}

// Older rounds used separate rules for these cards and sometimes omitted the pack ID.
const legacyPresidentCards = new Set(["donald-41", "donald-42", "donald-48", "donald-49", "donald-50", "donald-51"]);

export const DEALER_ADVANTAGE = 5;
export function hasDealerAdvantage(card, legacyRules = false) {
  if (!/^donald-\d+$/.test(card?.id ?? "")) return false;
  return !legacyRules || !(card.packId === "donald-extended" || (!card.packId && legacyPresidentCards.has(card.id)));
}

// Quotes dated to either presidential term in the Donald catalogue.
const presidentialQuoteIds = new Set([
  "donald-36", "donald-38", "donald-39", "donald-40", "donald-41", "donald-42",
  "donald-43", "donald-44", "donald-45", "donald-46", "donald-47", "donald-48",
  "donald-49", "donald-50", "donald-51", "donald-52", "donald-53", "donald-54", "donald-55",
]);
export const PRESIDENT_PORTRAIT = "/portraits/president-donald-megaphone.webp";

export function cardArtwork(id, speaker) {
  if (presidentialQuoteIds.has(id)) {
    return { src: PRESIDENT_PORTRAIT, alt: "Caricature of Donald Trump as President", type: "image/webp" };
  }

  const name = speakerName(speaker);
  const pack = PACKS.find(
    (pack) => pack.id !== "donald" && id?.startsWith(`${pack.id}-`),
  );
  const portrait = name && Object.hasOwn(speakerPortraits, name)
    ? speakerPortraits[name]
    : undefined;
  if (portrait) {
    return {
      src: `/portraits/${portrait}`,
      alt: `Caricature of ${name}`,
      type: "image/webp",
    };
  }
  return pack
    ? { src: pack.art, alt: `${pack.short} pack artwork`, type: "image/webp" }
    : { src: "/trump-art.png", alt: "Satirical portrait of Donald Trump", type: "image/png" };
}
