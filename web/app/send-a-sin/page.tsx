import FeedbackLink from "../components/FeedbackLink";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Crown } from "lucide-react";
import { SIN_NAMES } from "../components/SinBadge";
import SendASin from "./SendASin";

export const metadata: Metadata = { title: "Send a Sin | TrumpThatQuote.com" };

export default async function Page({ searchParams }: {
  searchParams: Promise<{ sin?: string | string[] }>;
}) {
  const { sin } = await searchParams;
  const selectedSin = SIN_NAMES.find((name) => name.toLowerCase() === sin);
  if (!selectedSin) redirect("/?home=1#home-sin-heading");

  return (
    <main className="challenge-page send-sin-page">
      <header className="friend-header">
        <a className="brand" href="/?home=1"><Crown /><span>TrumpThatQuote.com</span></a>
        <FeedbackLink />
      </header>
      <SendASin key={selectedSin} initialSin={selectedSin} />
    </main>
  );
}
