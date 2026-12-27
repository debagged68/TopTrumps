import { attributionHeaders } from './browser-attribution';

export const browserFunnelEvents = [
  'siteOpens', 'computerSelected', 'rivalSelected', 'friendSelected', 'sendSinSelected', 'purchaseScreenViews', 'coffeeOfferViews', 'purchaseButtonClicks', 'checkoutButtonClicks',
  'miniGameStarts', 'miniGameCompletions', 'miniGameShares', 'miniGameMainClicks',
] as const;

export type BrowserFunnelEvent = (typeof browserFunnelEvents)[number];

export function trackFunnel(event: BrowserFunnelEvent, game?: string) {
  void fetch('/api/player-stats/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...attributionHeaders() },
    body: JSON.stringify({ event, ...(game ? { game } : {}) }),
    keepalive: true,
  }).catch(() => {});
}
