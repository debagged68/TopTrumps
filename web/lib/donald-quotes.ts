import dataset from '../data/game.json';
import { speakerName } from './packs.mjs';

type Card = {
  id: string;
  status: string;
  front: string;
  speaker?: string | null;
  attributionUnverified?: boolean;
  description?: string;
  setting?: string | null;
  extra?: { 'Card context'?: string };
  links?: string[][];
  scores?: Record<string, number | undefined>;
};

const topics = [
  { id: 'climate-technology', name: 'Climate, science and technology', cards: [8, 16, 24, 36, 37, 43, 51] },
  { id: 'business-celebrity', name: 'Business, wealth and celebrity', cards: [7, 14, 15, 17, 25, 28, 29, 30, 35, 50] },
  { id: 'politics-media', name: 'Campaigning, politics and the media', cards: [1, 13, 18, 21, 22, 23, 38, 39, 40, 46, 49, 52, 53] },
  { id: 'foreign-policy', name: 'Borders and foreign policy', cards: [4, 5, 19, 34, 41, 42, 44, 45, 48] },
  { id: 'relationships', name: 'Relationships and personal remarks', cards: [2, 3, 6, 9, 10, 12, 20, 26, 27, 31, 32, 33, 47] },
];

const details = [
  {
    cardId: 'donald-51',
    slug: 'trump-grass-quote',
    title: 'Donald Trump’s “I Know More About Grass” Quote',
    description: 'Read Donald Trump’s full grass quote from his August 2025 visit with US Park Police officers, with the transcript and the game’s Pride score.',
    date: '2025-08-21',
    context: 'During a visit with US Park Police officers in Washington, DC, Trump pointed to his experience with golf courses while discussing plans to regrass city parks and install new sprinklers.',
    scoreNote: 'The card scores highly for Pride because Trump puts his knowledge of grass ahead of everyone else’s, even with the qualification “I think”.',
    video: '/videos/trump-vs-wind-turbine',
  },
  {
    cardId: 'donald-36',
    slug: 'trump-drones-quote',
    title: 'Donald Trump’s “I Know More About Drones” Quote',
    description: 'Read Donald Trump’s drones quote from the January 2019 White House Cabinet meeting, why he said it and how the card scores for Pride.',
    date: '2019-01-02',
    context: 'Trump was arguing for a physical barrier at the US–Mexico border. He acknowledged that drones could help with security but said they were less important than a wall.',
    scoreNote: 'The Pride score reflects his claim to know more about drones than anybody, followed by a sweeping claim about safety.',
    video: '/videos/trump-vs-wind-turbine',
  },
  {
    cardId: 'donald-29',
    slug: 'trump-making-money-running-for-president-quote',
    title: 'Donald Trump’s Quote About Making Money Running for President',
    description: 'Read what Donald Trump told Fortune in 2000 about making money while running for president, with context and the game’s Greed score.',
    date: '2000-04-03',
    context: 'Jerry Useem’s Fortune profile described Trump considering a Reform Party bid. Trump discussed arranging campaign stops around paid seminar appearances. His remark was about earning money during a campaign.',
    scoreNote: 'The Greed score reflects the link Trump makes between running for office and personal financial gain.',
  },
];

const archiveNotes: Record<string, string> = {
  'donald-16': 'Trump made this claim in a 2012 post and later described the China explanation as a joke. See the reporting linked below for context.',
  'donald-37': 'The game catalogue has not independently corroborated this attribution or established what the quoted figures measured.',
};

const publicSettings: Record<string, string> = {
  'donald-05': '16 June 2015, presidential campaign launch in New York.',
  'donald-26': 'Attributed to Think Big by Donald Trump and Bill Zanker. Exact edition and page unconfirmed.',
  'donald-28': 'Attributed to a Facebook post, reportedly from 9 December 2013. Original post unverified.',
  'donald-30': 'Attributed to Trump: How to Get Rich (2004). It is unclear whether the two sentences appear together in the original.',
  'donald-32': 'September 2005, off-camera conversation with Billy Bush during an Access Hollywood recording.',
  'donald-34': 'Interview reported by David Segal, syndicated in The Spokesman-Review on 23 September 2004.',
  'donald-35': 'Reported as a Twitter post from May 2013. Original post unverified.',
  'donald-37': 'Attributed to a Twitter post. Date unconfirmed.',
  'donald-38': 'Attributed to a Twitter post responding to remarks by Joe Biden, reportedly from March 2018.',
  'donald-39': 'Attributed to a Twitter post following a court ruling in October 2018. Exact date unconfirmed.',
  'donald-43': 'Attributed to a Twitter post during the COVID-19 pandemic. Exact wording and date unconfirmed.',
  'donald-45': 'Attributed to a Twitter post about Kim Jong Un, reportedly from October 2017.',
  'donald-46': 'Attributed to a Twitter post from early February 2017. Exact date unconfirmed.',
};

export const quoteArchivePath = '/quotes';

export function quotePath(slug: string) {
  return `${quoteArchivePath}/${slug}`;
}

function publicSources(card: Card) {
  return (card.links ?? [])
    .filter((entry) => /^https?:\/\//i.test(entry[1] ?? ''))
    .map(([label, url, kind]) => ({ label, url, kind }));
}

export function preferredQuoteSource(sources: ReturnType<typeof publicSources>) {
  return sources.find(link => link.kind === 'Source' || link.kind === 'Source links')
    ?? sources.find(link => link.kind !== 'Context source');
}

const catalog: Card[] = dataset.cards;

export const playableQuotes = catalog
  .filter(card => card.status === 'candidate')
  .map(card => ({
    id: card.id,
    text: card.front,
    speaker: speakerName(card.speaker) || 'Unattributed',
    attributionUnverified: card.attributionUnverified === true || /^Attributed to /i.test(card.speaker ?? ''),
    setting: publicSettings[card.id] ?? card.setting,
    context: archiveNotes[card.id] ?? card.extra?.['Card context'] ?? card.description,
    sources: publicSources(card),
    scores: Object.entries(card.scores ?? {})
      .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
      .sort((a, b) => b[1] - a[1]),
    topic: card.id.startsWith('donald-')
      ? topics.find(topic => topic.cards.includes(Number(card.id.split('-').at(-1))))?.id ?? 'other'
      : null,
  }));

export const featuredQuotes = details.flatMap(detail => {
  const quote = playableQuotes.find(card => card.id === detail.cardId);
  const source = quote && preferredQuoteSource(quote.sources);
  return quote && source ? [{ ...detail, quote, source }] : [];
});

const quotesBySpeaker = new Map<string, typeof playableQuotes>();
for (const quote of playableQuotes) {
  const quotes = quotesBySpeaker.get(quote.speaker) ?? [];
  quotes.push(quote);
  quotesBySpeaker.set(quote.speaker, quotes);
}

export const quoteSpeakers = [...quotesBySpeaker.entries()]
  .sort(([a], [b]) => {
    if (a === 'Donald Trump') return -1;
    if (b === 'Donald Trump') return 1;
    return a.localeCompare(b, 'en');
  })
  .map(([name, quotes]) => ({
    name,
    id: `speaker-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}`,
    sections: name === 'Donald Trump'
      ? [...topics, { id: 'other', name: 'More Trump quotes' }]
          .map(topic => ({ id: topic.id, heading: topic.name, quotes: quotes.filter(quote => quote.topic === topic.id) }))
          .filter(section => section.quotes.length)
      : [{ id: 'all', heading: null, quotes }],
  }));
