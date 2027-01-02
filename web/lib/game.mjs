import { randomInt, randomUUID } from "node:crypto";
import { PACKS, DEALER_ADVANTAGE, hasDealerAdvantage } from "./packs.mjs";
import { isPersonSlot, personOfSlot, cardPerson } from "./people.mjs";
export const RULES_VERSION = "3.4"; // Unified Donald Deck.
// Player-facing rule violations. Anything else thrown is treated as a server fault.
export class GameError extends Error {
  constructor(message, status = 400, code = "invalid") {
    super(message);
    this.name = "GameError";
    this.status = status;
    this.code = code;
  }
}
export function verifiedQuoteSource(card) {
  if (card.speaker !== "Donald Trump") return {};
  // Prefer the source for the quote over a separate link for its context.
  const sources = card.links ?? [];
  const source = sources.find((link) => link[2] === "Source links")
    ?? sources.find((link) => link[2] !== "Context source");
  const url = source?.[1];
  return /^https?:\/\//i.test(url ?? "") ? { sourceUrl: url } : {};
}
export function quoteFront(card) {
  return {
    id: card.id,
    label: card.label,
    front: card.front,
    speaker: card.speaker,
    ...verifiedQuoteSource(card),
    ...(card.packId === "donald-extended" ? { packId: card.packId } : {}),
    ...(card.context ? { context: card.context } : {}),
  };
}
// Only explicitly approved front context can accompany an opponent’s quote before reveal.
export function hiddenFront(card) {
  return {
    id: card.id,
    label: card.label,
    front: card.front,
    speaker: card.speaker,
    ...verifiedQuoteSource(card),
    ...(card.contextOnFront && card.context ? { context: card.context } : {}),
    ...(card.packId === "donald-extended" ? { packId: card.packId } : {}),
  };
}
export function snapshot(card) {
  return {
    ...quoteFront(card),
    ...(card.contextOnFront ? { contextOnFront: true } : {}),
    scores: { ...card.scores },
    rationale: { ...card.rationale },
    links: card.links.map((x) => [...x]),
  };
}
// Shared primitives: computer rounds and human challenges must use these, never a copy.
export function eligibleCards(dataset) {
  return dataset.cards.filter((c) => c.status === "candidate");
}
// Draw `count` distinct cards without replacement. random(n) returns an integer in [0, n).
export function drawDistinct(cards, count, random = randomInt) {
  const remaining = [...cards];
  return Array.from({ length: count }, () =>
    snapshot(remaining.splice(random(remaining.length), 1)[0]),
  );
}
// The one place a score comparison happens. 'win' means `first` beats `second`.
export function compareScores(first, second) {
  return first > second ? "win" : first < second ? "loss" : "draw";
}
// A hand is always two slots. Each slot is a pack id or a person slot ("person:<key>"),
// one card drawn from each. Person slots need Person access, checked by the caller
// (entitlements.mjs) before dealing; here we only check the slot names a real source.
const isPackSlot = (id) =>
  PACKS.some((pack) => pack.id === id && pack.owned && pack.available);

export function slotCards(dataset, slot) {
  const playable = eligibleCards(dataset);
  if (isPersonSlot(slot)) {
    const person = personOfSlot(slot);
    return playable.filter((card) => cardPerson(card) === person);
  }
  return playable.filter((card) => (card.packId || "donald") === slot);
}

export function validatePacks(packs = ["donald", "donald"], dataset) {
  if (
    !Array.isArray(packs) ||
    packs.length !== 2 ||
    packs.some((id) => typeof id !== "string" || id.length > 80)
  )
    throw new GameError("Choose two available packs.");
  packs = packs.map((id) => id === "donald-extended" ? "donald" : id);
  for (const id of packs) {
    if (isPersonSlot(id)) {
      if (!dataset || !slotCards(dataset, id).length)
        throw new GameError("Choose two available packs or people.");
    } else if (!isPackSlot(id)) throw new GameError("Choose two available packs.");
  }
  // The same source twice needs enough cards that two different ones can be drawn.
  if (packs[0] === packs[1]) {
    const size = isPersonSlot(packs[0])
      ? slotCards(dataset, packs[0]).length
      : PACKS.find((pack) => pack.id === packs[0]).cards;
    if (size < 4)
      throw new GameError(
        isPersonSlot(packs[0])
          ? "Choose someone else for the other card."
          : "Choose a different pack for the other card.",
      );
  }
  return [...packs];
}
// Newest first, bounded and unique. All weights stay positive: recent cards are
// discouraged rather than banned, so small packs can never become undealable.
export const RECENT_CARD_LIMIT = 24;
export function rememberCards(recent = [], ids = []) {
  return [
    ...new Set([...ids, ...recent].filter((id) => typeof id === "string")),
  ].slice(0, RECENT_CARD_LIMIT);
}
export function selectWeighted(cards, recent = [], random = randomInt) {
  const weights = cards.map((card) => {
    const index = recent.indexOf(card.id);
    return index < 0 ? 32 : index < 8 ? 1 : index < 16 ? 4 : 8;
  });
  let ticket = random(weights.reduce((sum, weight) => sum + weight, 0));
  for (let i = 0; i < cards.length; i++) {
    ticket -= weights[i];
    if (ticket < 0) return cards[i];
  }
  throw new Error("Invalid random ticket.");
}
export function drawHand(
  dataset,
  packs,
  random = randomInt,
  excluded = [],
  recent = [],
) {
  return drawCards(dataset, validatePacks(packs, dataset), excluded, (_, cards) =>
    selectWeighted(cards, recent, random),
  );
}

