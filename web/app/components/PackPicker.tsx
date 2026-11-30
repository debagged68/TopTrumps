"use client";
import { Lock } from "lucide-react";
import { PACKS } from "../../lib/packs";
export const DEFAULT_PACKS = ["donald", "donald"];
export default function PackPicker({
  value,
  onChange,
  disabled = false,
  allowComputerOnly = false,
}: {
  value: string[];
  onChange: (packs: string[]) => void;
  disabled?: boolean;
  allowComputerOnly?: boolean;
}) {
  return (
    <section
      className="pack-picker"
      aria-label="Choose packs for your two cards"
    >
      <div className="pack-heading">
        <h2>Choose your packs</h2>
        <p>Choose a pack for each card.</p>
      </div>
      <div className="pack-grid">
        {PACKS.map((p) => {
          const selectable = p.owned && p.available && (!p.computerOnly || allowComputerOnly);
          const slots = value
            .map((id, index) => (id === p.id ? index + 1 : 0))
            .filter(Boolean);
          return (
            <div
              className={"pack-tile " + (!selectable ? "locked" : "owned")}
              key={p.id}
            >
              <div className={"pack-cover pack-cover-" + p.id}>
                <img src={p.art} alt="" loading="lazy" decoding="async" />
                <span>{p.short}</span>
                {!selectable && <Lock className="pack-lock" size={20} />}
              </div>
              <strong>{p.name}</strong>
              {p.subtitle && <p className="pack-subtitle">{p.subtitle}</p>}
              <p className="pack-description">{p.blurb}</p>
              {selectable ? (
                <>
                  <small>
                    {slots.length
                      ? `Card ${slots.join(" + ")} · Selected`
                      : p.cards === 1 ? "One card available" : "Available"}
                  </small>
                  <div className="pack-slots">
                    {[0, 1].map((slot) => (
                      <button
                        type="button"
                        key={slot}
                        disabled={disabled || (p.cards === 1 && value[1 - slot] === p.id)}
                        aria-label={`${p.name} for card ${slot + 1}`}
                        aria-pressed={value[slot] === p.id}
                        onClick={() =>
                          onChange(
                            value.map((id, index) =>
                              index === slot ? p.id : id,
                            ),
                          )
                        }
                      >
                        Card {slot + 1}
                        {value[slot] === p.id ? " ✓" : ""}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <small>
                  <Lock size={12} />{" "}
                  {p.computerOnly ? "Challenge The Donald only" : p.available ? "Unlock pack" : "Coming soon"}
                </small>
              )}
            </div>
          );
        })}
      </div>
      {PACKS.filter((p) => p.owned).length === 1 && (
        <p className="pack-note">
          Playing the Donald Deck · Two different random cards.
        </p>
      )}
    </section>
  );
}
