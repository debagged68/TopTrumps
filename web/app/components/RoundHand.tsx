"use client";
import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import PlayingCard, { type CardData } from "./PlayingCard";
import { sinLabel } from "./SinBadge";

type Props = {
  cards: CardData[];
  categories: string[];
  opponent?: { card: CardData; name: string; owner: "friend" | "computer" };
  mode: "respond" | "deal" | "reveal";
  busy: boolean;
  startOnPlayer?: boolean;
  onPlay: (card: CardData, sin: string) => void;
  children?: ReactNode;
};

export default function RoundHand({ cards, categories, opponent, mode, busy, startOnPlayer = false, onPlay, children }: Props) {
  const [tab, setTab] = useState(startOnPlayer && opponent && cards.length ? 1 : 0);
  const [flipped, setFlipped] = useState(false);
  const [sin, setSin] = useState("");
  const options = [
    ...(opponent ? [{ ...opponent, tag: `${opponent.name}’s card` }] : []),
    ...cards.map((card, i) => ({
      card,
      name: mode === "reveal" ? "Your card" : `Card ${i + 1}`,
      owner: "you" as const,
      tag: mode === "reveal" ? "Your card" : `Your card ${i + 1}`,
    })),
  ];
  const active = options[tab];
  const hidden = active.owner !== "you";
  const dealing = mode === "deal";

  function showCard(next: number) {
    if (next === tab) return;
    setTab(next);
    setFlipped(false);
    setSin("");
  }

  const action = mode === "reveal" ? "Reveal the sin & result"
    : dealing ? sin ? `Challenge with ${sinLabel(sin)} · ${active.card.scores?.[sin]}` : "Flip a card and choose a sin"
    : hidden ? "Choose my card" : `Play ${active.name}`;

  return (
    <section className="response-hand" aria-label="Cards in play">
      <div className="response-tabs" role="group" aria-label="Switch cards"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map(({ card, name, owner }, index) => (
          <button key={card.id + index} type="button" data-card-owner={owner}
            aria-pressed={tab === index} disabled={busy} onClick={() => showCard(index)}>
            {owner === "computer" ? (
              <span className="opponent-tab-label">
                <span>{name}</span>
                <small>Your opponent</small>
              </span>
            ) : name}
          </button>
        ))}
      </div>
      <div className="hand-page response-card">
        <PlayingCard
          key={tab}
          card={active.card}
          owner={active.owner}
          tag={active.tag}
          categories={categories}
          flipped={flipped}
          onFlip={() => setFlipped((face) => !face)}
          hiddenScores={hidden}
          heading={hidden ? "Sins" : dealing ? "Choose your sin" : "Sins & scores"}
          subheading={hidden ? "Scores revealed with the result" : undefined}
          onPick={dealing ? setSin : undefined}
          picked={sin}
          disabled={busy}
        />
      </div>
      <p className="response-flip-hint">{flipped ? "Tap card for quote" : "Tap card for sins"}</p>
      <div className="bottom-actions primary-actions">
        <button type="button" disabled={busy || (dealing && !sin)}
          onClick={() => hidden && mode === "respond" ? showCard(1) : onPlay(active.card, sin)}>
          {action}
          <ArrowRight size={18} />
        </button>
        {children}
      </div>
    </section>
  );
}
