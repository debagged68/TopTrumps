"use client";
import { useState } from "react";
import Link from "next/link";
import PaymentMethods from "./PaymentMethods";
import { Check, Lock, UserRound, Layers } from "lucide-react";
import team from "../../data/team.json";
import { PACKS } from "../../lib/packs";
import { personSlot } from "../../lib/people.mjs";
import { usePersonAccess } from "../../lib/person-access";

type Choice = { id: string; name: string; art: string; size: number };
type ChoiceGroup = { name?: string; choices: Choice[] };

const PACK_CHOICES: Choice[] = PACKS.filter((pack) => pack.available && pack.owned).map((pack) => ({
  id: pack.id,
  name: pack.name,
  art: pack.art,
  size: pack.cards ?? 0,
}));
const PEOPLE_CHOICES = team.filter((person) => person.playableCount > 0)
  .sort((a, b) => b.quoteCount - a.quoteCount || a.name.localeCompare(b.name))
  .map((person) => ({ id: personSlot(person.name), name: person.name, art: person.portrait, size: person.playableCount, packs: person.packs }));
const PEOPLE_GROUPS: ChoiceGroup[] = PACKS.map((pack) => ({
  name: pack.id === "donald" ? "The Donald" : pack.name,
  choices: PEOPLE_CHOICES.filter((person) => person.packs.includes(pack.name)).map((person) =>
    person.id === personSlot("Donald Trump") ? { ...person, id: "donald" } : person),
})).filter((group) => group.choices.length > 0);
const isFreeChoice = (id: string) => PACK_CHOICES.some((pack) => pack.id === id);
const PACK_GROUPS: ChoiceGroup[] = [{ choices: PACK_CHOICES }];

// Two slots, one card from each. A slot is a pack, or (with Person access) a person.
// Picking the same source twice needs at least four cards, matching the server rule.
// The Donald Deck gives the dealer a head start in solo play.
const DEALER_ADVANTAGE_PACK = "donald";

