import Link from 'next/link';
import { Crown } from 'lucide-react';
import { SITE_NAME } from '../../lib/site';
import styles from './videos.module.css';

export default function VideosLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className="brand" href="/" aria-label="TrumpThatQuote.com home"><Crown aria-hidden="true" />{SITE_NAME}</Link>
        <nav aria-label="Main navigation">
          <Link href="/">Play</Link>
          <Link href="/videos">Videos</Link>
          <Link href="/quotes">Quotes</Link>
        </nav>
      </header>
      {children}
    </main>
  );
}
