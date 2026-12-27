import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SITE_NAME, SITE_URL } from '../../../lib/site';
import { videoAssets, videos } from '../../../lib/videos';
import CopyVideoActions from '../CopyVideoActions';
import styles from '../videos.module.css';

type Props = { params: Promise<{ slug: string }> };
const formatDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

async function findVideo({ params }: Props) {
  const { slug } = await params;
  return videos.find(video => video.slug === slug) ?? notFound();
}

export const dynamicParams = false;
export function generateStaticParams() {
  return videos.map(({ slug }) => ({ slug }));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const video = await findVideo(props);
  const assets = videoAssets(video);
  const { title, description } = video;
  const image = { url: assets.shareImage, width: 1200, height: 630, alt: video.previewAlt };
  return {
    title: `${title} | Trump That Quote`,
    description,
    alternates: { canonical: assets.url },
    openGraph: { type: 'video.other', siteName: SITE_NAME, url: assets.url, title, description, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function WatchPage(props: Props) {
  const video = await findVideo(props);
  const assets = videoAssets(video);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: video.title,
    description: video.description,
    thumbnailUrl: [SITE_URL + assets.thumbnail],
    uploadDate: video.published,
    duration: `PT${video.duration}S`,
    contentUrl: SITE_URL + assets.file,
  };

  return (
    <article className={styles.watch}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      <h1>{video.title}</h1>
      <video className={styles.player} src={assets.file} poster={assets.thumbnail} controls playsInline preload="metadata"
        width={video.width} height={video.height} aria-label={video.title}>
        <track kind="captions" src={assets.captions} srcLang="en" label="English" />
        <a href={assets.file}>Download the video</a>
      </video>
      <p>{video.tagline}</p>
      <Link href={video.playPath || "/?home=1"} className="button-link">{video.playPath ? "Play the free mini game" : "Play Trump That Quote"}</Link>
      <section aria-labelledby="share-video" className={styles.section}>
        <h2 id="share-video">Share this video</h2>
        <CopyVideoActions url={assets.url} post={video.post} file={assets.file} filename={`${video.slug}.mp4`} />
      </section>
      {(video.quotes.length > 0 || video.photoCredit) && <section aria-labelledby="quotes-in-video" className={styles.section}>
        <h2 id="quotes-in-video">Quotes in the video</h2>
        {video.quotes.map(quote => (
          <section key={quote.subject} className={styles.quote}>
            <h3>{quote.subject}</h3>
            <blockquote>“{quote.text}”</blockquote>
            <p>{quote.occasion}{quote.date && <>, <time dateTime={quote.date}>{formatDate.format(new Date(quote.date))}</time></>}. <a href={quote.url}>{quote.source}</a></p>
            {quote.note && <p>{quote.note}</p>}
          </section>
        ))}
        {video.photoCredit && <p>Photo credit <a href={video.photoCredit.url}>{video.photoCredit.name}</a>.</p>}
      </section>}
    </article>
  );
}
