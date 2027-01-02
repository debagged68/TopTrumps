import {
  deal,
  dealPlayerHand,
  commit,
  reveal,
  view,
  GameError,
} from "./game.mjs";
const DAY = 86400;
export function hasActiveRound(record, now) {
  return !!record && (record.roundExpiresAt ?? record.expiresAt) > now;
}
/** @param {{ rival?: string, prepareRival?: () => Promise<string>, authorizeRivalPlay?: (guestId: string, roundId: string) => Promise<void> }} options */
export async function transact(
  store,
  dataset,
  id,
  input,
  now = Math.floor(Date.now() / 1000),
  options = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new GameError("Invalid request.");
  if (!["start", "deal", "hand", "play", "reveal", "cancel"].includes(input.action))
    throw new GameError("Unknown game action.");
  const newRound = input.action === "start" || input.action === "deal";
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await store.read(id);
    const active = hasActiveRound(current, now) ? current : null;
    if (input.action === "cancel") {
      if (!active) return null;
      // End the round immediately but retain deck progress until TTL cleanup.
      if (
        await store.compareAndSet(
          {
            ...current,
            version: current.version + 1,
            roundExpiresAt: now,
            expiresAt: now + DAY,
          },
          current.version,
        )
      )
        return null;
      continue;
    }
    if (!newRound && !active)
      throw new GameError("This round has expired. Start a new deal.");
    const drawnByPack = { ...current?.drawnByPack };
    if (drawnByPack["donald-extended"]) {
      drawnByPack.donald = [...new Set([...(drawnByPack.donald ?? []), ...drawnByPack["donald-extended"]])];
      delete drawnByPack["donald-extended"];
    }
    let round;
    if (newRound) {
      if (active && active.round.stage !== "revealed" &&
        (!active.round.roundId || input.replaceRoundId !== active.round.roundId))
        return view(active.round);
      // Retries/double taps after replay return the already-created active round.
      round = deal(
        dataset,
        input.action === "start" ? "donald" : input.mode,
        undefined,
        input.packs,
        drawnByPack,
        options.rival,
        input.action === "start",
      );
      if (options.prepareRival) round.rivalGuestId = await options.prepareRival();
    } else if (input.action === "hand") {
      if (input.roundId !== active.round.roundId)
        throw new GameError("This round has changed. Refresh and try again.", 409, "conflict");
      round = dealPlayerHand(active.round, dataset, input.packs, drawnByPack);
    } else if (input.action === "play") {
      round = commit(active.round, input.card, input.category);
      if (active.round.stage === "dealt" && round !== active.round && active.round.rivalGuestId) {
        if (!options.authorizeRivalPlay) throw new GameError("Sign in again to play this matchup.", 403, "rival_identity");
        await options.authorizeRivalPlay(active.round.rivalGuestId, active.round.roundId);
      }
      if (input.showResult === true && round.stage === "committed")
        round = reveal(round);
    } else round = reveal(active.round);
    if (active && round === active.round) return view(round);
    // A new deal gets a fresh 24h window; play and reveal keep the round's original expiry.
    const next = {
      id,
      drawnByPack,
      version: (current?.version || 0) + 1,
      round,
      roundExpiresAt:
        newRound
          ? now + DAY
          : (active.roundExpiresAt ?? active.expiresAt),
      expiresAt: newRound ? now + DAY : active.expiresAt,
    };
    if (await store.compareAndSet(next, current?.version ?? null))
      return view(round);
  }
  throw new GameError(
    "The round changed in another request. Refresh and try again.",
    409,
  );
}
