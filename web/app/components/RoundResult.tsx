"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import CoffeeAfterPlay from "./CoffeeAfterPlay";
import { cardArtwork } from "../../lib/packs";
import { SIN_REACTIONS } from "../../lib/sin-reactions";
import SinBadge, { SIN_IMAGES, sinLabel } from "./SinBadge";
import type { CardOwner } from "./CardKey";
import type { CardData } from "./PlayingCard";
import { ReadingDialog } from "./CardHand";
import IllustratedCardBody from "./IllustratedCardBody";

type Props = {
  yours: CardData;
  theirs: CardData;
  opponent: string;
  categories: string[];
  opponentOwner: Exclude<CardOwner, "you">;
  result: {
    category: string;
    outcome: "win" | "loss" | "draw";
    yours: number;
    theirs: number;
    rawYours?: number;
    rawTheirs?: number;
    penalty?: number;
  };
};

type ResultCard = {
  card: CardData;
  owner: CardOwner;
  name: string;
  winner: boolean;
  rawScore?: number;
  score: number;
};

function ResultCardContents({ entry, categories, result, full = false }: {
  entry: ResultCard;
  categories: string[];
  result: Props["result"];
  full?: boolean;
}) {
  const { card, name, rawScore, score } = entry;
  const art = cardArtwork(card.id, card.speaker);
  return <div className="result-complete-card">
    {full && <img className="result-card-portrait illustrated-card-portrait" src={art.src} alt={art.alt} />}
    <blockquote className="illustrated-speech-bubble" aria-label={`${name}: complete quote`}>“{card.front}”</blockquote>
    {full && card.context && <p className="result-card-context">{card.context}</p>}
    {full && card.sourceUrl && <a className="result-card-source" href={card.sourceUrl} target="_blank" rel="noreferrer">Quote source ↗</a>}
    <dl className="result-card-scores" aria-label={`${name} sin scores`}>
      {categories.map(sin => (
        <div key={sin} className={sin === result.category ? "deciding" : undefined}>
          <dt><SinBadge name={sin} />{sin === result.category && <span className="sr-only"> (deciding sin)</span>}</dt>
          <dd>{sin === result.category && rawScore !== undefined ? (
            <><s aria-label={`was ${rawScore}`}>{rawScore}</s>{" "}{score}</>
          ) : (card.scores?.[sin] ?? "—")}</dd>
        </div>
      ))}
    </dl>
    {rawScore !== undefined && result.penalty ? (
      <p className="result-penalty" role="note">Dealer advantage: −{result.penalty} on {sinLabel(result.category)} for a Donald Deck card</p>
    ) : null}
  </div>;
}

// Both play modes use this single, viewer-relative result. Never recalculate the winner here.
export default function RoundResult({ yours, theirs, opponent, opponentOwner, categories, result }: Props) {
  const [enlarged, setEnlarged] = useState<ResultCard | null>(null);
  const reaction = SIN_REACTIONS[result.category];
  const title = result.outcome === "win" ? "WIN" : result.outcome === "loss" ? "LOSE" : "DRAW";
  const entries: ResultCard[] = [
    { card: theirs, owner: opponentOwner, name: `${opponent}’s card`, winner: result.outcome === "loss", rawScore: result.rawTheirs, score: result.theirs },
    { card: yours, owner: "you", name: "Your card", winner: result.outcome === "win", rawScore: result.rawYours, score: result.yours },
  ];
  return (
    <section className={`round-result ${result.outcome}`} aria-label="Round result">
      <div className="result-summary">
        <div className="result-verdict" role="status">
          <h1>{title}</h1>
          <h2 className="result-sin">{sinLabel(result.category)}</h2>
        </div>
        {result.outcome !== "draw" && reaction && (
          <picture className="result-winning-gif" aria-hidden="true">
            <source media="(prefers-reduced-motion: no-preference)" srcSet={reaction.src} />
            <img src={SIN_IMAGES[result.category]} alt="" width={reaction.width} height={reaction.height} referrerPolicy="no-referrer" />
          </picture>
        )}
      </div>
      <div className="result-quotes">
        {entries.map(entry => (
          <article key={entry.owner} className={`result-quote ${entry.winner ? "winner" : ""}`} data-card-owner={entry.owner}
            aria-label={`${entry.name}${entry.winner ? ", winning card" : ""}`}>
            <div className="result-card-person">{entry.card.speaker || "Donald Trump"}</div>
            <button type="button" className="card-magnifier" onClick={() => setEnlarged(entry)} aria-label={`Enlarge ${entry.name}`} title="Enlarge card"><Search size={20} aria-hidden="true" /></button>
            <IllustratedCardBody card={entry.card}><ResultCardContents entry={entry} categories={categories} result={result} /></IllustratedCardBody>
          </article>
        ))}
      </div>
      <CoffeeAfterPlay />
      {enlarged && <ReadingDialog fitCard title={enlarged.card.speaker || "Donald Trump"} owner={enlarged.owner} onClose={() => setEnlarged(null)}>
        <ResultCardContents entry={enlarged} categories={categories} result={result} full />
      </ReadingDialog>}
    </section>
  );
}
