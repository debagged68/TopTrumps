import speakerPortraits from "./speaker-portraits.json" with { type: "json" };

// Shared catalogue. Ownership stays server controlled until checkout is connected.
export const PACKS = [
  {
    id: "donald",
    art: "/packs/donald.webp",
    name: "The Donald Deck",
    short: "Donald",
    blurb: "An all-round favourite demonstrating strength of character across all the sins.",
    cards: 45,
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
    cards: 1,
    owned: true,
    available: true,
    computerOnly: true,
  },
  {
    id: "westminster",
    art: "/packs/westminster.webp",
    name: "The Westminster Pack",
    short: "Westminster",
    blurb: "When you need to win on Greed, Pride or Wrath.",
    cards: 12,
    owned: true,
    available: true,
  },
  {
    id: "unreality-tv",
    art: "/packs/unreality-tv.webp",
    name: "Un-Reality TV",
    short: "Un-Reality TV",
    blurb: "Surely more Stupid than the Donald?",
    cards: 25,
    owned: true,
    available: true,
  },
];

export function speakerName(speaker) {
  return speaker?.replace(/^Attributed to /i, "").trim();
}

export function cardArtwork(id, speaker) {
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
