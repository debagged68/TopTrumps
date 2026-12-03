import type { Metadata } from "next";
import Link from "next/link";
import { Crown } from "lucide-react";
import dataset from "../../data/game.json";
import { SIN_NAMES } from "../components/SinBadge";
import SendASin from "./SendASin";

export const metadata: Metadata = { title: "Send a Sin | TrumpThatQuote.com" };

export default function Page() {
  const donald = dataset.cards.filter((card) => card.status === "candidate" && card.id.startsWith("donald-"));
  const quotes = Object.fromEntries(SIN_NAMES.map((sin) => {
    const score = (card: (typeof donald)[number]) => card.scores[sin as keyof typeof card.scores] ?? 0;
    const ranked = [...donald].sort((a, b) => score(b) - score(a));
    const card = (sin === "Lust" && ranked.find((item) => item.front.includes("Ivanka weren’t my daughter"))) || ranked[0];
    return [sin, { quote: card.front, score: score(card) }];
  }));

  return (
    <main className="challenge-page">
      <header className="friend-header">
        <Link className="brand" href="/"><Crown /><span>TrumpThatQuote.com</span></Link>
      </header>
      <SendASin quotes={quotes} />
    </main>
  );
}
