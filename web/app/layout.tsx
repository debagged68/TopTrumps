import type { Metadata } from 'next';
import { SITE_URL } from '../lib/site';
import { statsOwner } from '../lib/player-stats.mjs';
import FunnelTracker from './components/FunnelTracker';
import './globals.css';
import './two-card.css';
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'TrumpThatQuote.com',
  icons: { icon: '/icon.svg', apple: '/apple-icon.png' },
  description: 'Draw 2 cards. Commit your worst sin to win.',
};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{statsOwner() && <FunnelTracker />}{children}</body></html>}
