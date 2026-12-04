import { SITE_URL } from './site';

export const videos = [
  {
    slug: 'trump-vs-wind-turbine',
    title: 'Trump vs. a Wind Turbine',
    description: 'Watch Donald Trump’s windmills, grass and drones quotes scroll by as Trump That Quote cards. Read the original remarks and play the political satire card game.',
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
];

export type SiteVideo = (typeof videos)[number];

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
