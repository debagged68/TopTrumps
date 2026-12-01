"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Crown, RotateCcw, Send, X } from "lucide-react";
import { emptyTally, parseTally, recordResult } from "../lib/tally.mjs";
import { SIN_REACTIONS } from "../lib/sin-reactions";
import CardKey from "./components/CardKey";
import { sinLabel, SIN_IMAGES } from "./components/SinBadge";
import RoundResult from "./components/RoundResult";
import RoundCelebration from "./components/RoundCelebration";
import CardHand, { ReadingDialog } from "./components/CardHand";
import PlayingCard from "./components/PlayingCard";
import PackPicker from "./components/PackPicker";
import AccountMenu from "./components/AccountMenu";
import CharityLink from "./components/CharityLink";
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
  const [packs, setPacks] = useState<string[]>([]),
    [choosingPacks, setChoosingPacks] = useState(false),
    [selected, setSelected] = useState<any>(null),
    [picked, setPicked] = useState(""),
    [help, setHelp] = useState(false);
  const [cardTab, setCardTab] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [celebration, setCelebration] = useState<"win" | "loss" | "draw" | null>(null);
  const pending = useRef(false);
  useEffect(() => {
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
    setPacks([]);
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
      setCardTab(0);
      setFlipped(false);
      if (input.action === "deal") setChoosingPacks(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const current = selected || game?.cards?.[0];
  const choosingResponse = Boolean(game?.opponentFront && !game.committed && !game.done);
  const showingOpponent = cardTab === 0;
  const tabLabels = ["The Donald", ...(game?.cards ?? []).map((_: unknown, index: number) => `Card ${index + 1}`)];
  const shownCard = showingOpponent ? game?.opponentFront : game?.cards[cardTab - 1];
  function showCard(tab: number) {
    if (tab === cardTab) return;
    setCardTab(tab);
    setFlipped(false);
  }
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
          ? `game-screen two-card-game donald-game ${game.done ? "round-result-mode" : ""} ${choosingResponse ? "response-game" : ""}`
          : "home-screen new-home"
      }
    >
      <header>
        <Link className="brand" href="/">
          <Crown />
          <span>Trump that Quote</span>
        </Link>
        <div className="header-actions">
          <AccountMenu />
          {game && (
            <button type="button" className="help-button" onClick={() => setHelp(true)} aria-label="How to play the game">
              ?
            </button>
          )}
        </div>
      </header>
      {game && !choosingResponse && <CardKey />}
      {!game ? (
        <>
          <div className="home-intro">
            <h1 className="sr-only">Trump that Quote</h1>
            <p>Draw 2 cards. Commit your worst sin to win.</p>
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
          <p className="home-sin-title" id="home-sin-title">
            Will your card win on an Oooh! Ewww! Aargh! Pfft! or Doh! ?
          </p>
          <ul className="home-sin-reactions" aria-labelledby="home-sin-title">
            {Object.entries(SIN_REACTIONS).map(([name, reaction]) => (
              <li key={name}>
                <picture>
                  <source media="(prefers-reduced-motion: no-preference)" srcSet={reaction.src} />
                  <img
                    src={SIN_IMAGES[name]}
                    alt=""
                    width={reaction.width}
                    height={reaction.height}
                    referrerPolicy="no-referrer"
                  />
                </picture>
                <span>{sinLabel(name)}</span>
              </li>
            ))}
          </ul>

          <section className="home-deal home-account-links">
            {challenges && (
              <Link className="text-link" href="/challenges">
                My challenges
              </Link>
            )}
            <button type="button" className="help-button" onClick={() => setHelp(true)}>
              How to play the game
            </button>
          </section>
          <section className="home-sponsor" aria-label="Sponsoring">
            <p className="home-sponsor-label">Sponsoring</p>
            <CharityLink />
          </section>
        </>
      ) : (
        <>
          {!game.done && !game.committed && (
            <div className="turn-banner">
              {game.mode === "first" ? (
                <strong>Choose a card and a sin</strong>
              ) : (
                <h1>Will your card Trump this Sin?</h1>
              )}
              {game.mode !== "first" && <span>The Donald’s chosen sin decides the winner.</span>}
            </div>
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
          ) : choosingResponse ? (
            <section className="response-hand" aria-label="Cards in play">
              <div
                className="response-tabs"
                role="group"
                aria-label="Switch cards"
                style={{ gridTemplateColumns: `repeat(${tabLabels.length}, minmax(0, 1fr))` }}
              >
                {tabLabels.map((label, tab) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={cardTab === tab}
                    disabled={busy}
                    onClick={() => showCard(tab)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="hand-page response-card">
                <PlayingCard
                  key={cardTab}
                  card={shownCard}
                  owner={showingOpponent ? "computer" : "you"}
                  tag={showingOpponent ? "The Donald’s card" : `Your card ${cardTab}`}
                  categories={game.categories}
                  flipped={flipped}
                  onFlip={() => setFlipped((face) => !face)}
                  hiddenScores={showingOpponent}
                  heading={showingOpponent ? "Sins" : "Sins & scores"}
                  subheading={showingOpponent ? "Scores revealed after you play" : undefined}
                  disabled={busy}
                />
              </div>
              <p className="response-flip-hint">{flipped ? "Tap card for quote" : "Tap card for sins"}</p>
            </section>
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
            ) : choosingResponse ? (
              <button
                disabled={busy}
                onClick={() =>
                  showingOpponent
                    ? showCard(1)
                    : act({ action: "play", card: shownCard.id, showResult: true })
                }
              >
                {showingOpponent ? "Choose my card" : `Play Card ${cardTab}`}
                <ArrowRight size={18} />
              </button>
            ) : (
              <button
                disabled={busy || (game.mode === "first" && !picked)}
                onClick={() =>
                  act({ action: "play", card: current.id, category: picked, showResult: true })
                }
              >
                {game.mode === "first"
                  ? picked
                    ? `Play ${sinLabel(picked)} · ${current.scores[picked]}`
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
          <p>Pick two decks to draw one card from each. The Winner is the one with the most Sinful Quote.</p>
          <PackPicker value={packs} onChange={setPacks} disabled={busy} dealerAdvantage />
          <div className="home-deal">
            <button
              className="deal-hand"
              disabled={busy || packs.length !== 2}
              onClick={() => act({ action: "deal", mode: "donald", packs })}
            >
              {busy ? "Dealing…" : "Deal my 2 Cards"}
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
            The Donald Deck is the strongest, so the dealer gets a 5 point
            advantage: a card from that deck loses 5 points on the sin it plays.
            President Trump and the other decks are not affected.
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
