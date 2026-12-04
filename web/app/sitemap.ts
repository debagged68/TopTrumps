import type { MetadataRoute } from 'next';
import { SITE_URL } from '../lib/site';
import { videoAssets, videos } from '../lib/videos';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL + '/' },
    { url: SITE_URL + '/packs' },
    { url: SITE_URL + '/videos' },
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
