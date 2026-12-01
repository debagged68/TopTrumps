import speakerPortraits from "./speaker-portraits.json" with { type: "json" };

// Shared catalogue. Ownership stays server controlled until checkout is connected.
export const PACKS = [
  {
    id: "donald",
    art: "/packs/donald.webp",
    name: "The Donald Deck",
    short: "Donald",
    blurb: "An all-round favourite demonstrating strength of character across all the sins.",
    cards: 44,
    owned: true,
    available: true,
  },
  {
    id: "donald-extended",
    art: "/packs/donald-extended.webp",
    name: "President Trump",
    short: "President Trump",
    subtitle: "The Donald Deck Extended",
    blurb: "Even more, all post Presidency.",
    cards: 8,
    owned: true,
    available: true,
  },
  {
    id: "westminster",
    art: "/packs/westminster.webp",
    name: "The Westminster Pack",
    short: "Westminster",
    blurb: "When you need to win on Greed, Pride or Wrath.",
    cards: 23,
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
];

export function speakerName(speaker) {
  return speaker?.replace(/^Attributed to /i, "").trim();
}

export function cardPersonName(card) {
  const name = speakerName(card.speaker);
  return card.packId === "donald-extended" && name === "Donald Trump" ? "President Donald" : name;
}

// Older saved rounds stored the card ID but omitted the pack.
const legacyPresidentCards = new Set(["donald-41", "donald-42", "donald-48", "donald-49", "donald-50", "donald-51"]);

export function isPresidentCard(card) {
  return card?.packId === "donald-extended" || (!card?.packId && legacyPresidentCards.has(card?.id));
}

// The Donald Deck is the strongest, so the dealer gets a head start against it: a player's card
// from that deck loses DEALER_ADVANTAGE points on the sin it plays. President Donald cards and
// every other deck are unaffected.
export const DEALER_ADVANTAGE = 5;
export function hasDealerAdvantage(card) {
  return /^donald-\d+$/.test(card?.id ?? "") && !isPresidentCard(card);
}

export function cardArtwork(id, speaker, packId) {
  if (cardPersonName({ speaker, packId }) === "President Donald" ||
      (!packId && legacyPresidentCards.has(id)))
    return { src: "/portraits/president-donald-megaphone.webp", alt: "Caricature of President Donald", type: "image/webp" };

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
