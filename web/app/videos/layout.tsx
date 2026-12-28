import FeedbackLink from "../components/FeedbackLink";
import Link from 'next/link';
import { Crown } from 'lucide-react';
import { SITE_NAME } from '../../lib/site';
import styles from './videos.module.css';

export default function VideosLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className="brand" href="/?home=1" aria-label="TrumpThatQuote.com home"><Crown aria-hidden="true" />{SITE_NAME}</a>
        <nav aria-label="Main navigation">
          <Link href="/">Play</Link>
          <Link href="/videos">Videos</Link><FeedbackLink />
        </nav>
      </header>
      {children}
    </main>
  );
}
