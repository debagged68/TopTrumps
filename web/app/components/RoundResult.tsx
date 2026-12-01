import { Crown, ShieldX, Equal } from "lucide-react";
import { cardArtwork } from "../../lib/packs";
import { SIN_REACTIONS } from "../../lib/sin-reactions";
import SinBadge, { SIN_IMAGES, sinLabel } from "./SinBadge";
import type { CardOwner } from "./CardKey";
import type { CardData } from "./PlayingCard";

type Props = {
  yours: CardData;
  theirs: CardData;
  opponent: string;
  categories: string[];
  opponentOwner: Exclude<CardOwner, "you">;
  result: {
    category: string;
    outcome: "win" | "loss" | "draw";
    /** Score before the Donald Deck handicap, when one applied to your card. */
    rawYours?: number;
    penalty?: number;
  };
};

// Both play modes use this single, viewer-relative result. Never recalculate the winner here.
export default function RoundResult({
  yours,
  theirs,
  opponent,
  opponentOwner,
  categories,
  result,
}: Props) {
  const reaction = SIN_REACTIONS[result.category];
  const Icon =
    result.outcome === "win"
      ? Crown
      : result.outcome === "loss"
        ? ShieldX
        : Equal;
  const title =
    result.outcome === "win"
      ? "WIN"
      : result.outcome === "loss"
        ? "LOSE"
        : "DRAW";
  return (
    <section
      className={`round-result ${result.outcome}`}
      aria-label="Round result"
    >
      <div className="result-verdict" role="status">
        <Icon aria-hidden="true" />
        <h1>{title}</h1>
        <p>
          {result.outcome === "win"
            ? "You take this round."
            : result.outcome === "loss"
              ? `${opponent} takes this round.`
              : "Equal scores. Honours even."}
        </p>
      </div>
      <h2 className="result-sin">{sinLabel(result.category)}</h2>
      <div className="result-quotes">
        {[
          {
            card: theirs,
            owner: opponentOwner,
            name: `${opponent}’s card`,
            winner: result.outcome === "loss",
          },
          {
            card: yours,
            name: "Your card",
            winner: result.outcome === "win",
            owner: "you",
          },
        ].map(({ card, name, winner, owner }) => (
          <div className={winner && reaction ? "result-card-stack has-reaction" : "result-card-stack"} key={name}>
            {winner && reaction && (
              <picture className="result-winning-gif" aria-hidden="true">
                <source media="(prefers-reduced-motion: no-preference)" srcSet={reaction.src} />
                <img
                  src={SIN_IMAGES[result.category]}
                  alt=""
                  width={reaction.width}
                  height={reaction.height}
                  referrerPolicy="no-referrer"
                />
              </picture>
            )}
            <article
              className={`result-quote ${winner ? "winner" : ""}`}
              data-card-owner={owner}
            >
              <div className="result-quote-label">
                <strong>{name}</strong>
                {winner && (
                  <span>
                    <Crown size={13} />
                    Winning card
                  </span>
                )}
              </div>
              <dl className="result-card-scores" aria-label={`${name} sin scores`}>
                {categories.map((sin) => (
                  <div key={sin} className={sin === result.category ? "deciding" : undefined}>
                    <dt>
                      <SinBadge name={sin} />
                      {sin === result.category && <span className="sr-only"> (deciding sin)</span>}
                    </dt>
                    <dd>
                      {owner === "you" && sin === result.category && result.penalty ? (
                        <>
                          <s aria-label={`was ${result.rawYours}`}>{result.rawYours}</s>{" "}
                          {Math.max(0, (result.rawYours ?? 0) - result.penalty)}
                        </>
                      ) : (
                        (card.scores?.[sin] ?? "—")
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              {owner === "you" && result.penalty ? (
                <p className="result-penalty" role="note">
                  Dealer advantage: −{result.penalty} on {sinLabel(result.category)} for a Donald Deck card
                </p>
              ) : null}
              <div className="result-quote-body">
                <img src={cardArtwork(card.id, card.speaker, card.packId).src} alt="" />
                <blockquote tabIndex={0} aria-label={`${name}: complete quote`}>
                  “{card.front}”<cite>{card.speaker || "Donald Trump"}</cite>
                </blockquote>
              </div>
            </article>
          </div>
        ))}
      </div>
    </section>
  );
}
