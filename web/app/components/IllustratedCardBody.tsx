"use client";

import type { ReactNode } from "react";
import { cardArtwork } from "../../lib/packs";
import type { CardData } from "./PlayingCard";
import FittedContents from "./FittedContents";

/** Keep the illustration full-width while fitting the complete quote/scores
 * into the space beneath it. Neither the portrait nor the play controls
 * shrink just because a different card contains a longer quote. */
export default function IllustratedCardBody({ card, children }: { card: CardData; children: ReactNode }) {
  const art = cardArtwork(card.id, card.speaker);
  return <div className="illustrated-card-body">
    <img className="illustrated-card-portrait" src={art.src} alt={art.alt} draggable={false} />
    <FittedContents className="illustrated-card-copy">{children}</FittedContents>
  </div>;
}
