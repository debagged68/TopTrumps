"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, Eye, RotateCcw, Search } from "lucide-react";
import { cardArtwork, PACKS } from "../../lib/packs";
import type { CardData } from "./PlayingCard";
import { ReadingDialog } from "./CardHand";

type Props = {
  opponent: { card: CardData; name: string };
  cards: CardData[];
  categories: string[];
  busy: boolean;
  animateDeal?: boolean;
  onPlay: (card: CardData) => void;
  children?: ReactNode;
};

function ScoreList({ card, categories, hidden = false }: { card: CardData; categories: string[]; hidden?: boolean }) {
  return (
    <dl className={"guided-scores" + (hidden ? " guided-hidden-scores" : "")} aria-label={hidden ? "Hidden opponent sin scores" : "Sin scores"}>
      {categories.map(sin => (
        <div key={sin}>
          <dt>{sin}</dt>
          <dd>{hidden ? <span aria-label="Hidden">?</span> : card.scores?.[sin] ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function Quote({ card, showSpeaker = true }: { card: CardData; showSpeaker?: boolean }) {
  return (
    <blockquote className="guided-quote">
      <p>“{card.front}”</p>
      {(showSpeaker || card.sourceUrl) && <cite>{showSpeaker && (card.speaker || "Donald Trump")}{card.sourceUrl && <>{showSpeaker && " · "}<a href={card.sourceUrl} target="_blank" rel="noreferrer">Source</a></>}</cite>}
      {card.context && <small className="guided-quote-context">{card.context}</small>}
    </blockquote>
  );
}

function PlayerCardLabel({ card, index }: { card: CardData; index: number }) {
  return <div className="guided-card-label"><span>Your card {index + 1}</span><strong className="guided-card-speaker">{card.speaker || "Donald Trump"}</strong></div>;
}

function Portrait({ card }: { card: CardData }) {
  const art = cardArtwork(card.id, card.speaker);
  return <img className="guided-portrait" src={art.src} alt={art.alt} draggable={false} />;
}

const DONALD_DECK_ART = PACKS.find(pack => pack.id === "donald")!.art;

function DonaldDeal({ card, categories, drawing, onRevealed, onEnlarge }: {
  card: CardData; categories: string[]; drawing: boolean; onRevealed: () => void; onEnlarge: () => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const container = frame.current;
    const article = preview.current;
    if (!container || !article) return;
    const fit = () => {
      // Measure the unscaled height so the complete card always fits the
      // space left above the reveal button, even with long quotes.
      if (container.clientHeight > 0 && article.offsetHeight > 0) {
        setScale(Math.min(1, (container.clientHeight - 1) / article.offsetHeight));
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    observer.observe(article);
    return () => observer.disconnect();
  }, [card.id]);

  return (
      <div className={"donald-draw-scene" + (drawing ? " is-drawing" : "")}>
        <div className="donald-draw-deck">
          <div className="donald-draw-stack"><img src={DONALD_DECK_ART} alt="The Donald Deck" draggable={false} /></div>
          <div className="donald-draw-label">The Donald Deck</div>
          <button type="button" className="donald-enlarge" onClick={onEnlarge} disabled={drawing} aria-label="Enlarge opponent card" title="Enlarge card"><Search size={21} aria-hidden="true" /> <span>Enlarge card</span></button>
        </div>
        <div className="donald-dealt-frame" ref={frame}>
          <article ref={preview} className="guided-card donald-dealt-card" data-card-owner="computer" aria-hidden={drawing} inert={drawing} style={{transform: `scale(${scale})`}}>
            <div className="donald-dealt-heading">
              <div><span>Your opponent</span><strong>The Donald</strong></div>
            </div>
            <Portrait card={card} />
            <Quote card={card} showSpeaker={false} />
            <h2>Hidden sin scores</h2>
            <ScoreList card={card} categories={categories} hidden />
          </article>
        </div>
        {drawing && <div className="donald-draw-card" aria-hidden="true" onAnimationEnd={event => {
          if (event.target === event.currentTarget && event.animationName === "donald-card-draw") onRevealed();
        }}>
          <div className="donald-draw-face donald-draw-cover"><img src={DONALD_DECK_ART} alt="" draggable={false} /></div>
          <div className="donald-draw-face donald-draw-revealed" data-card-owner="computer">
            <span>Your opponent</span>
            <Portrait card={card} />
            <strong>The Donald</strong>
          </div>
        </div>}
      </div>
  );
}

const PLAYABLE_PACKS = PACKS.filter(pack => pack.available && pack.owned);
function sourcePack(card: CardData) {
  return PLAYABLE_PACKS.find(pack => card.packId === pack.id || card.id.startsWith(pack.id + "-"));
}

type DrawGeometry = { left: number; top: number; width: number; height: number; dx: number; dy: number; scale: number };

function PlayerDealAnimation({ cards, onFinished }: { cards: CardData[]; onFinished: () => void }) {
  const scene = useRef<HTMLDivElement>(null);
  const packNodes = useRef<Record<string, HTMLDivElement | null>>({});
  const slotNodes = useRef<(HTMLDivElement | null)[]>([]);
  const [geometry, setGeometry] = useState<(DrawGeometry | null)[]>([]);

  useLayoutEffect(() => {
    const measure = () => {
      const root = scene.current?.getBoundingClientRect();
      if (!root) return;
      setGeometry(cards.map((card, index) => {
        const pack = sourcePack(card);
        const source = pack && packNodes.current[pack.id]?.getBoundingClientRect();
        const target = slotNodes.current[index]?.getBoundingClientRect();
        if (!source || !target || !source.width) return null;
        return {
          left: source.left - root.left, top: source.top - root.top,
          width: source.width, height: source.height,
          dx: target.left + target.width / 2 - source.left - source.width / 2,
          dy: target.top + target.height / 2 - source.top - source.height / 2,
          scale: target.width / source.width,
        };
      }));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [cards]);

  return (
    <div className="player-deal-scene" ref={scene}>
      <div className="player-deal-packs" aria-label="All available decks">
        {PLAYABLE_PACKS.map(pack => {
          const selected = cards.some(card => sourcePack(card)?.id === pack.id);
          return <div key={pack.id} className={"player-deal-pack" + (selected ? " is-source" : "")}>
            <div className="player-deal-cover" ref={node => { packNodes.current[pack.id] = node; }}><img src={pack.art} alt="" /></div>
            <span>{pack.short}</span>
          </div>;
        })}
      </div>
      <div className="player-deal-slots" aria-label="Your two dealt cards">
        {cards.map((card, index) => <div className="player-deal-slot" key={card.id}>
          <div className="player-deal-destination" ref={node => { slotNodes.current[index] = node; }}><span>?</span></div>
          <strong>Card {index + 1}</strong>
          <small>{sourcePack(card)?.name || "Your deck"}</small>
        </div>)}
      </div>
      {cards.map((card, index) => {
        const pack = sourcePack(card);
        const draw = geometry[index];
        if (!pack || !draw) return null;
        return <div key={card.id} className="player-deal-flying" aria-hidden="true"
          style={{left: draw.left, top: draw.top, width: draw.width, height: draw.height,
            "--fly-x": `${draw.dx}px`, "--fly-y": `${draw.dy}px`, "--fly-scale": draw.scale,
            animationDelay: `${index * 0.8}s`, zIndex: 2 + index} as CSSProperties}
          onAnimationEnd={event => {
            if (index === cards.length - 1 && event.target === event.currentTarget && event.animationName === "player-card-fly") onFinished();
          }}>
          <div className="player-deal-flying-face player-deal-flying-cover"><img src={pack.art} alt="" /></div>
          <div className="player-deal-flying-face player-deal-flying-reveal" data-card-owner="you">
            <span>Your card {index + 1}</span><Portrait card={card} /><strong>{card.speaker || "Donald Trump"}</strong>
          </div>
        </div>;
      })}
    </div>
  );
}

function FittedPlayerCard({ card, index, categories, showScores, busy, onPlay, onEnlarge }: {
  card: CardData; index: number; categories: string[]; showScores: boolean; busy: boolean; onPlay: () => void; onEnlarge: () => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const container = frame.current, inner = content.current;
    if (!container || !inner) return;
    const fit = () => {
      if (container.clientHeight > 1 && inner.offsetHeight > 0) {
        setScale(Math.min(1, (container.clientHeight - 1) / inner.offsetHeight));
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(container); observer.observe(inner);
    return () => observer.disconnect();
  }, [card.id]);
  return (
    <article className="guided-player" data-card-owner="you" aria-label={`Your card ${index + 1}`}>
      <div className="guided-flip-shell guided-player-frame" ref={frame}>
        <div className="guided-player-fit" ref={content} style={{transform: `scale(${scale})`}}>
          <div className={"guided-flip-inner" + (showScores ? " is-flipped" : "")}>
            <div className="guided-card guided-face guided-front" aria-hidden={showScores} inert={showScores}>
              <PlayerCardLabel card={card} index={index} />
              <Portrait card={card} />
              <Quote card={card} showSpeaker={false} />
            </div>
            <div className="guided-card guided-face guided-back" aria-hidden={!showScores} inert={!showScores}>
              <PlayerCardLabel card={card} index={index} />
              <h2>Sin scores</h2>
              <ScoreList card={card} categories={categories} />
            </div>
          </div>
        </div>
      </div>
      <div className="guided-player-actions">
        <button type="button" className="guided-play-card" disabled={busy} onClick={onPlay}>{busy ? "Playing…" : `Play card ${index + 1}`}</button>
        <button type="button" className="guided-player-enlarge secondary" disabled={busy} onClick={onEnlarge} aria-label={`Enlarge card ${index + 1}`} title="Enlarge card"><Search size={20} aria-hidden="true" /></button>
      </div>
    </article>
  );
}

type Stage = "dealing" | "opponent" | "player-dealing" | "player";

export default function GuidedSoloHand({ opponent, cards, categories, busy, animateDeal = false, onPlay, children }: Props) {
  const isDonald = opponent.name === "The Donald";
  const [stage, setStage] = useState<Stage>(animateDeal && isDonald ? "dealing" : "opponent");
  const [showScores, setShowScores] = useState(false);
  const [opponentEnlarged, setOpponentEnlarged] = useState(false);
  const [playerDealt, setPlayerDealt] = useState(false);
  const [enlargedPlayer, setEnlargedPlayer] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const changed = useRef(false);

  useEffect(() => {
    if (!changed.current) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [stage]);

  useEffect(() => {
    if (stage !== "dealing") return;
    window.scrollTo({ top: 0, behavior: "instant" });
    // Animation end normally reveals the card. The timeout also covers a
    // background tab or browsers which suppress animation events.
    const finish = () => {
      changed.current = true;
      setStage(current => current === "dealing" ? "opponent" : current);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    const fallback = window.setTimeout(finish, 3200);
    return () => window.clearTimeout(fallback);
  }, [stage]);

  useEffect(() => {
    if (stage !== "player-dealing") return;
    const finish = () => {
      changed.current = true;
      setPlayerDealt(true);
      setStage(current => current === "player-dealing" ? "player" : current);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish(); return;
    }
    const fallback = window.setTimeout(finish, 3700);
    return () => window.clearTimeout(fallback);
  }, [stage]);

  function nextStage(value: "opponent" | "player-dealing" | "player") {
    changed.current = true;
    setStage(value);
  }

  function revealPlayerCards() {
    nextStage(playerDealt ? "player" : "player-dealing");
  }

  function finishPlayerDeal() {
    setPlayerDealt(true);
    nextStage("player");
  }

  const playerStage = stage === "player" || stage === "player-dealing";
  return (
    <section className={"guided-hand" + (playerStage ? " fitted-player-hand" : isDonald ? " donald-deal-hand" : "")} aria-label="Cards in play">
      {!playerStage ? (
        <>
          <div className="guided-heading">
            <h1 ref={heading} tabIndex={-1}>{stage === "dealing" ? "The Donald draws his card" : `Can you beat ${opponent.name}?`}</h1>
            <p>{stage === "dealing" ? "He takes one card from his own deck. This is the card you have to beat." : isDonald ? "The Donald drew this card from his own deck. Beat it on his secret sin." : "Read your opponent’s quote. One secret sin decides the winner."}</p>
          </div>
          {isDonald ? <DonaldDeal card={opponent.card} categories={categories} drawing={stage === "dealing"}
            onRevealed={() => nextStage("opponent")} onEnlarge={() => setOpponentEnlarged(true)} /> :
          <article className="guided-card guided-opponent" data-card-owner="computer">
            <div className="guided-card-label">Your opponent · {opponent.name}</div>
            <div className="guided-opponent-quote">
              <Portrait card={opponent.card} />
              <Quote card={opponent.card} />
            </div>
            <h2>Hidden sin scores</h2>
            <ScoreList card={opponent.card} categories={categories} hidden />
            <p className="guided-hidden-note">Scores and the chosen sin are revealed after you play.</p>
          </article>}
          <div className="bottom-actions primary-actions guided-actions">
            <button type="button" onClick={revealPlayerCards} disabled={busy || stage === "dealing"}>
              Reveal my two cards <ArrowRight size={18} aria-hidden="true" />
            </button>
            {children}
          </div>
        </>
      ) : stage === "player-dealing" ? (
        <>
          <div className="guided-heading"><h1 ref={heading} tabIndex={-1}>Dealing your two cards</h1></div>
          <PlayerDealAnimation cards={cards} onFinished={finishPlayerDeal} />
        </>
      ) : (
        <>
          <div className="guided-heading"><h1 ref={heading} tabIndex={-1}>Which is the more sinful?</h1></div>
          <div className="guided-tools">
            <button type="button" className="secondary guided-review" onClick={() => nextStage("opponent")} disabled={busy}>
              <ArrowLeft size={16} aria-hidden="true" /> Review opponent
            </button>
            <button type="button" className="secondary guided-score-toggle" aria-controls="guided-player-cards"
              onClick={() => setShowScores(value => !value)} disabled={busy}>
              {showScores ? <RotateCcw size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              {showScores ? "Show quote" : "Show sin scores"}
            </button>
            {children}
          </div>
          <div className="guided-player-grid" id="guided-player-cards">
            {cards.map((card, index) => <FittedPlayerCard key={card.id} card={card} index={index}
              categories={categories} showScores={showScores} busy={busy} onPlay={() => onPlay(card)} onEnlarge={() => setEnlargedPlayer(index)} />)}
          </div>
        </>
      )}
      {enlargedPlayer !== null && cards[enlargedPlayer] && <ReadingDialog title={cards[enlargedPlayer].speaker || "Donald Trump"} owner="you" onClose={() => setEnlargedPlayer(null)}>
        <div className="donald-full-card player-full-card">
          <Portrait card={cards[enlargedPlayer]} />
          <Quote card={cards[enlargedPlayer]} showSpeaker={false} />
          <h3>Sin scores</h3><ScoreList card={cards[enlargedPlayer]} categories={categories} />
          <button type="button" disabled={busy} onClick={() => { const card = cards[enlargedPlayer]; setEnlargedPlayer(null); onPlay(card); }}>Play card {enlargedPlayer + 1} <ArrowRight size={18} aria-hidden="true" /></button>
        </div>
      </ReadingDialog>}
      {opponentEnlarged && <ReadingDialog title="The Donald — your opponent" owner="computer" onClose={() => setOpponentEnlarged(false)}>
        <div className="donald-full-card">
          <Portrait card={opponent.card} />
          <Quote card={opponent.card} showSpeaker={false} />
          <h3>Hidden sin scores</h3>
          <ScoreList card={opponent.card} categories={categories} hidden />
          <p className="guided-hidden-note">Scores and the chosen sin are revealed after you play.</p>
          <button type="button" disabled={busy} onClick={() => { setOpponentEnlarged(false); revealPlayerCards(); }}>Reveal my two cards <ArrowRight size={18} aria-hidden="true" /></button>
        </div>
      </ReadingDialog>}
    </section>
  );
}
