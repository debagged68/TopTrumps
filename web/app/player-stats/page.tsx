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
        <h1>Player Stats</h1>
        {stats === null ? (
          <p role="status">Player stats are temporarily unavailable.</p>
        ) : (
          <ol>
            <li><strong>{stats.siteOpens.toLocaleString('en-GB')}</strong> site opens</li>
            <li>
              Selections
              <ul>
                <li><strong>{stats.computerSelected.toLocaleString('en-GB')}</strong> Challenge The Donald</li>
                <li><strong>{stats.friendSelected.toLocaleString('en-GB')}</strong> Challenge a friend</li>
                <li><strong>{stats.sendSinSelected.toLocaleString('en-GB')}</strong> Send a Sin</li>
              </ul>
            </li>
            <li><strong>{stats.players.toLocaleString('en-GB')}</strong> players who played a card</li>
            <li><strong>{stats.purchaseScreenViews.toLocaleString('en-GB')}</strong> Person access offer views</li>
            <li><strong>{stats.checkoutsStarted.toLocaleString('en-GB')}</strong> Stripe checkouts started</li>
            <li><strong>{stats.purchases.toLocaleString('en-GB')}</strong> confirmed purchases</li>
          </ol>
        )}
        {stats && <p><strong>{stats.cardsCreated.toLocaleString('en-GB')}</strong> Send a Sin {stats.cardsCreated === 1 ? 'card' : 'cards'} created</p>}
        <p>Site opens include repeat loads. Selections and offer views count each occurrence. Players are counted once per account, guest identity or game session when they play a card.</p>
        <p>These are totals since tracking for each step began.</p>
        <p><Link href="/quotes">Browse the quote archive</Link></p>
        <Link href="/">Back to the game</Link>
      </section>
    </main>
  );
}
