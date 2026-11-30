import team from "../../data/team.json";
import { PACKS } from "../../lib/packs";

const donaldDeckIds = ["donald", "donald-extended"];
const donaldDeckNames = PACKS.filter(({ id }) => donaldDeckIds.includes(id)).map(({ name }) => name);
const sections = [
  { title: "The Donald", packNames: donaldDeckNames },
  ...PACKS.filter(({ id }) => !donaldDeckIds.includes(id)).map(({ name }) => ({
    title: name,
    packNames: [name],
  })),
];

export default function MeetTheTeam() {
  return (
    <section className="meet-the-team" aria-label="Meet the Team">
      <h2>Meet the Team</h2>
      {sections.map(({ title, packNames }) => {
        const characters = team.filter(({ packs }) => packNames.some((name) => packs.includes(name)));
        if (!characters.length) return null;
        return (
          <div className="team-deck" key={title}>
            <h3>{title}</h3>
            <ul className="team-grid">
              {characters.map(({ name, portrait, quoteCount }) => (
                <li key={name}>
                  <div className="team-portrait">
                    <img src={portrait} alt="" loading="lazy" width={560} height={460} />
                    <span className="team-quote-count" title={`${quoteCount} ${quoteCount === 1 ? "quote" : "quotes"} across all decks`}>
                      {quoteCount}<span className="sr-only">{quoteCount === 1 ? " quote" : " quotes"} across all decks</span>
                    </span>
                  </div>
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
