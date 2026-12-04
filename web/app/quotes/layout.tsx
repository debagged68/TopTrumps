import type { Metadata } from 'next';
import Link from 'next/link';
import { Crown } from 'lucide-react';
import { SITE_NAME } from '../../lib/site';
import styles from './quotes.module.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Quote archive | TrumpThatQuote.com',
  robots: { index: false, follow: false },
};

export default function QuotesLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className="brand" href="/" aria-label="TrumpThatQuote.com home"><Crown aria-hidden="true" />{SITE_NAME}</Link>
        <nav aria-label="Main navigation">
          <Link href="/">Play</Link>
          <Link href="/player-stats">Player Stats</Link>
          <Link href="/quotes">Quotes</Link>
        </nav>
      </header>
      {children}
    </main>
  );
}
