import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Crown, X } from "lucide-react";
import dataset from "../../data/game.json";
import { SIN_NAMES } from "../components/SinBadge";
import SendASin from "./SendASin";

export const metadata: Metadata = { title: "Send a Sin | TrumpThatQuote.com" };

export default async function Page({ searchParams }: {
  searchParams: Promise<{ sin?: string | string[] }>;
}) {
  const { sin } = await searchParams;
  const selectedSin = SIN_NAMES.find((name) => name.toLowerCase() === sin);
  if (!selectedSin) redirect("/#home-sin-heading");

  const donald = dataset.cards.filter((card) => card.status === "candidate" && card.id.startsWith("donald-"));
  const score = (card: (typeof donald)[number]) => card.scores[selectedSin as keyof typeof card.scores] ?? 0;
  const ranked = donald.sort((a, b) => score(b) - score(a));
  const card = (selectedSin === "Lust" && ranked.find((item) => item.front.includes("Ivanka weren’t my daughter"))) || ranked[0];
  const chosen = {
    card: {
      id: card.id, label: card.label, front: card.front, speaker: card.speaker,
      ...("context" in card ? { context: card.context } : {}),
      scores: card.scores as Record<string, number>,
      links: card.links,
    },
    score: score(card),
  };

  return (
    <main className="challenge-page">
      <header className="friend-header">
        <Link className="brand" href="/"><Crown /><span>TrumpThatQuote.com</span></Link>
        <Link className="header-link send-sin-exit" href="/"><X size={17} aria-hidden="true" />Exit</Link>
      </header>
      <SendASin key={selectedSin} chosen={chosen} sin={selectedSin} />
    </main>
  );
}
