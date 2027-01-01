"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Eye, RotateCcw, Maximize2 } from "lucide-react";
import { cardArtwork } from "../../lib/packs";
import type { CardData } from "./PlayingCard";
import { ReadingDialog } from "./CardHand";

type Props = {
  opponent: { card: CardData; name: string };
  cards: CardData[];
  categories: string[];
  busy: boolean;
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

function Quote({ card, showSpeaker = true, compactPreview = false }: { card: CardData; showSpeaker?: boolean; compactPreview?: boolean }) {
  const long = compactPreview && card.front.length > 115;
  const excerpt = long ? card.front.slice(0, 115).replace(/\s+\S*$/, "").trim() : card.front;
  return (
    <blockquote className={"guided-quote" + (compactPreview ? " guided-compact-quote" : "")}>
      <p className={long ? "guided-full-quote" : undefined}>“{card.front}”</p>
      {long && <p className="guided-quote-preview">“{excerpt}…”</p>}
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

export default function GuidedSoloHand({ opponent, cards, categories, busy, onPlay, children }: Props) {
  const [stage, setStage] = useState<"opponent" | "player">("opponent");
  const [showScores, setShowScores] = useState(false);
  const [readingCard, setReadingCard] = useState<CardData | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const changed = useRef(false);

  useEffect(() => {
    if (!changed.current) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [stage]);

  function nextStage(value: "opponent" | "player") {
    changed.current = true;
    setStage(value);
  }

  return (
    <section className="guided-hand" aria-label="Cards in play">
      {stage === "opponent" ? (
        <>
          <div className="guided-heading">
            <h1 ref={heading} tabIndex={-1}>Can you beat {opponent.name}?</h1>
            <p>Read your opponent’s quote. One secret sin decides the winner.</p>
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
                      <Quote card={card} showSpeaker={false} compactPreview />
                      {(card.front.length > 115 || card.context) && <button type="button" className="guided-read-quote" onClick={() => setReadingCard(card)} disabled={busy}><Maximize2 size={15} aria-hidden="true" />{card.front.length > 115 ? "Read full quote" : "Read context"}</button>}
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
      {readingCard && <ReadingDialog title={readingCard.speaker || "Donald Trump"} owner="you" onClose={() => setReadingCard(null)}>
        <div className="guided-quote-reader"><Quote card={readingCard} showSpeaker={false} /></div>
      </ReadingDialog>}
    </section>
  );
}
