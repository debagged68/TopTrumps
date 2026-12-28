import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { authenticatedGuest, challengeStore } from '../../../lib/challenge-http';
import { statsOwner } from '../../../lib/player-stats.mjs';
import { feedbackPage } from '../../../lib/feedback.mjs';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Feedback inbox | TrumpThatQuote.com', robots: { index: false, follow: false } };
export default async function Inbox({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const owner = statsOwner();
  if (!owner) notFound();
  const guest = await authenticatedGuest((await headers()).get('cookie'));
  if (guest?.accountId !== owner) notFound();
  const { before } = await searchParams;
  let data: { items: { sk: string; category: string; createdAt: number; message: string; source?: string }[]; next: string | null } | null;
  try { data = await feedbackPage(challengeStore(), before); } catch { data = null; }
  return <main className="challenge-page"><section className="challenge-panel feedback-inbox">
    <h1>Feedback inbox</h1><Link href="/player-stats">Back to Player Stats</Link>
    {data === null ? <p>Feedback is temporarily unavailable.</p> : data.items.length === 0 ? <p>No feedback on this page yet.</p> : data.items.map(item =>
      <article key={item.sk}><h2>{item.category === 'quote' ? 'Quote suggestion' : item.category === 'idea' ? 'New idea' : 'Game feedback'}</h2>
        <small>{new Date(item.createdAt).toLocaleString('en-GB', { timeZone: 'Europe/London' })}</small>
        <p>{item.message}</p>{item.source && <p>Suggested source: {item.source}</p>}
      </article>)}
    {data?.next && <Link className="button-link" href={'/player-stats/feedback?before=' + encodeURIComponent(data.next)}>Older feedback</Link>}
  </section></main>;
}
