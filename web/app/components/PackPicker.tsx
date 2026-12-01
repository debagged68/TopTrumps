"use client";
import { useState } from "react";
import Link from "next/link";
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
// The Donald Deck and President Trump are both "The Donald", so they share one heading.
const DONALD_PACK_IDS = ["donald", "donald-extended"];
const PEOPLE_SECTIONS = [
  { name: "The Donald", packNames: PACKS.filter((pack) => DONALD_PACK_IDS.includes(pack.id)).map((pack) => pack.name) },
  ...PACKS.filter((pack) => !DONALD_PACK_IDS.includes(pack.id)).map((pack) => ({ name: pack.name, packNames: [pack.name] })),
];
// Both Donald decks are free, so on By person their tiles select the pack itself. They keep
// their portraits but follow the same rules as choosing the pack directly (PR #22).
const FREE_PERSON_PACKS: Record<string, string> = {
  [personSlot("Donald Trump")]: "donald",
  [personSlot("President Donald")]: "donald-extended",
};
const asFreePack = (person: (typeof PEOPLE_CHOICES)[number]) => {
  const pack = PACK_CHOICES.find((choice) => choice.id === FREE_PERSON_PACKS[person.id]);
  return pack ? { ...person, id: pack.id, size: pack.size } : person;
};
const PEOPLE_GROUPS: ChoiceGroup[] = PEOPLE_SECTIONS.map(({ name, packNames }) => ({
  name,
  choices: PEOPLE_CHOICES.filter((person) => packNames.some((packName) => person.packs.includes(packName))).map(asFreePack),
})).filter((group) => group.choices.length > 0);
const isFreeChoice = (id: string) => PACK_CHOICES.some((pack) => pack.id === id);
const PACK_GROUPS: ChoiceGroup[] = [{ choices: PACK_CHOICES }];

// Two slots, one card from each. A slot is a pack, or (with Person access) a person.
// Picking the same source twice needs at least four cards, matching the server rule.
// The Donald Deck (not President Trump) gives the dealer a head start in solo play.
const DEALER_ADVANTAGE_PACK = "donald";

export default function PackPicker({
  value,
  onChange,
  disabled = false,
  dealerAdvantage = false,
}: {
  value: string[];
  onChange: (packs: string[]) => void;
  disabled?: boolean;
  /** Show the dealer's 5-point advantage note on Donald Deck picks (solo play only). */
  dealerAdvantage?: boolean;
}) {
  const access = usePersonAccess();
  const [tab, setTab] = useState<"packs" | "people">("packs");
  const groups = tab === "packs" ? PACK_GROUPS : PEOPLE_GROUPS;
  const showUpsell = tab === "people" && !access.person;

  return (
    <section className="pack-picker" aria-label="Choose two cards by pack or person">
      <div className="pack-heading">
        <h2>Choose your cards</h2>
        <p>Pick two · one card from each · {value.length} of 2 selected</p>
      </div>
      <div className="picker-tabs" role="tablist" aria-label="Choose by">
        <button type="button" role="tab" aria-selected={tab === "packs"} className={tab === "packs" ? "on" : ""} onClick={() => setTab("packs")}>
          <Layers size={16} />By pack
        </button>
        <button type="button" role="tab" aria-selected={tab === "people"} className={tab === "people" ? "on" : ""} onClick={() => setTab("people")}>
          <UserRound size={16} />By person{!access.person && <Lock size={13} aria-label="Needs Person access" />}
        </button>
      </div>
      {showUpsell && (
        <div className="person-upsell">
          <p><strong>Person access</strong> unlocks the other people for a one-off £3.50. The Donald is always free.</p>
          <Link className="button-link" href="/packs#person-access">Get Person access</Link>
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
          {name && <h3>{name}</h3>}
          <div className={"pack-grid" + (tab === "people" ? " people-grid" : "")}>
            {choices.map((choice) => {
              const locked = showUpsell && !isFreeChoice(choice.id);
              const count = value.filter((id) => id === choice.id).length;
              const canRepeat = choice.size >= 4;
              const full = value.length >= 2;
              const blocked = locked || full || (count > 0 && !canRepeat);
              return (
                <button
                  className={`pack-tile ${locked ? "locked" : "owned"}`}
                  key={choice.id}
                  type="button"
                  disabled={disabled || blocked}
                  aria-label={`${choice.name}${count ? `, chosen ${count === 2 ? "twice" : "once"}` : ""}`}
                  aria-pressed={count > 0}
                  onClick={() => onChange([...value, choice.id])}
                >
                  <span className="pack-cover">
                    <img src={choice.art} alt="" loading="lazy" decoding="async" />
                    <span>{choice.name}</span>
                    {locked && <Lock className="pack-lock" size={20} />}
                  </span>
                  <span className="pack-selection-status">
                    {count ? <><Check size={14} /> {count === 2 ? "Chosen twice" : "Chosen"}</> : locked ? "Locked" : `${choice.size} ${choice.size === 1 ? "card" : "cards"}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
