import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import dataset from "../../../data/game.json";
import * as store from "../../../lib/store.mjs";
import { transact, hasActiveRound } from "../../../lib/service.mjs";
import { view, GameError, validatePacks } from "../../../lib/game.mjs";
import { challengeConfig } from "../../../lib/challenge-config.mjs";
import { challengesEnabled } from "../../../lib/challenge-flag";
import { ensureGuest } from "../../../lib/challenge-service.mjs";
import { guestCookie, readCredential } from "../../../lib/guest.mjs";
import { isPersonSlot, personSlot } from "../../../lib/people.mjs";
import { hasPersonSlot, recordFreeFeatureUse, requireFreeFeature } from "../../../lib/entitlements.mjs";
import { authenticatedGuest, challengeStore, guestHasPersonAccess } from "../../../lib/challenge-http";
import { requestAttribution } from "../../../lib/attribution.mjs";
import { playerAttribution, recordPlayers, statsOwner } from "../../../lib/player-stats.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store, private" };
function session(req: NextRequest) {
  const value = req.cookies.get("tt_session")?.value;
  return value && /^[a-f0-9]{64}$/.test(value)
    ? value
    : randomBytes(32).toString("hex");
}
function respond(req: NextRequest, id: string, value: unknown, status = 200) {
  const res = NextResponse.json(value, { status, headers });
  res.cookies.set("tt_session", id, {
    httpOnly: true,
    secure:
      req.nextUrl.protocol === "https:" ||
      req.headers.get("x-forwarded-proto") === "https",
    sameSite: "lax",
    path: "/",
    maxAge: 86400,
  });
  return res;
}
export async function GET(req: NextRequest) {
  const id = session(req);
  try {
    const record = await store.read(id);
    return respond(
      req,
      id,
      hasActiveRound(record, Math.floor(Date.now() / 1000))
        ? view(record.round)
        : null,
    );
  } catch (e) {
    console.error(
      "Round storage unavailable",
      e instanceof Error ? e.name : "error",
    );
    return respond(
      req,
      id,
      { error: "Game storage is not ready. Please try again shortly." },
      503,
    );
  }
}
export async function POST(req: NextRequest) {
  const id = session(req);
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      const host =
        req.headers.get("x-forwarded-host") || req.headers.get("host");
      if (new URL(origin).host !== host)
        return respond(req, id, { error: "Invalid request origin." }, 403);
    } catch {
      return respond(req, id, { error: "Invalid request origin." }, 403);
    }
  }
  try {
    if (Number(req.headers.get("content-length") || 0) > 4096)
      return respond(req, id, { error: "Request is too large." }, 413);
    const raw = await req.text();
    if (raw.length > 4096)
      return respond(req, id, { error: "Request is too large." }, 413);
    let input;
    try {
      input = JSON.parse(raw);
    } catch {
      return respond(req, id, { error: "Invalid request." }, 400);
    }
    const cookieHeader = req.headers.get("cookie");
    const now = Math.floor(Date.now() / 1000);
    const rival = input?.action === "deal" ? input.rival : undefined;
    const config = rival !== undefined ? challengeConfig() : null;
    let rivalSlot: string | undefined;
    let issuedCredential: string | undefined;
    let rivalGuestId: string | undefined;
    if (rival !== undefined) {
      if (!challengesEnabled()) throw new GameError("Pick Your Rival is unavailable.", 404);
      if (!isPersonSlot(input.rival) || input.rival === personSlot("Donald Trump")) {
        throw new GameError("Choose a rival to take on The Donald.");
      }
      validatePacks(["donald", input.rival], dataset);
      rivalSlot = input.rival;
      input = { action: "deal", mode: "donald", packs: ["donald", "donald"], replaceRoundId: input.replaceRoundId };
    } else if (hasPersonSlot(input?.packs) && !(await guestHasPersonAccess(req.headers.get("cookie"))))
      return respond(req, id, { error: "Unlock every character to choose by person.", code: "entitlement" }, 403);
    const value = await transact(store, dataset, id, input, now, {
      rival: rivalSlot,
      prepareRival: config ? async () => {
        if (rivalGuestId) return rivalGuestId;
        const state = challengeStore();
        const who = await ensureGuest({ store: state, now, config }, readCredential(cookieHeader));
        await requireFreeFeature(state, who.guestId, "rival");
        if (who.ops.length && !(await state.commit(who.ops))) {
          throw new GameError("Please try again.", 409, "conflict");
        }
        issuedCredential = who.issuedCredential;
        rivalGuestId = who.guestId;
        return who.guestId;
      } : undefined,
      authorizeRivalPlay: async (guestId, roundId) => {
        const guest = await authenticatedGuest(cookieHeader);
        if (guest?.guestId !== guestId) throw new GameError("Sign in again to play this matchup.", 403, "rival_identity");
        await recordFreeFeatureUse(challengeStore(), guestId, "rival", roundId);
      },
    });
    if (value?.committed && (input.action === "play" || input.action === "reveal") && statsOwner()) {
      try {
        const guest = await authenticatedGuest(req.headers.get("cookie"));
        await recordPlayers(challengeStore(), [guest ? `guest:${guest.guestId}` : `session:${id}`],
          playerAttribution(requestAttribution(req.headers), guest));
      } catch (error) {
        console.error("Unable to record player stats", error instanceof Error ? error.name : "error");
      }
    }
    const response = respond(req, id, value);
    if (issuedCredential && config) {
      response.headers.append("Set-Cookie", guestCookie(issuedCredential, {
        secure: req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https",
        maxAgeSeconds: config.guestInactivitySeconds,
      }));
    }
    return response;
  } catch (e) {
    if (e instanceof GameError)
      return respond(req, id, { error: e.message, code: e.code }, e.status);
    console.error("Game request failed", e instanceof Error ? e.name : "error");
    return respond(
      req,
      id,
      { error: "Unable to complete this action. Please try again." },
      503,
    );
  }
}
