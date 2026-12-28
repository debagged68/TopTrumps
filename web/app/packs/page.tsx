import FeedbackLink from "../components/FeedbackLink";
import Link from "next/link";
import { ArrowRight, Crown } from "lucide-react";
import { PACKS } from "../../lib/packs";
import BuyButton from "./BuyButton";
import PersonAccess from "./PersonAccess";

export const metadata = {
  title: "Card packs — TrumpThatQuote.com",
  alternates: { canonical: "/packs" },
  description: "Extend your TrumpThatQuote.com deck with more cards.",
};

export default function Page() {
  return (
    <main className="challenge-page">
      <header>
        <div className="brand-group">
          <a className="brand" href="/?home=1" aria-label="TrumpThatQuote.com home">
            <Crown />
            <span>TrumpThatQuote.com</span>
          </a>
        </div>
        <div className="header-actions"><Link className="header-link" href="/?home=1">Home</Link><FeedbackLink /></div>
      </header>
      <PersonAccess />
      <section className="challenge-panel">
        <h2>Free card packs</h2>
        <p>All four packs are free to play. Unlock every character to select a person directly.</p>
      </section>
      {PACKS.map((p) => (
        <section key={p.id} className="challenge-panel pack">
          <img
            className={"pack-art " + (!p.owned ? "unowned-art" : "")}
            src={p.art}
            alt=""
            loading="lazy"
          />
          <h2 className="pack-title">{p.name}</h2>
          <p>{p.blurb}</p>
          <p className="muted">
            {p.cards ? `${p.cards} playable ${p.cards === 1 ? "card" : "cards"}` : "Card count to be announced"}
          </p>
          {!p.owned && <BuyButton name={p.name} available={p.available} />}
        </section>
      ))}
      <section className="challenge-panel">
        <Link className="button-link" href="/">
          Back to the game
          <ArrowRight size={18} />
        </Link>
      </section>
    </main>
  );
}