export function RivalPicker({ onPick, disabled }: { onPick: (id: string) => void; disabled: boolean }) {
  const access = usePersonAccess();
  if (access.loading) return <p role="status">Checking access…</p>;
  if (access.rivalLocked && !access.person) return (
    <div className="person-upsell">
      <p>You’ve played your free matchup. Unlock unlimited rival matchups and choose your favourite celebrity.</p>
      <Link className="button-link" href="/packs#person-access">Unlock every character · £3.50</Link>
      <PaymentMethods />
    </div>
  );
  return (
    <section className="pack-picker" aria-label="Pick a rival">
      <p>Play as The Donald against a rival you choose. {access.person ? "" : "Your first matchup is free."}</p>
      {PEOPLE_GROUPS.map(({ name, choices }) => {
        const rivals = choices.filter((choice) => !isFreeChoice(choice.id));
        if (!rivals.length) return null;
        return (
          <div className="people-deck" key={name}>
            <h3 className="pack-title">{name}</h3>
            <div className="pack-grid people-grid">
              {rivals.map((choice) => (
                <button key={choice.id} type="button" className="pack-tile owned" disabled={disabled}
                  onClick={() => onPick(choice.id)}>
                  <span className="pack-cover">
                    <img src={choice.art} alt="" loading="lazy" decoding="async" />
                    <span>{choice.name}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

export default function PackPicker({
  value,
  onChange,
  onDeal,
  disabled = false,
  dealerAdvantage = false,
  hideHeading = false,
}: {
  value: string[];
  onChange: (packs: string[]) => void;
  onDeal: (packs: string[]) => void;
  disabled?: boolean;
  /** Show the dealer's 5-point advantage note on Donald Deck picks (solo play only). */
  dealerAdvantage?: boolean;
  hideHeading?: boolean;
}) {
  const access = usePersonAccess();
  const [tab, setTab] = useState<"packs" | "people">("packs");
  const groups = tab === "packs" ? PACK_GROUPS : PEOPLE_GROUPS;
  const showUpsell = tab === "people" && !access.person;

  return (
    <section className="pack-picker" aria-label="Choose two cards">
      {!hideHeading && <div className="pack-heading"><h2>Choose</h2></div>}
      <div className="picker-tabs" role="group" aria-label="Choose how to deal">
        <button type="button" aria-pressed={tab === "packs"} className={tab === "packs" ? "on" : ""} onClick={() => setTab("packs")}>
          <Layers size={16} />By deck
        </button>
        <button type="button" aria-pressed={tab === "people"} className={tab === "people" ? "on" : ""} onClick={() => setTab("people")}>
          <UserRound size={16} />By person{!access.person && <Lock size={13} aria-label="Unlock every character to choose by person" />}
        </button>
      </div>
      {showUpsell && (
        <div className="person-upsell">
          <p>Unlock every character for the price of a coffee. The Donald and the packs are always free.</p>
          <PaymentMethods />
          <Link className="button-link" href="/packs#person-access">Unlock every character · £3.50</Link>
        </div>
      )}
      {value.length > 0 && (
        <ul className="picker-chosen" aria-label="Your choices">
          {value.map((id, index) => (
            <li key={index} className={dealerAdvantage && id === DEALER_ADVANTAGE_PACK ? "has-advantage" : undefined}>
              <span className="picker-chip">
                {[...PACK_CHOICES, ...PEOPLE_CHOICES].find((choice) => choice.id === id)?.name ?? id}
                <button type="button" aria-label="Remove" disabled={disabled} onClick={() => onChange(value.filter((_, i) => i !== index))}>×</button>
              </span>
              {dealerAdvantage && id === DEALER_ADVANTAGE_PACK && (
                <span className="dealer-advantage">Dealer gets 5 points advantage</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {groups.map(({ name, choices }) => (
        <div className={name ? "people-deck" : undefined} key={name ?? "packs"}>
          {name && <h3 className="pack-title">{name}</h3>}
          <div className={"pack-grid" + (tab === "people" ? " people-grid" : " dealing-pack-grid player-deal-packs")}>
            {choices.map((choice) => {
              const locked = showUpsell && !isFreeChoice(choice.id);
              const count = value.filter((id) => id === choice.id).length;
              const canRepeat = choice.size >= 4;
              const full = value.length >= 2;
              const blocked = locked || full || (count > 0 && !canRepeat);
              return (
                <button
                  className={`pack-tile ${locked ? "locked" : "owned"}${tab === "packs" ? " deck-tile player-deal-pack" + (count ? " is-source" : "") : ""}`}
                  key={choice.id}
                  type="button"
                  disabled={disabled || blocked}
                  aria-label={`${choice.name}${tab === "packs" ? `, ${choice.size} cards` : ""}${count ? `, chosen ${count === 2 ? "twice" : "once"}` : ""}`}
                  aria-pressed={count > 0}
                  onClick={() => {
                    const next = [...value, choice.id];
                    if (next.length === 2) onDeal(next);
                    else onChange(next);
                  }}
                >
                  {tab === "packs" ? <>
                    <span className="player-deal-cover">
                      <img src={choice.art} alt="" loading="lazy" decoding="async" />
                      <span className="dealing-pack-count">{choice.size} cards</span>
                    </span>
                    <span className="dealing-pack-name">{choice.name}</span>
                    <span className="dealing-pack-status">{count > 0 && <><Check size={13} /> {count === 2 ? "Chosen twice" : "Chosen"}</>}</span>
                  </> : <>
                    <span className="pack-cover">
                      <img src={choice.art} alt="" loading="lazy" decoding="async" />
                      <span>{choice.name}</span>
                      {locked && <Lock className="pack-lock" size={20} />}
                    </span>
                    <span className="pack-selection-status">
                      {count ? <><Check size={14} /> {count === 2 ? "Chosen twice" : "Chosen"}</> : locked ? "Locked" : `${choice.size} ${choice.size === 1 ? "card" : "cards"}`}
                    </span>
                  </>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
