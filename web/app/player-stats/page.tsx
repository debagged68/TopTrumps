import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { authenticatedGuest, challengeStore } from '../../lib/challenge-http';
import { playerStats, statsOwner } from '../../lib/player-stats.mjs';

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

  let stats: Awaited<ReturnType<typeof playerStats>> | null = null;
  try {
    stats = await playerStats(challengeStore());
  } catch {
    console.error('Unable to read player stats');
  }

  return (
    <main className="challenge-page">
      <section className="challenge-panel">
        <h1>Player stats</h1>
        {stats === null ? (
          <p role="status">Player stats are temporarily unavailable.</p>
        ) : (
          <>
            <p><strong>{stats.players.toLocaleString('en-GB')}</strong> {stats.players === 1 ? 'player' : 'players'} since tracking started</p>
            <p><strong>{stats.cardsCreated.toLocaleString('en-GB')}</strong> Send a Sin {stats.cardsCreated === 1 ? 'card' : 'cards'} created</p>
          </>
        )}
        <p>Counts players who finished a computer round or took part in a completed friend challenge. Repeat play with the same account, guest identity or game session counts once.</p>
        <p>Players without a persistent account or guest identity can count again in a new game session.</p>
        <p>The Send a Sin count measures successful exports, including repeat exports by one person.</p>
        <p><Link href="/quotes">Browse all Donald Trump quotes</Link></p>
        <Link href="/">Back to the game</Link>
      </section>
    </main>
  );
}
