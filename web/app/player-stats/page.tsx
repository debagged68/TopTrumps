import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { authenticatedGuest, challengeStore } from '../../lib/challenge-http';
import { playerCount, statsOwner } from '../../lib/player-stats.mjs';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Player stats | TrumpThatQuote.com',
  robots: { index: false, follow: false },
};

export default async function PlayerStats() {
  const owner = statsOwner();
  if (!owner) notFound();
  const guest = await authenticatedGuest((await headers()).get('cookie'));
  if (guest?.accountId !== owner) notFound();

  let count: number | null = null;
  try {
    count = await playerCount(challengeStore());
  } catch {
    console.error('Unable to read player stats');
  }

  return (
    <main className="challenge-page">
      <section className="challenge-panel">
        <h1>Player stats</h1>
        {count === null ? (
          <p role="status">The player count is temporarily unavailable.</p>
        ) : (
          <p><strong>{count.toLocaleString('en-GB')}</strong> {count === 1 ? 'player' : 'players'} since tracking started</p>
        )}
        <p>Counts players who finished a computer round or took part in a completed friend challenge. Repeat play with the same account, guest identity or game session counts once.</p>
        <p>Players without a persistent account or guest identity can count again in a new game session.</p>
        <Link href="/">Back to the game</Link>
      </section>
    </main>
  );
}