function drawCards(dataset, packs, excluded, select) {
  const remaining = eligibleCards(dataset).filter(
    (card) => !excluded.includes(card.id),
  );
  return packs.map((pack) => {
    const source = new Set(slotCards(dataset, pack).map((card) => card.id));
    const eligible = remaining.filter((card) => source.has(card.id));
    if (!eligible.length)
      throw new GameError("Not enough cards in this pack.", 503);
    const selected = select(pack, eligible);
    remaining.splice(remaining.findIndex((card) => card.id === selected.id), 1);
    return snapshot(selected);
  });
}
const COMPUTER_OUTCOME = {
  win: "You win",
  loss: "Computer wins",
  draw: "Draw",
};
// Both the opening draw and later hand use the same shuffled-pile history.
function packSelector(drawnByPack, random) {
  return (pack, eligible) => {
    const drawn = drawnByPack[pack] ?? [];
    const unseen = eligible.filter((card) => !drawn.includes(card.id));
    const pool = unseen.length ? unseen : eligible;
    const card = pool[random(pool.length)];
    drawnByPack[pack] = [...(unseen.length ? drawn : []), card.id];
    return card;
  };
}
export function deal(dataset, mode, random = randomInt, packs, drawnByPack = {}, rival, deferHand = false) {
  if (!["first", "second", "donald"].includes(mode))
    throw new GameError("Choose who takes the deal.");
  if (deferHand && (mode !== "donald" || rival))
    throw new GameError("Only The Donald can draw first.");
  const nominated = deferHand ? [] : validatePacks(packs, dataset);
  const select = packSelector(drawnByPack, random);
  const cards = deferHand ? [] : drawCards(dataset, nominated, [], select);
  const opponentPack = rival ?? (mode === "donald" ? "donald" : nominated[random(nominated.length)]);
  const [opponent] = drawCards(dataset, [opponentPack], cards.map((card) => card.id), select);
  const categories = dataset.categories.map((c) => c.name);
  const ordered = categories
    .map((category, index) => ({
      category,
      index,
      score: opponent.scores[category],
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
  return {
    roundId: randomUUID(),
    rulesVersion: RULES_VERSION,
    contentVersion: dataset.deck.document_version,
    categories,
    mode,
    cards,
    opponent,
    lockedCategory: ordered[0].category,
    stage: deferHand ? "choosing" : "dealt",
    result: null,
  };
}
// The opponent and their chosen sin are already pinned. Deal the player's
// selected packs once, without consuming or replacing another opponent card.
export function dealPlayerHand(round, dataset, packs, drawnByPack = {}, random = randomInt) {
  if (round.stage !== "choosing") return round;
  const nominated = validatePacks(packs, dataset);
  const cards = drawCards(dataset, nominated, [round.opponent.id], packSelector(drawnByPack, random));
  return { ...round, cards, stage: "dealt" };
}
export function scoreAgainstDealer(card, category, rulesVersion = RULES_VERSION) {
  const rawScore = card.scores[category];
  const penalty = hasDealerAdvantage(card, rulesVersion < "3.4") ? DEALER_ADVANTAGE : 0;
  return { rawScore, penalty, score: Math.max(0, rawScore - penalty) };
}

export function commit(round, cardId, category) {
  if (round.stage === "choosing") throw new GameError("Deal your two cards first.");
  if (round.stage !== "dealt") return round;
  const card = round.cards.find((c) => c.id === cardId);
  if (!card) throw new GameError("Choose your dealt card.");
  const sin = round.mode === "first" ? category : round.lockedCategory;
  if (!round.categories.includes(sin))
    throw new GameError("Choose a valid sin.");
  const { rawScore: rawYours, penalty, score: yours } = scoreAgainstDealer(card, sin, round.rulesVersion ?? "3.3");
  const theirs = round.opponent.scores[sin];
  return {
    ...round,
    stage: round.mode === "donald" ? "revealed" : "committed",
    result: {
      card: card.id,
      category: sin,
      yours,
      theirs,
      ...(penalty ? { rawYours, penalty } : {}),
      outcome: COMPUTER_OUTCOME[compareScores(yours, theirs)],
    },
  };
}
export function reveal(round) {
  if (round.stage === "dealt" || round.stage === "choosing")
    throw new GameError("Play a card before turning the computer’s card.");
  return { ...round, stage: "revealed" };
}
export function playerView(c) {
  return {
    ...quoteFront(c),
    scores: c.scores,
  };
}
export function view(round) {
  const committed = round.stage === "committed" || round.stage === "revealed";
  const response = {
    roundId: round.roundId || null,
    ...(round.rivalGuestId ? { rival: true } : {}),
    mode: round.mode,
    ...(round.stage === "choosing" ? { awaitingHand: true } : {}),
    cards: round.cards.map(playerView),
    categories: round.categories,
    committed,
    done: round.stage === "revealed",
    contentVersion: round.contentVersion,
    rulesVersion: round.rulesVersion,
  };
  if (round.mode !== "first")
    response.opponentFront = hiddenFront(round.opponent);
  if (committed) {
    response.opponentFront = hiddenFront(round.opponent);
    response.playedCardId = round.result.card;
    response.played = playerView(
      round.cards.find((c) => c.id === round.result.card),
    );
  }
  if (round.stage === "revealed") {
    response.result = round.result;
    response.opponent = round.opponent;
    response.played = round.cards.find((c) => c.id === round.result.card);
  }
  return response;
}
