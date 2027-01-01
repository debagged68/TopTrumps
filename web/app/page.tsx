import type { Metadata } from 'next';
import HomeGame from './HomeGame';
import { chooseQuickDealPacks } from '../lib/packs';
import { featuredGame } from '../lib/mini-games.mjs';
import { challengesEnabled } from '../lib/challenge-flag';

// Read the feature flag per request so it is not frozen into a static build.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Trump That Quote | Play the Donald Trump Quote Card Game',
  description: 'Play Trump That Quote, a satirical card game built around real Donald Trump quotes. Challenge The Donald or a friend and see whose card wins.',
  alternates: { canonical: '/' },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ home?: string }> }) {
  const showHome = (await searchParams).home === "1";
  const { slug, title, cover } = featuredGame();
  return <HomeGame challenges={challengesEnabled()} showHome={showHome} featured={{ slug, title, cover }} initialPacks={chooseQuickDealPacks()} />;
}
