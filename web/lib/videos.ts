import { SITE_URL } from './site';

type VideoQuote = {
  subject: string;
  text: string;
  occasion: string;
  date?: string;
  source: string;
  url: string;
  note?: string;
};

export type SiteVideo = {
  slug: string;
  title: string;
  description: string;
  summary: string;
  tagline: string;
  previewAlt: string;
  published: string;
  duration: number;
  width: number;
  height: number;
  playPath?: string;
  photoCredit?: { name: string; url: string };
  post: string;
  quotes: VideoQuote[];
};

export const videos: SiteVideo[] = [
  {
    slug: 'rate-the-vegetable',
    title: 'Vegetable or Politician?',
    description: 'Real politicians. Real quotes. Real vegetables. Watch the Trump That Quote food-themed teaser and try to match five outrageous quotes to six political contenders. No answers revealed.',
    summary: 'Five food quotes, six contenders',
    tagline: 'Think you know who said it? Play the free food-matching challenge and discover more outrageous quotes.',
    playPath: '/play/vegetable?utm_source=other&utm_medium=video&utm_campaign=vegetable',
    previewAlt: 'Vegetable or Politician? Lettuce, sausages, olive, Diet Coke and fish',
    published: '2026-12-26',
    duration: 35.2,
    width: 1080,
    height: 1920,
    post: 'Real politicians. Real quotes. Real vegetables. Vegetable or Politician? Match the vegetable to the politician, or the politician to the vegetable. What’s the difference? Discover more outrageous quotes at TrumpThatQuote.com/play/vegetable.',
    quotes: [],
  },
  {
    slug: 'trump-vs-wind-turbine',
    title: 'Trump vs. a Wind Turbine',
    description: 'Watch Donald Trump’s windmills, grass and drones quotes scroll by as Trump That Quote cards. Read the original remarks and play the political satire card game.',
    summary: 'Windmills, grass and drones',
    tagline: 'Three subjects. One expert. Can you Trump the Trump?',
    previewAlt: 'Donald Trump beside a wind turbine',
    published: '2026-12-04',
    duration: 18,
    width: 720,
    height: 1280,
    photoCredit: {
      name: 'Daniel Torok, Official White House Photo',
      url: 'https://commons.wikimedia.org/wiki/File:2025_Donald_Trump_exclaims_(cropped).jpg',
    },
    post: 'Windmills. Grass. Drones. Three subjects. One expert. Can you Trump the Trump?',
    quotes: [
      {
        subject: 'Windmills',
        text: 'I know windmills very much. I’ve studied it better than anybody I know.',
        date: '2019-12-21',
        occasion: 'Turning Point USA Student Action Summit',
        source: 'Archived White House transcript',
        url: 'https://trumpwhitehouse.archives.gov/briefings-statements/remarks-president-trump-turning-point-usa-student-action-summit-west-palm-beach-fl/',
      },
      {
        subject: 'Grass',
        text: 'I know more about grass than any human being, I think, anywhere in the world.',
        date: '2025-08-21',
        occasion: 'Visit with U.S. Park Police officers in Washington, DC',
        source: 'Roll Call Factba.se transcript',
        url: 'https://rollcall.com/factbase/trump/transcript/donald-trump-remarks-park-police-visit-washington-august-21-2025',
      },
      {
        subject: 'Drones',
        text: 'I know more about drones than anybody.',
        date: '2019-01-02',
        occasion: 'White House Cabinet meeting',
        source: 'Archived White House transcript',
        url: 'https://trumpwhitehouse.archives.gov/briefings-statements/remarks-president-trump-cabinet-meeting-12/',
      },
    ],
  },
  {
    slug: 'choose-your-celeb',
    title: 'Choose Your Celeb to Outquote The Donald',
    description: 'Watch celebrity and Westminster cards scroll past Donald Trump in this Trump That Quote game preview. Pick the challenger you think can outquote him.',
    summary: 'A carousel of celebrity challengers',
    tagline: 'Pick a celebrity challenger and see who can outquote The Donald.',
    previewAlt: 'Donald Trump and a celebrity challenger on Trump That Quote cards',
    published: '2026-12-04',
    duration: 45,
    width: 720,
    height: 1280,
    post: 'Choose your celeb to outquote The Donald. Who would you put up against him?',
    quotes: [
      {
        subject: 'Donald Trump on running for president',
        text: 'It’s very possible that I could be the first presidential candidate to run and make money on it.',
        date: '2000-04-03',
        occasion: 'Donald Trump, quoted by Jerry Useem in Fortune',
        source: 'Fortune profile',
        url: 'https://fortune.com/article/what-does-donald-trump-really-want/',
      },
    ],
  },
  {
    slug: 'who-said-it-essex',
    title: 'Who Said It? “Is Essex a Continent?”',
    description: 'Can you guess who said “Is Essex a continent?” Pick Donald Trump, Boris Johnson or Hayley Hughes before the Trump That Quote quiz reveals its answer.',
    summary: 'A three-choice quote quiz',
    tagline: 'Donald Trump, Boris Johnson or Hayley Hughes? Make your guess before the reveal.',
    previewAlt: 'The question “Is Essex a continent?” and the three possible answers',
    published: '2026-12-04',
    duration: 12,
    width: 720,
    height: 1280,
    post: 'Who said it? “Is Essex a continent?” Trump, Boris or Hayley Hughes? Make your guess.',
    quotes: [
      {
        subject: 'The answer shown in the video',
        text: 'Is Essex a continent?',
        occasion: 'The game attributes the line to Hayley Hughes from Love Island UK, series 4 (2018)',
        source: 'The Avery Review on Love Island',
        url: 'https://averyreview.com/media/pages/issues/58/the-villa-and-the-outside/bc752ecc8a-1758991390/seresin-love-island.pdf',
        note: 'The Avery Review quotes the line as “Essex is a continent.” The clip uses the question form shown on the game card.',
      },
    ],
  },
];

export function videoAssets(video: SiteVideo) {
  const path = `/videos/${video.slug}`;
  return {
    path,
    url: SITE_URL + path,
    file: `${path}/video.mp4`,
    thumbnail: `${path}/poster.jpg`,
    shareImage: `${path}/share.jpg`,
    captions: `${path}/captions.vtt`,
  };
}
