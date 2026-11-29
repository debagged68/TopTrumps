"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Crown, RotateCcw, Send, X } from "lucide-react";
import { emptyTally, parseTally, recordResult } from "../lib/tally.mjs";
import CardKey from "./components/CardKey";
import RoundResult from "./components/RoundResult";
import RoundCelebration from "./components/RoundCelebration";
import CardHand, { OpponentCard, ReadingDialog } from "./components/CardHand";
import SinBadge from "./components/SinBadge";
import PackPicker from "./components/PackPicker";
const TALLY_KEY = "toptrumps-tally-v1";
export default function HomeGame({
  challenges = false,
}: {
  challenges?: boolean;
}) {
  const [game, setGame] = useState<any>(null),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [packs, setPacks] = useState(["", ""]),
    [choosingPacks, setChoosingPacks] = useState(false),
    [selected, setSelected] = useState<any>(null),
    [picked, setPicked] = useState(""),
    [help, setHelp] = useState(false);
  const [tally, setTally] = useState(emptyTally),
    [celebration, setCelebration] = useState<"win" | "loss" | "draw" | null>(
      null,
    );
  const pending = useRef(false);
  useEffect(() => {
    try {
      setTally(parseTally(localStorage.getItem(TALLY_KEY)));
    } catch {}
    fetch("/api/game")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        setGame(d);
        setSelected(d?.cards?.[0] ?? null);
        if (d?.committed && !d.done) await act({ action: "reveal" });
      })
      .catch((e) => setError(e.message))
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (!celebration) return;
    const timer = setTimeout(() => setCelebration(null), 2200);
    return () => clearTimeout(timer);
  }, [celebration]);
  useEffect(() => {
    if (!game?.done) return;
    let before = emptyTally();
    try {
      before = parseTally(localStorage.getItem(TALLY_KEY));
    } catch {}
    const next = recordResult(before, game.roundId, game.result.outcome);
    setTally(next);
    try {
      localStorage.setItem(TALLY_KEY, JSON.stringify(next));
    } catch {}
    if (next !== before)
      setCelebration(
        game.result.outcome === "You win"
          ? "win"
          : game.result.outcome === "Draw"
            ? "draw"
            : "loss",
      );
  }, [game?.done, game?.roundId]);
  function choosePacks() {
    setError("");
    setPacks(["", ""]);
    setChoosingPacks(true);
  }
  function closePackPicker() {
    if (pending.current) return;
    setChoosingPacks(false);
    setError("");
  }
  async function act(input: any) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/game", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setGame(d);
      setSelected(d?.cards?.[0] ?? null);
      setPicked("");
      if (input.action === "deal") setChoosingPacks(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const current = selected || game?.cards?.[0];
  const result = game?.done
    ? {
        ...game.result,
        outcome:
          game.result.outcome === "You win"
            ? "win"
            : game.result.outcome === "Draw"
              ? "draw"
              : "loss",
      }
    : undefined;
  return (
    <main
      className={
        game
          ? `game-screen two-card-game donald-game ${game.done ? "round-result-mode" : ""}`
          : "home-screen new-home"
      }
    >
      <header>
        <div className="brand-group">
          <Link className="brand" href="/">
            <Crown />
            <span>TOP TRUMPS</span>
          </Link>
          <div className="tally" aria-label="Computer game tally">
            <span>
              <strong>{tally.wins}</strong>
              <small>You</small>
            </span>
            <span>
              <strong>{tally.losses}</strong>
              <small>The Donald</small>
            </span>
            <span>
              <strong>{tally.draws}</strong>
              <small>Draws</small>
            </span>
          </div>
        </div>
        <button
          className="help-button"
          onClick={() => setHelp(true)}
          aria-label="How to play"
        >
          ?
        </button>
      </header>
      {game && <CardKey />}
      {!game ? (
        <>
          <div className="home-intro">
            <p className="eyebrow">TWO CARDS. SIX SINS. YOUR MOVE.</p>
            <h1 className="sr-only">Top Trumps</h1>
            <p>Draw two cards. Choose your strongest challenge.</p>
          </div>
          <div className="opponent-options" aria-label="Choose opponent">
            <button type="button" disabled={busy || !ready} onClick={choosePacks}>
              Challenge The Donald
            </button>
            {challenges && (
              <Link className="button-link secondary" href="/challenges/new">
                <Send size={18} />
                Challenge a friend
              </Link>
            )}
          </div>
          <section className="home-deal">
            {challenges && (
              <Link className="text-link" href="/challenges">
                My challenges
              </Link>
            )}
          </section>
        </>
      ) : (
        <>
          {!game.done && !game.committed && (
            <>
              {game.opponentFront && (
                <>
                  <OpponentCard
                    card={game.opponentFront}
                    name="The Donald"
                    owner="computer"
                  />
                  <ul className="hidden-sins" aria-label="The Donald’s hidden sin scores">
                    {game.categories.map((sin: string) => (
                      <li key={sin}><SinBadge name={sin} hiddenScore /></li>
                    ))}
                  </ul>
                </>
              )}
              <div className="turn-banner">
                <strong>{game.mode === "first" ? "Choose a card and a sin" : "Choose your card"}</strong>
                {game.mode !== "first" && <span>The Donald’s chosen sin decides the winner.</span>}
              </div>
            </>
          )}
          {game.done ? (
            <RoundResult
              yours={game.played}
              theirs={game.opponent}
              opponent="The Donald"
              categories={game.categories}
              opponentOwner="computer"
              result={result!}
            />
          ) : !game.committed && (
            <CardHand
              key={game.roundId}
              cards={game.cards}
              categories={game.categories}
              disabled={busy}
              onActive={(card) => {
                setSelected(card);
                setPicked("");
              }}
              onPick={game.mode === "first" ? setPicked : undefined}
              picked={picked}
              heading={game.mode === "first" ? "Choose your sin" : "Sins & scores"}
            />
          )}
          <div className="bottom-actions primary-actions">
            {game.done ? (
              <button onClick={choosePacks} disabled={busy}>
                <RotateCcw size={18} />
                Play again
              </button>
            ) : game.committed ? (
              error && (
                <button onClick={() => act({ action: "reveal" })} disabled={busy}>
                  Retry loading result
                </button>
              )
            ) : (
              <button
                disabled={busy || (game.mode === "first" && !picked)}
                onClick={() =>
                  act({ action: "play", card: current.id, category: picked, showResult: true })
                }
              >
                {game.mode === "first"
                  ? picked
                    ? `Play ${picked} · ${current.scores[picked]}`
                    : "Flip a card and choose a sin"
                  : "Play this card"}
                <ArrowRight size={18} />
              </button>
            )}
            <button
              className="secondary compact-cancel"
              disabled={busy}
              onClick={() => act({ action: "cancel" })}
              aria-label="Return home"
            >
              <X size={18} />
            </button>
          </div>
        </>
      )}
      {choosingPacks && (
        <ReadingDialog
          title="Can you beat the Donald?"
          onClose={closePackPicker}
        >
          <p>Pick 2 cards from any 2 packs - play Donald against Donald or bring in help from other great quotes</p>
          <PackPicker value={packs} onChange={setPacks} disabled={busy} />
          <div className="home-deal">
            <button
              className="deal-hand"
              disabled={busy || !packs.every(Boolean)}
              onClick={() => act({ action: "deal", mode: "donald", packs })}
            >
              {busy ? "Dealing…" : "Deal my two cards"}
              <ArrowRight size={18} />
            </button>
            {error && <div className="notice error" role="alert">{error}</div>}
          </div>
        </ReadingDialog>
      )}
      {!choosingPacks && (busy || error) && (
        <div
          className={"notice " + (error ? "error" : "")}
          role={error ? "alert" : "status"}
        >
          {error || "Loading…" }
        </div>
      )}
      {celebration && <RoundCelebration outcome={celebration} />}
      {help && (
        <ReadingDialog title="How to play" onClose={() => setHelp(false)}>
          <p>
            Choose two pack slots. Each gives you a random card; the same pack
            can fill both slots.
          </p>
          <p>
            Swipe between cards, tap to flip and inspect the six sins. Enlarge
            for reading or Compare to see scores together.
          </p>
          <p>
            The Donald plays one card and chooses a hidden sin. Read his quote
            and choose one of your two cards. The higher score on his chosen sin
            wins. Equal scores draw.
          </p>
          <p>
            Against friends, the first player to take the next deal chooses the
            next sin. You can respond later.
          </p>
        </ReadingDialog>
      )}
    </main>
  );
}
