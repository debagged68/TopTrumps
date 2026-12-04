"use client";
import { Check, Crown, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import type { CardOwner } from "./CardKey";
import { cardArtwork } from "../../lib/packs";
import { SIN_IMAGES, sinLabel } from "./SinBadge";
import { SIN_REACTIONS } from "../../lib/sin-reactions";

export type CardData = {
  id: string;
  label: string;
  front: string;
  speaker?: string;
  packId?: string;
  context?: string;
  sourceUrl?: string;
  scores?: Record<string, number>;
  links?: string[][];
};

type Props = {
  card: CardData;
  portrait?: string;
  caption?: ReactNode;
  frontHeader?: ReactNode;
  showAttribution?: boolean;
  owner?: CardOwner;
  tag: string; // "YOUR CARD", "ANN'S CARD" …
  categories: string[];
  flipped: boolean;
  onFlip: () => void;
  heading?: string;
  hiddenScores?: boolean;
  subheading?: string;
  onPick?: (sin: string) => void; // makes rows buttons (sender choosing a sin)
  picked?: string; // sin selected by the sender
  deciding?: { sin: string; winner: boolean; draw: boolean };
  disabled?: boolean;
  revealLabel?: string; // quote-front-only card: tapping asks the server to reveal
  active?: boolean; // brought to the front of a stacked/spread pair
  onActivate?: () => void;
};

// The same markup and classes as the computer game's card, so the existing flip,
// fold-corner and sin-row styling applies unchanged.
export default function PlayingCard({
  card,
  portrait,
  caption,
  frontHeader,
  showAttribution = true,
  tag,
  categories,
  flipped,
  onFlip,
  heading,
  subheading,
  hiddenScores = false,
  onPick,
  picked,
  deciding,
  disabled,
  revealLabel,
  active = true,
  onActivate,
  owner = "you",
}: Props) {
  const artwork = portrait ? { src: portrait, alt: `Caricature of ${card.speaker}` } : cardArtwork(card.id, card.speaker);
  const hasScores = !!card.scores && !hiddenScores;
  const hasReverse = hasScores || hiddenScores;
  const tappable = hasReverse || !!revealLabel;
  const showBack = hasReverse && flipped;
  const corner = (isBack: boolean) =>
    hasReverse && (
      <button
        className="fold-corner"
        aria-label={isBack ? "Turn card to quote" : "Turn card to sins"}
        onClick={onFlip}
        disabled={disabled}
      >
        <RotateCcw size={15} />
      </button>
    );
  const scoreRows = (
    <div className="sin-rows">
      {categories.map((sin) => {
        const isDeciding = deciding?.sin === sin;
        const won = isDeciding && deciding!.winner;
        const reaction = SIN_REACTIONS[sin];
        const body = (
          <>
            {reaction && (
              <picture className="sin-score-art" aria-hidden="true">
                <source media="(prefers-reduced-motion: no-preference)" srcSet={reaction.src} />
                <img src={SIN_IMAGES[sin]} alt="" referrerPolicy="no-referrer" />
              </picture>
            )}
            <span className="sin-description">
              <span className="sin-score-label">{sinLabel(sin)}</span>
              {isDeciding && (
                <small>
                  {won && <Check size={12} />}
                  {won
                    ? "Winner"
                    : deciding!.draw
                      ? "Draw"
                      : "Played sin"}
                </small>
              )}
              {picked === sin && !isDeciding && (
                <small>
                  <Check size={12} />
                  Chosen
                </small>
              )}
            </span>
            <strong>{hiddenScores ? "?" : card.scores?.[sin] ?? "—"}</strong>
            {won && <Check size={18} />}
          </>
        );
        return onPick ? (
          <button
            className={
              "sin-score sin-score-reaction " +
              (picked === sin ? "deciding winning" : "")
            }
            key={sin}
            disabled={disabled}
            aria-pressed={picked === sin}
            onClick={() => onPick(sin)}
            aria-label={`Choose ${sinLabel(sin)}, score ${card.scores?.[sin]}`}
          >
            {body}
          </button>
        ) : (
          <div
            className={
              "sin-score sin-score-reaction " +
              (isDeciding ? "deciding " : "") +
              (won ? "winning" : "")
            }
            key={sin}
          >
            {body}
          </div>
        );
      })}
    </div>
  );
  return (
    <div
      data-card-owner={owner}
      className={"card-slot " + (active ? "is-active" : "")}
    >
      <div
        className="flip-shell"
        role="group"
        tabIndex={0}
        aria-label={
          revealLabel
            ? `${tag}. ${revealLabel}`
            : `${tag}. ${showBack ? "Scores" : "Quote"} side.${hasReverse ? " Press Enter or tap to turn over." : ""}`
        }
        aria-disabled={disabled || undefined}
        onFocus={onActivate}
        onClick={(event) => {
          onActivate?.();
          if (
            tappable &&
            !disabled &&
            !(event.target as HTMLElement).closest("button,a") &&
            !window.getSelection()?.toString()
          )
            onFlip();
        }}
        onKeyDown={(event) => {
          if (
            tappable &&
            !disabled &&
            event.target === event.currentTarget &&
            (event.key === "Enter" || event.key === " ")
          ) {
            event.preventDefault();
            onFlip();
          }
        }}
      >
        <div className={"flip-inner " + (showBack ? "is-flipped" : "")}>
          <article
            className="playing-card quote-front"
            aria-hidden={showBack}
            inert={showBack}
          >
            {frontHeader ?? <div className="card-top">
              <span>{tag}</span>
              <Crown size={17} />
              <span>{card.label.replace("Donald ", "")}</span>
            </div>}
            <div className="portrait">
              <img
                src={artwork.src}
                alt={artwork.alt}
                draggable={false}
              />
            </div>
            <div className="quote-bubble">
              <blockquote
                className="quote"
                tabIndex={showBack ? -1 : 0}
                aria-label="Complete quote"
              >
                {caption ?? <p>“{card.front}”</p>}
                {showAttribution && (
                  <cite>
                    {card.speaker || "Donald Trump"}
                    {card.sourceUrl && (
                      <>
                        {" · "}
                        <a
                          href={card.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Verified quote source (opens in a new tab)"
                          style={{ color: "inherit", whiteSpace: "nowrap" }}
                        >
                          Verified quote ↗
                        </a>
                      </>
                    )}
                  </cite>
                )}
                {card.context && <small>{card.context}</small>}
              </blockquote>
            </div>
            {hasScores && (
              <div className="quote-face-scores">
                <h2>{heading ?? "Sins & scores"}</h2>
                {scoreRows}
              </div>
            )}
            {corner(false)}
          </article>
          {hasReverse && (
            <article
              className="playing-card score-back"
              aria-hidden={!showBack}
              inert={!showBack}
            >
              <div className="card-top">
                <span>{tag}</span>
                <Crown size={17} />
                <span>{card.label.replace("Donald ", "")}</span>
              </div>
              <div className="back-heading">
                <h2>{heading ?? "Sins & scores"}</h2>
                {subheading && <p>{subheading}</p>}
              </div>
              {scoreRows}
              {card.links?.[0] && (
                <a
                  className="source-link"
                  href={card.links[0][1]}
                  target="_blank"
                  rel="noreferrer"
                >
                  Quote source ↗
                </a>
              )}
              {corner(true)}
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
