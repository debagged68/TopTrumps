import team from "../../data/team.json";

export default function MeetTheTeam() {
  return (
    <section className="meet-the-team" aria-label="Meet the Team">
      <h2>Meet the Team</h2>
      <ul className="team-grid">
        {team.map(({ name, portrait, packs }) => (
          <li key={name}>
            <img src={portrait} alt="" loading="lazy" width={560} height={460} />
            <strong>{name}</strong>
            <span>{packs.join(" · ")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
