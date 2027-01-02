"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { attributionHeaders } from "../lib/browser-attribution";
import { trackFunnel } from "../lib/funnel-events";
import { ArrowRight, Coffee, Crown, Gamepad2, Menu, RotateCcw, Send, Swords, Users, X } from "lucide-react";
import { emptyTally, parseTally, recordResult } from "../lib/tally.mjs";
import { chooseQuickDealPacks } from "../lib/packs";
import { donaldSinPortrait } from "../lib/donald-sin-portrait";
import { usePersonAccess } from "../lib/person-access";
import CardKey from "./components/CardKey";
import { sinLabel } from "./components/SinBadge";
import RoundResult from "./components/RoundResult";
import RoundCelebration from "./components/RoundCelebration";
import CardHand, { ReadingDialog } from "./components/CardHand";
import GuidedSoloHand from "./components/GuidedSoloHand";
import PackPicker, { RivalPicker } from "./components/PackPicker";
import AccountMenu from "./components/AccountMenu";
import FeedbackLink from "./components/FeedbackLink";
import CharityLink from "./components/CharityLink";
const HOME_SINS = ["Pride", "Lust", "Wrath", "Greed", "Envy", "Stupidity"];
const TALLY_KEY = "toptrumps-tally-v1";
// Only request purchase access when the reaction chooser is opened.
function SendSinUnlock() {
  const access = usePersonAccess();
  if (access.loading || access.person || !access.payments) return null;
  return <Link className="button-link home-sin-unlock" href="/packs#person-access">
    <Coffee size={19} aria-hidden="true" /> Unlock every character · £3.50
  </Link>;
}
export default function HomeGame({
  challenges = false,
  showHome = false,
  featured,
}: {
  challenges?: boolean;
  showHome?: boolean;
  featured: { slug: string; title: string; cover: string };
}) {
  const [game, setGame] = useState<any>(null),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [packs, setPacks] = useState<string[]>([]),
    [choosingPacks, setChoosingPacks] = useState(false),
    [choosingRival, setChoosingRival] = useState(false),
    [upgrade, setUpgrade] = useState(false),
    [selected, setSelected] = useState<any>(null),
    [picked, setPicked] = useState(""),
    [help, setHelp] = useState(false);
  const [celebration, setCelebration] = useState<"win" | "loss" | "draw" | null>(null);
  const [homePanel, setHomePanel] = useState<"menu" | "play" | "sin" | null>(null);
  const [animateDonaldDeal, setAnimateDonaldDeal] = useState(false);
  const pending = useRef(false);
  const parkedRound = useRef<string | null>(null);
  useEffect(() => {
    fetch("/api/game")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        if (showHome) {
          parkedRound.current = d?.roundId ?? null;
          return;
        }
        setGame(d);
        if (d) setHomePanel(null);
        setSelected(d?.cards?.[0] ?? null);
        if (d?.committed && !d.done) await act({ action: "reveal" });
      })
      .catch((e) => setError(e.message))
      .finally(() => setReady(true));
  }, [showHome]);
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
  function playNow() {
    if (pending.current || !ready) return;
    setHomePanel(null);
    trackFunnel("computerSelected");
    void act({ action: "start" });
  }
  function dealPlayerCards(choices: string[]) {
    if (!game?.awaitingHand) return;
    void act({ action: "hand", roundId: game.roundId, packs: choices });
  }
  function choosePacks() {
    setHomePanel(null);
    setError("");
    setPacks([]);
    setChoosingPacks(true);
  }
  function chooseRival() {
    setHomePanel(null);
    trackFunnel("rivalSelected");
    setError("");
    setUpgrade(false);
    setChoosingRival(true);
  }
  function closePackPicker() {
    if (pending.current) return;
    setChoosingPacks(false);
    setChoosingRival(false);
    setError("");
    setUpgrade(false);
  }
  async function act(input: any) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    const startingRound = input.action === "start" || input.action === "deal";
    setError("");
    setUpgrade(false);
    try {
      const r = await fetch("/api/game", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...attributionHeaders() },
        body: JSON.stringify(startingRound && parkedRound.current
          ? { ...input, replaceRoundId: parkedRound.current }
          : input),
      });
      const d = await r.json();
      if (!r.ok) {
        setUpgrade(d.code === "free_used");
        throw Error(d.error);
      }
      if (startingRound) setAnimateDonaldDeal(Boolean(d?.opponentFront && !d.rival));
      setGame(d);
      setSelected(d?.cards?.[0] ?? null);
      setPicked("");
      if (startingRound || input.action === "hand") {
        parkedRound.current = null;
        setChoosingPacks(false);
        setChoosingRival(false);
        if (showHome) window.history.replaceState(null, "", "/");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const current = selected || game?.cards?.[0];
  const opponentName = game?.rival ? (game.opponentFront?.speaker ?? "Your rival").replace(/^Attributed to /i, "") : "The Donald";
  const choosingResponse = Boolean(game?.opponentFront && !game.committed && !game.done);
  const cancelButton = (
    <button className="secondary compact-cancel" disabled={busy}
      onClick={() => act({ action: "cancel" })} aria-label="Return home">
      <X size={18} />
    </button>
  );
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
          ? `game-screen two-card-game donald-game ${game.done ? "round-result-mode" : ""} ${choosingResponse ? "guided-game" : ""}`
          : "home-screen new-home"
      }
    >
      <header>
        <a className="brand" href="/?home=1">
          <Crown />
          <span>TrumpThatQuote.com</span>
        </a>
        <div className="header-actions">
          <FeedbackLink />
          {game ? <AccountMenu /> : (
            <button type="button" className="home-menu-toggle secondary" onClick={() => setHomePanel("menu")} aria-label="Open menu" aria-haspopup="dialog">
              <Menu size={25} aria-hidden="true" />
            </button>
          )}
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
          <section className="donald-home-hero" aria-labelledby="donald-home-heading">
            <div className="donald-home-deck-stack" role="img" aria-label="A stacked pack of Donald Deck playing cards">
              <div className="donald-home-deck-fan" aria-hidden="true">
                {Array.from({length: 4}, (_, index) => <img key={index} className="donald-home-deck-layer" src="/packs/donald.webp" width={768} height={1152} alt="" draggable={false} />)}
                <img className="donald-home-deck" src="/packs/donald.webp" width={768} height={1152} alt="" fetchPriority="high" draggable={false} />
              </div>
            </div>
            <h1 id="donald-home-heading">Can you Trump the Trump?</h1>
            <p>Real politicians. Real quotes.</p>
            <button type="button" className="donald-home-play" disabled={busy || !ready} onClick={() => playNow()}>
              {busy ? "Dealing…" : "Play Now — Free"} <ArrowRight size={21} aria-hidden="true" />
            </button>
          </section>
          {challenges && <div className="home-mode-shortcuts" aria-label="More game modes">
            <button className="secondary home-mode-shortcut" type="button" disabled={busy || !ready} onClick={chooseRival}>
              <Swords size={23} aria-hidden="true" />
              <strong>Pick Your Rival</strong>
              <small>First game free</small>
            </button>
            <Link className="button-link secondary home-mode-shortcut" href="/challenges/new">
              <Users size={23} aria-hidden="true" />
              <strong>Challenge a Friend</strong>
              <small>First game free</small>
            </Link>
          </div>}
          <div className="home-quick-options">
            <Link href={`/play/${featured.slug}`} className="home-quick-link" aria-label={`Play this week’s mini-game: ${featured.title}`}>
              <Gamepad2 size={22} aria-hidden="true" /> <span>Weekly mini-game</span> <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <button type="button" className="home-quick-link" id="home-sin-heading" onClick={() => setHomePanel("sin")}>
              <Send size={20} aria-hidden="true" /> <span>Send your very own Sin</span> <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          {homePanel === "play" && (
            <ReadingDialog key="home-play" title="Choose how to play" onClose={() => setHomePanel(null)}>
              <div className="home-dialog-options">
                <button type="button" disabled={busy || !ready} onClick={playNow}>Play Now — Free <ArrowRight size={18} /></button>
                {challenges && <button type="button" className="secondary" disabled={busy || !ready} onClick={chooseRival}>Pick Your Rival <ArrowRight size={18} /></button>}
                {challenges && <Link className="button-link secondary" href="/challenges/new">Challenge a Friend <ArrowRight size={18} /></Link>}
              </div>
            </ReadingDialog>
          )}
          {homePanel === "menu" && (
            <ReadingDialog key="home-menu" title="Menu" onClose={() => setHomePanel(null)}>
              <nav className="home-dialog-options" aria-label="Site navigation">
                <button type="button" className="secondary" disabled={busy || !ready} onClick={() => setHomePanel("play")}>More ways to play</button>
                <Link href="/miniquiz">Mini Games</Link>
                <button type="button" className="secondary" onClick={() => setHomePanel("sin")}>Send your very own Sin</button>
                {challenges && <Link href="/challenges">My Challenges</Link>}
                <Link href="/packs#person-access">Meet the Team</Link>
                <Link href="/videos">Videos</Link>
                <Link href="/feedback">Share your quotes and feedback</Link>
                <button type="button" className="secondary" onClick={() => { setHomePanel(null); setHelp(true); }}>How to Play</button>
                <AccountMenu showPlayerStats />
              </nav>
              <section className="home-menu-sponsor" aria-label="Sponsoring"><p className="home-sponsor-label">Sponsoring</p><CharityLink /></section>
            </ReadingDialog>
          )}
          {homePanel === "sin" && (
            <ReadingDialog key="home-sin" title="Send your very own Sin" onClose={() => setHomePanel(null)}>
              <SendSinUnlock />
              <p className="home-sin-title">Choose your reaction</p>
              <ul className="home-sin-reactions">
                {HOME_SINS.map((name) => (
                  <li key={name}>
                    <Link href={`/send-a-sin?sin=${name.toLowerCase()}`}>
                      <img src={donaldSinPortrait(name === "Greed" ? "Losers" : name)} alt="" width={512} height={512} />
                      <span className="home-sin-button-label">{sinLabel(name)} <ArrowRight size={14} aria-hidden="true" /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </ReadingDialog>
          )}
        </>
      ) : (
        <>
          {!game.done && !game.committed && !choosingResponse && (
            <div className="turn-banner">
              {game.mode === "first" ? (
                <strong>Choose a card and a sin</strong>
              ) : (
                <h1>Choose your card to beat {opponentName}</h1>
              )}
              {game.mode !== "first" && <span>{opponentName}’s chosen sin decides the winner.</span>}
            </div>
          )}
          {game.done ? (
            <RoundResult
              yours={game.played}
              theirs={game.opponent}
              opponent={opponentName}
              categories={game.categories}
              opponentOwner="computer"
              result={result!}
            />
          ) : choosingResponse ? (
            <GuidedSoloHand
              key={game.roundId}
              cards={game.cards}
              categories={game.categories}
              opponent={{ card: game.opponentFront, name: opponentName }}
              animateDeal={animateDonaldDeal}
              busy={busy}
              awaitingHand={Boolean(game.awaitingHand)}
              onDealForMe={() => dealPlayerCards(chooseQuickDealPacks())}
              onChooseOwn={choosePacks}
              onPlay={(card) => act({ action: "play", card: card.id, showResult: true })}
            >
              {cancelButton}
            </GuidedSoloHand>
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
          {!choosingResponse && <div className="bottom-actions primary-actions">
            {game.done ? (
              <button onClick={game.rival ? chooseRival : () => playNow()} disabled={busy}>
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
                    ? `Play ${sinLabel(picked)} · ${current.scores[picked]}`
                    : "Flip a card and choose a sin"
                  : "Play this card"}
                <ArrowRight size={18} />
              </button>
            )}
            {game.done && challenges && <Link className="button-link secondary replay-friend" href="/challenges/new">Challenge a Friend</Link>}
            {cancelButton}
          </div>}
        </>
      )}
      {choosingRival && (
        <ReadingDialog title="Pick Your Rival" onClose={closePackPicker}>
          <RivalPicker onPick={(rival) => act({ action: "deal", rival })} disabled={busy} />
          {busy && <p role="status">Dealing…</p>}
          {error && <p role="alert">{error} {upgrade && <Link href="/packs#person-access">Unlock every character · £3.50</Link>}</p>}
        </ReadingDialog>
      )}
      {choosingPacks && (
        <ReadingDialog
          title="Choose"
          onClose={closePackPicker}
        >
          <PackPicker
            value={packs}
            onChange={setPacks}
            onDeal={dealPlayerCards}
            hideHeading
            disabled={busy}
            dealerAdvantage
          />
          {busy && <p className="home-deal" role="status">Dealing…</p>}
          {error && <div className="notice error" role="alert">{error}</div>}
        </ReadingDialog>
      )}
      {!choosingPacks && !choosingRival && (busy || error) && (
        <div
          className={"notice " + (error ? "error" : "")}
          role={error ? "alert" : "status"}
        >
          {error || "Loading…"}
          {error && upgrade && <p><Link href="/packs#person-access">Unlock every character · £3.50</Link></p>}
        </div>
      )}
      {celebration && <RoundCelebration outcome={celebration} />}
      {help && (
        <ReadingDialog title="How to play" onClose={() => setHelp(false)}>
          <p>
            Press Play Now to see The Donald’s card. Choose Deal for me for two random cards, or Choose my own to pick your decks or people.
          </p>
          <p>
            In a solo game, read your opponent’s quote first, then deal your two cards. Both quotes and their sin scores are shown before you choose which card to play. In friend games, use the card tabs to switch cards.
          </p>
          <p>
            The Donald plays one card and chooses a hidden sin. Read his quote
            and choose one of your two cards. The higher score on his chosen sin
            wins. Equal scores draw.
          </p>
          <p>
            In solo and friend games, the responding player loses 5 points on
            the chosen sin when they play a card from The Donald Deck. The
            dealer’s card keeps its full score.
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
