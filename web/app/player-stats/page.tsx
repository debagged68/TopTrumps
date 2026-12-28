import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { authenticatedGuest, challengeStore } from '../../lib/challenge-http';
import { attributionStats, playerStats, statsOwner } from '../../lib/player-stats.mjs';

import AttributionBreakdown from './AttributionBreakdown';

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

  const store = challengeStore();
  const [stats, attribution] = await Promise.allSettled([playerStats(store), attributionStats(store)]);

  return (
    <main className="challenge-page">
      <section className="challenge-panel">
        <h1>Player Stats</h1>
        <Link className="button-link" href="/player-stats/feedback">Quotes &amp; feedback inbox</Link>
        {stats.status === 'rejected' ? (
          <p role="status">Player stats are temporarily unavailable.</p>
        ) : (
          <ol>
            <li><strong>{stats.value.siteOpens.toLocaleString('en-GB')}</strong> site opens</li>
            <li>
              Selections
              <ul>
                <li><strong>{stats.value.computerSelected.toLocaleString('en-GB')}</strong> Challenge The Donald</li>
                <li><strong>{stats.value.rivalSelected.toLocaleString('en-GB')}</strong> Pick Your Rival</li>
                <li><strong>{stats.value.friendSelected.toLocaleString('en-GB')}</strong> Challenge a friend</li>
                <li><strong>{stats.value.sendSinSelected.toLocaleString('en-GB')}</strong> Send a Sin</li>
              </ul>
            </li>
            <li>Mini games<ul>
              <li><strong>{stats.value.miniGameStarts.toLocaleString('en-GB')}</strong> rounds started</li>
              <li><strong>{stats.value.miniGameCompletions.toLocaleString('en-GB')}</strong> rounds completed</li>
              <li><strong>{stats.value.miniGameShares.toLocaleString('en-GB')}</strong> share actions</li>
              <li><strong>{stats.value.miniGameMainClicks.toLocaleString('en-GB')}</strong> clicks through to the main game</li>
            </ul></li>
            <li><strong>{stats.value.players.toLocaleString('en-GB')}</strong> players who played a card</li>
            <li><strong>{stats.value.purchaseScreenViews.toLocaleString('en-GB')}</strong> total purchase offer views (includes earlier offer)</li>
            <li><strong>{stats.value.coffeeOfferViews.toLocaleString('en-GB')}</strong> new coffee offer views</li>
            <li><strong>{stats.value.purchaseButtonClicks.toLocaleString('en-GB')}</strong> Buy me a coffee button clicks</li>
            <li><strong>{stats.value.checkoutButtonClicks.toLocaleString('en-GB')}</strong> Pay securely button clicks</li>
            <li><strong>{stats.value.checkoutsStarted.toLocaleString('en-GB')}</strong> Stripe checkouts started</li>
            <li><strong>{stats.value.purchases.toLocaleString('en-GB')}</strong> confirmed purchases</li>
          </ol>
        )}
        {stats.status === 'fulfilled' && <p><strong>{stats.value.cardsCreated.toLocaleString('en-GB')}</strong> Send a Sin {stats.value.cardsCreated === 1 ? 'card' : 'cards'} created</p>}
        <p>Site opens include repeat loads. Selections and offer views count each occurrence. Players are counted once per account, guest identity or game session when they play a card.</p>
        <p>These are totals since tracking for each step began. Coffee offer views and both click counters start with the new offer; the total purchase offer views and checkout totals also include earlier activity.</p>
        {attribution.status === 'fulfilled' ? <AttributionBreakdown rows={attribution.value} />
          : <p role="status">The traffic breakdown is temporarily unavailable.</p>}
        <p><Link href="/quotes">Browse the quote archive</Link></p>
        <Link href="/">Back to the game</Link>
      </section>
    </main>
  );
}
