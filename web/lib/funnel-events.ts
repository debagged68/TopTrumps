import { attributionHeaders } from './browser-attribution';

export const browserFunnelEvents = [
  'siteOpens', 'computerSelected', 'rivalSelected', 'friendSelected', 'sendSinSelected', 'purchaseScreenViews', 'coffeeOfferViews', 'purchaseButtonClicks', 'checkoutButtonClicks',
] as const;

export type BrowserFunnelEvent = (typeof browserFunnelEvents)[number];

export function trackFunnel(event: BrowserFunnelEvent) {
  void fetch('/api/player-stats/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...attributionHeaders() },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => {});
}
