"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Eye, RotateCcw } from "lucide-react";
import { cardArtwork, PACKS } from "../../lib/packs";
import type { CardData } from "./PlayingCard";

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

function DonaldDeal({ card, onRevealed }: { card: CardData; onRevealed: () => void }) {
  return (
    <div className="donald-draw-scene" aria-hidden="true">
      <div className="donald-draw-stack"><img src={DONALD_DECK_ART} alt="" draggable={false} /></div>
      <div className="donald-draw-card" onAnimationEnd={event => {
        if (event.target === event.currentTarget && event.animationName === "donald-card-draw") onRevealed();
      }}>
        <div className="donald-draw-face donald-draw-cover"><img src={DONALD_DECK_ART} alt="" draggable={false} /></div>
        <div className="donald-draw-face donald-draw-revealed" data-card-owner="computer">
          <span>Your opponent</span>
          <Portrait card={card} />
          <strong>The Donald</strong>
        </div>
      </div>
      <div className="donald-draw-label">The Donald Deck</div>
    </div>
  );
}

type Stage = "dealing" | "opponent" | "player";

export default function GuidedSoloHand({ opponent, cards, categories, busy, animateDeal = false, onPlay, children }: Props) {
  const isDonald = opponent.name === "The Donald";
  const [stage, setStage] = useState<Stage>(animateDeal && isDonald ? "dealing" : "opponent");
  const [showScores, setShowScores] = useState(false);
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
    const fallback = window.setTimeout(finish, 1900);
    return () => window.clearTimeout(fallback);
  }, [stage]);

  function nextStage(value: "opponent" | "player") {
    changed.current = true;
    setStage(value);
  }

  return (
    <section className="guided-hand" aria-label="Cards in play">
      {stage === "dealing" ? (
        <>
          <div className="guided-heading">
            <h1 ref={heading} tabIndex={-1}>The Donald draws his card</h1>
            <p role="status">He takes one card from his own deck. This is the card you have to beat.</p>
          </div>
          <DonaldDeal card={opponent.card} onRevealed={() => nextStage("opponent")} />
        </>
      ) : stage === "opponent" ? (
        <>
          <div className="guided-heading">
            <h1 ref={heading} tabIndex={-1}>Can you beat {opponent.name}?</h1>
            <p>{isDonald ? "The Donald drew this card from his own deck. Beat it on his secret sin." : "Read your opponent’s quote. One secret sin decides the winner."}</p>
          </div>
          <article className="guided-card guided-opponent" data-card-owner="computer">
            <div className="guided-card-label">Your opponent · {opponent.name}</div>
            <div className="guided-opponent-quote">
              <Portrait card={opponent.card} />
              <Quote card={opponent.card} />
            </div>
            <h2>Hidden sin scores</h2>
            <ScoreList card={opponent.card} categories={categories} hidden />
            <p className="guided-hidden-note">Scores and the chosen sin are revealed after you play.</p>
          </article>
          <div className="bottom-actions primary-actions guided-actions">
            <button type="button" onClick={() => nextStage("player")} disabled={busy}>
              Reveal my two cards <ArrowRight size={18} aria-hidden="true" />
            </button>
            {children}
          </div>
        </>
      ) : (
        <>
          <div className="guided-heading">
            <h1 ref={heading} tabIndex={-1}>Which is the more sinful quote?</h1>
            <p>Choose one of your cards to beat {opponent.name}.</p>
          </div>
          <div className="guided-tools">
            <button type="button" className="secondary guided-review" onClick={() => nextStage("opponent")} disabled={busy}>
              <ArrowLeft size={16} aria-hidden="true" /> Review opponent
            </button>
            <button type="button" className="secondary guided-score-toggle" aria-controls="guided-player-cards"
              onClick={() => setShowScores(value => !value)} disabled={busy}>
              {showScores ? <RotateCcw size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              {showScores ? "Show quote" : "Show sin scores"}
            </button>
          </div>
          <div className="guided-player-grid" id="guided-player-cards">
            {cards.map((card, index) => (
              <article key={card.id} className="guided-player" data-card-owner="you" aria-label={`Your card ${index + 1}`}>
                <div className="guided-flip-shell">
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
                <button type="button" className="guided-play-card" disabled={busy} onClick={() => onPlay(card)}>
                  {busy ? "Playing…" : `Play card ${index + 1}`}
                </button>
              </article>
            ))}
          </div>
          <p className="guided-result-note">The higher score on the secret sin wins.</p>
          <div className="bottom-actions primary-actions guided-exit">{children}</div>
        </>
      )}
    </section>
  );
}
