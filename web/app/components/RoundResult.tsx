import { Crown, ShieldX, Equal } from "lucide-react";
import { cardArtwork } from "../../lib/packs";
import SinBadge from "./SinBadge";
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
  };
};

const WINNING_REACTIONS: Record<string, { src: string; width: number; height: number }> = {
  Pride: { src: "https://www.reactiongifs.com/r/exc.gif", width: 496, height: 360 },
  Greed: { src: "https://y.getyarn.io/76a8945e-f997-43dd-a26b-09cbb2955e28_text_hi.gif", width: 400, height: 166 },
  Lust: { src: "https://memes.memedrop.io/production/Zw05oy9m8XR2/source.gif", width: 350, height: 241 },
  Envy: { src: "https://y.getyarn.io/a5049e6e-2797-4d15-b121-7055cdbe9f8d_text.gif", width: 400, height: 300 },
  Wrath: { src: "https://media0.giphy.com/media/xB34Mp0xiJWKsOFdF7/200w.gif", width: 200, height: 200 },
  Stupidity: { src: "https://media0.giphy.com/media/l2Je66bykb2gkboQw/200w.gif", width: 200, height: 150 },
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
  const reaction = WINNING_REACTIONS[result.category];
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
      <p className="result-sin">Deciding sin <SinBadge name={result.category} /></p>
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
          <article
            className={`result-quote ${winner ? "winner" : ""}`}
            data-card-owner={owner}
            key={name}
          >
            {winner && (
              <div className="winning-sin-overlay" aria-hidden="true">
                <div className="winning-sin-reaction">
                  {reaction && <img {...reaction} alt="" referrerPolicy="no-referrer" />}
                  <SinBadge name={result.category} />
                </div>
              </div>
            )}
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
                  <dd>{card.scores?.[sin] ?? "—"}</dd>
                </div>
              ))}
            </dl>
            <div className="result-quote-body">
              <img src={cardArtwork(card.id, card.speaker, card.packId).src} alt="" />
              <blockquote tabIndex={0} aria-label={`${name}: complete quote`}>
                “{card.front}”<cite>{card.speaker || "Donald Trump"}</cite>
              </blockquote>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
