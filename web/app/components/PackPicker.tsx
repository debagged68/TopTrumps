"use client";
import { Check, Lock } from "lucide-react";
import { PACKS } from "../../lib/packs";

export default function PackPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: string[];
  onChange: (packs: string[]) => void;
  disabled?: boolean;
}) {
  return (
    <section className="pack-picker" aria-label="Choose packs for your two cards">
      <div className="pack-heading">
        <h2>Choose your packs</h2>
        <p>Select two different decks · {value.length} of 2 selected</p>
      </div>
      <div className="pack-grid">
        {PACKS.map((pack) => {
          const selected = value.includes(pack.id);
          const selectable = pack.available && pack.owned;
          return (
            <button
              className={`pack-tile ${selectable ? "owned" : "locked"}`}
              key={pack.id}
              type="button"
              disabled={disabled || !selectable || (!selected && value.length >= 2)}
              aria-label={pack.name}
              aria-pressed={selected}
              onClick={() =>
                onChange(selected ? value.filter((id) => id !== pack.id) : [...value, pack.id])
              }
            >
              <span className="pack-cover">
                <img src={pack.art} alt="" loading="lazy" decoding="async" />
                <span>{pack.name}</span>
                {!selectable && <Lock className="pack-lock" size={20} />}
              </span>
              <span className="pack-selection-status">
                {selected ? <><Check size={14} /> Selected</> : selectable ? "Select deck" : "Unavailable"}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
