import { mkdir, copyFile, readFile, readdir, access, writeFile } from "node:fs/promises";
import { cardArtwork, cardPersonName, PACKS } from "../lib/packs.mjs";
const root = new URL("../", import.meta.url);
await mkdir(new URL("data/", root), { recursive: true });
await mkdir(new URL("public/", root), { recursive: true });
const source = new URL("../content/server/donald.json", root);
const packContent = new Map(await Promise.all(PACKS.map(async ({ id }) => [
  id,
  JSON.parse(await readFile(new URL(`../content/server/${id}.json`, root), "utf8")),
])));
const dataset = packContent.get("donald");
if (!dataset.cards?.length)
  throw Error("Generate canonical content/server/donald.json first.");
await copyFile(source, new URL("data/donald.json", root));
const versions = [`donald:${dataset.deck.document_version}`];
const cards = [...dataset.cards];
if (cards.filter(({ status }) => status === "candidate").length !== PACKS.find(({ id }) => id === "donald").cards)
  throw Error("The Donald Deck playable card count does not match the pack catalogue.");
for (const pack of PACKS.filter(({ id, available }) => id !== "donald" && available)) {
  const content = packContent.get(pack.id);
  const playable = content.cards.filter((card) => card.status === "candidate");
  const ids = new Set(content.cards.map(({ id }) => id));
  if (content.deck.slug !== pack.id || playable.length !== pack.cards ||
      playable.length < (pack.id === "donald-extended" ? 2 : 4) || ids.size !== content.cards.length)
    throw Error(`${pack.name} card IDs or playable card count are invalid.`);
  for (const card of playable) {
    if (pack.id === "donald-extended") {
      // This deck uses the same editorial export schema as the main Donald deck.
      if (!card.id.startsWith("donald-") || !card.front || !card.speaker ||
          !card.attribution || !card.verif ||
          !dataset.categories.every(({ name }) =>
            Number.isInteger(card.scores?.[name]) &&
            card.scores[name] >= 1 && card.scores[name] <= 100
          ))
        throw Error(`${card.id} needs a quote, speaker, attribution, verification note, and six scores.`);
      const context = card.context ?? `Attributed to Donald Trump. Exact wording unverified.${card.n === 42 ? " The supplied quote is an incomplete excerpt." : ""}`;
      cards.push({ ...card, packId: pack.id, context });
      continue;
    }
    const hasSource = Array.isArray(card.sources) &&
      (card.sources.length > 0 ||
        (card.attributionUnverified === true && card.description &&
          card.speaker?.startsWith("Attributed to ")));
    if (card.packId !== pack.id || !card.id.startsWith(`${pack.id}-`) ||
        !card.speaker || !card.front || !hasSource ||
        !dataset.categories.every(({ name }) =>
          Number.isInteger(card.scores?.[name]) &&
          card.scores[name] >= 1 && card.scores[name] <= 100
        ))
      throw Error(`${card.id} needs a valid pack ID, quote, speaker, source or attribution note, and six scores.`);
    cards.push({
      ...card,
      context: card.description,
      links: card.sources.map(({ url }) => ["Quote source", url]),
    });
  }
  versions.push(`${pack.id}:${content.deck.document_version}`);
}
if (new Set(cards.map(({ id }) => id)).size !== cards.length)
  throw Error("Card IDs must be unique across playable packs.");
await writeFile(new URL("data/game.json", root), JSON.stringify({
  ...dataset,
  deck: { ...dataset.deck, document_version: versions.join("+") },
  cards,
}));

await copyFile(
  new URL("../assets/artwork/donald-portrait.png", root),
  new URL("public/trump-art.png", root),
);
// Pack artwork is kept once in assets; publish optimised WebP and legacy PNG files.
await mkdir(new URL("public/packs/", root), { recursive: true });
const packArt = new URL("../assets/artwork/packs/", root);
for (const f of await readdir(packArt).catch(() => []))
  if (/\.(png|webp)$/.test(f))
    await copyFile(new URL(f, packArt), new URL("public/packs/" + f, root));
for (const pack of PACKS) await access(new URL("public" + pack.art, root));
await mkdir(new URL("public/portraits/", root), { recursive: true });
// Publish only display details. Quotes, scores and editorial fields stay in game.json.
const team = new Map();
for (const pack of PACKS) {
  for (const card of packContent.get(pack.id).cards) {
    const name = cardPersonName({ ...card, packId: pack.id });
    if (!name) continue;
    if (!team.has(name)) {
      team.set(name, { name, portrait: cardArtwork(card.id, card.speaker, pack.id).src, packs: [], quoteCount: 0, playableCount: 0 });
    }
    const character = team.get(name);
    character.quoteCount += 1;
    if (card.status === "candidate") character.playableCount += 1;
    if (!character.packs.includes(pack.name)) character.packs.push(pack.name);
  }
}
await writeFile(new URL("data/team.json", root), JSON.stringify([...team.values()]));
const portraitPaths = new Set([...team.values()].map(({ portrait }) => portrait)
  .filter((src) => src.startsWith("/portraits/")));
for (const src of portraitPaths) {
  await copyFile(
    new URL(`../assets/artwork${src}`, root),
    new URL(`public${src}`, root),
  );
}
console.log("Prepared canonical card content and artwork.");
