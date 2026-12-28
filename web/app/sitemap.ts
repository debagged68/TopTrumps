import type { MetadataRoute } from 'next';
import { featuredQuotes, quoteArchivePath, quotePath } from '../lib/donald-quotes';
import { SITE_URL } from '../lib/site';
import { videoAssets, videos } from '../lib/videos';

import { miniGames, gamePath, miniQuizPath } from '../lib/mini-games.mjs';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL + '/' },
    { url: SITE_URL + '/packs' },
    { url: SITE_URL + '/videos' },
    { url: SITE_URL + '/feedback' },
    { url: SITE_URL + miniQuizPath },
    ...miniGames.map(game => ({ url: SITE_URL + gamePath(game.slug) })),
    { url: SITE_URL + quoteArchivePath },
    ...featuredQuotes.map(({ slug }) => ({ url: SITE_URL + quotePath(slug) })),
    ...videos.map(video => {
      const assets = videoAssets(video);
      return {
        url: assets.url,
        videos: [{
          title: video.title,
          description: video.description,
          thumbnail_loc: SITE_URL + assets.thumbnail,
          content_loc: SITE_URL + assets.file,
          duration: video.duration,
          publication_date: video.published,
        }],
      };
    }),
  ];
}
