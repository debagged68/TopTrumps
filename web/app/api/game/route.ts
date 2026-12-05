import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import dataset from "../../../data/game.json";
import * as store from "../../../lib/store.mjs";
import { transact, hasActiveRound } from "../../../lib/service.mjs";
import { view, GameError } from "../../../lib/game.mjs";
import { hasPersonSlot } from "../../../lib/entitlements.mjs";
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
    // Choosing by person is a paid feature, tied to the browser's guest identity.
    if (hasPersonSlot(input?.packs) && !(await guestHasPersonAccess(req.headers.get("cookie"))))
      return respond(req, id, { error: "Choose by person needs Person access.", code: "entitlement" }, 403);
    const value = await transact(store, dataset, id, input);
    if (value?.committed && (input.action === "play" || input.action === "reveal") && statsOwner()) {
      try {
        const guest = await authenticatedGuest(req.headers.get("cookie"));
        await recordPlayers(challengeStore(), [guest ? `guest:${guest.guestId}` : `session:${id}`],
          playerAttribution(requestAttribution(req.headers), guest));
      } catch (error) {
        console.error("Unable to record player stats", error instanceof Error ? error.name : "error");
      }
    }
    return respond(req, id, value);
  } catch (e) {
    if (e instanceof GameError)
      return respond(req, id, { error: e.message }, e.status);
    console.error("Game request failed", e instanceof Error ? e.name : "error");
    return respond(
      req,
      id,
      { error: "Unable to complete this action. Please try again." },
      503,
    );
  }
}
