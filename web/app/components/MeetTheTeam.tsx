import team from "../../data/team.json";
import { PACKS } from "../../lib/packs";

export default function MeetTheTeam() {
  return (
    <section className="meet-the-team" aria-label="Meet the Team">
      <h2>Meet the Team</h2>
      {PACKS.map(({ id, name: deckName }) => {
        const characters = team.filter(({ packs }) => packs.includes(deckName));
        if (!characters.length) return null;
        return (
          <div className="team-deck" key={id}>
            <h3>{deckName}</h3>
            <ul className="team-grid">
              {characters.map(({ name, portrait }) => (
                <li key={name}>
                  <img src={portrait} alt="" loading="lazy" width={560} height={460} />
                  <strong>{name}</strong>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
