// The Friends of the Earth link, wording and logo. Shared so the front page and the
// Person access panel always show the same thing.
export const CHARITY = {
  name: "Friends of the Earth",
  text: "Resistance to Donald Trump Climate Wrecking Policies",
  href: "https://friendsoftheearth.uk/climate/resistance-donald-trump-climate-snapshot",
  logo: "/charities/friends-of-the-earth.svg",
};

export default function CharityLink() {
  return (
    <a className="person-charity" href={CHARITY.href} target="_blank" rel="noopener noreferrer">
      <span>{CHARITY.text}</span>
      <img src={CHARITY.logo} alt={CHARITY.name} width={86} height={34} />
    </a>
  );
}
