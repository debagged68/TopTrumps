import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { authenticatedGuest } from './challenge-http';
import { statsOwner } from './player-stats.mjs';

export async function requireSiteOwner() {
  const owner = statsOwner();
  if (!owner) notFound();
  const guest = await authenticatedGuest((await headers()).get('cookie'));
  if (guest?.accountId !== owner) notFound();
}
