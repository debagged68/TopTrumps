import MeetTheTeam from "../components/MeetTheTeam";
import Link from "next/link";
import { ArrowRight, Crown } from "lucide-react";
import { PACKS } from "../../lib/packs";
import BuyButton from "./BuyButton";
import PersonAccess from "./PersonAccess";

export const metadata = {
  title: "Card packs — Trump that Quote",
  description: "Extend your Trump that Quote deck with more cards.",
};

export default function Page() {
  return (
    <main className="challenge-page">
      <header>
        <div className="brand-group">
          <Link className="brand" href="/" aria-label="Trump that Quote home">
            <Crown />
            <span>Trump that Quote</span>
          </Link>
        </div>
        <Link className="header-link" href="/">
          Home
        </Link>
      </header>
      <section className="challenge-panel">
        <p className="eyebrow">CARD PACKS</p>
        <h1>Extend your deck</h1>
        <p>
          More cards mean more rounds and harder choices. Packs you own are used
          in the computer game and in friend challenges.
        </p>
      </section>
      <PersonAccess />
      {PACKS.map((p) => (
        <section key={p.id} className="challenge-panel pack">
          <img
            className={"pack-art " + (!p.owned ? "unowned-art" : "")}
            src={p.art}
            alt=""
            loading="lazy"
          />
          <h2>{p.name}</h2>
          {p.subtitle && <p className="pack-subtitle">{p.subtitle}</p>}
          <p>{p.blurb}</p>
          <p className="muted">
            {p.cards ? `${p.cards} playable ${p.cards === 1 ? "card" : "cards"}` : "Card count to be announced"}
          </p>
          {p.owned ? (
            <p className="pack-owned">
              Included, you already have this
            </p>
          ) : (
            <BuyButton name={p.name} available={p.available} />
          )}
        </section>
      ))}
      <section className="challenge-panel">
        <Link className="button-link" href="/">
          Back to the game
          <ArrowRight size={18} />
        </Link>
      </section>
      <MeetTheTeam />
    </main>
  );
}
