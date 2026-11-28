import { mkdir, copyFile, readFile, readdir, access, writeFile } from "node:fs/promises";
import { PACKS } from "../lib/packs.mjs";
const root = new URL("../", import.meta.url);
await mkdir(new URL("data/", root), { recursive: true });
await mkdir(new URL("public/", root), { recursive: true });
const source = new URL("../content/server/donald.json", root);
const dataset = JSON.parse(await readFile(source, "utf8"));
if (!dataset.cards?.length)
  throw Error("Generate canonical content/server/donald.json first.");
await copyFile(source, new URL("data/donald.json", root));
const tv = JSON.parse(
  await readFile(new URL("../content/server/unreality-tv.json", root), "utf8"),
);
const playableTV = tv.cards.filter((card) => card.status === "candidate");
const tvPack = PACKS.find((pack) => pack.id === tv.deck.slug);
if (playableTV.length !== tvPack?.cards || playableTV.length < 4 ||
    new Set(tv.cards.map((card) => card.id)).size !== tv.cards.length)
  throw Error("Un-Reality TV card IDs or playable card count are invalid.");
for (const card of playableTV) {
  if (!card.speaker || !card.front || !card.sources.length ||
      !dataset.categories.every(({ name }) =>
        Number.isInteger(card.scores?.[name]) &&
        card.scores[name] >= 1 && card.scores[name] <= 100
      ))
    throw Error(`Un-Reality TV card ${card.id} needs a quote, speaker, source and six valid scores.`);
}
await writeFile(new URL("data/game.json", root), JSON.stringify({
  ...dataset,
  deck: {
    ...dataset.deck,
    document_version: `donald:${dataset.deck.document_version}+unreality-tv:${tv.deck.document_version}`,
  },
  cards: [
    ...dataset.cards,
    ...playableTV.map((card) => ({
      ...card,
      context: card.description,
      links: card.sources.map(({ url }) => ["Quote source", url]),
    })),
  ],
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
console.log("Prepared canonical card content and artwork.");
