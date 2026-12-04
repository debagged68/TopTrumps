import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { SITE_NAME } from '../../lib/site';
import { videoAssets, videos } from '../../lib/videos';
import styles from './videos.module.css';

const title = 'Trump That Quote Videos';
const description = 'Watch Trump That Quote videos, from Donald Trump quote cards and celebrity matchups to quick quizzes. Read the quotes and check their sources.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/videos' },
  openGraph: { title, description, siteName: SITE_NAME, url: '/videos', type: 'website' },
};

export default function VideosPage() {
  return (
    <>
      <h1>{title}</h1>
      <p>{description}</p>
      <ul className={styles.library}>
        {videos.map(video => {
          const assets = videoAssets(video);
          return (
            <li key={video.slug}>
              <Link className={styles.tile} href={assets.path}>
                <Image src={assets.shareImage} alt="" width={1200} height={630} sizes="(max-width: 580px) 92vw, 500px" />
                <div>
                  <h2>{video.title}</h2>
                  <p>{video.summary} · {video.duration} seconds</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
