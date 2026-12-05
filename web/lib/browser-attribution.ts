import { campaignKey, referralSource, sourceKey } from './attribution.mjs';

const key = 'toptrumps-attribution-v1';
type Attribution = { source: string; campaign: string };
let previous: Attribution | undefined;

export function attributionHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  if (!previous) {
    const params = new URLSearchParams(window.location.search);
    const tagged = params.get('utm_source');
    const campaign = campaignKey(params.get('utm_campaign'));
    const referral = referralSource(document.referrer);
    let stored: string | null = null;
    try { stored = sessionStorage.getItem(key); } catch {}
    const [storedSource, storedCampaign] = stored?.split(':', 2) ?? [];
    previous = tagged || campaign || referral
      ? { source: sourceKey(tagged, referral ?? 'direct'), campaign }
      : { source: sourceKey(storedSource), campaign: campaignKey(storedCampaign) };
    try { sessionStorage.setItem(key, `${previous.source}:${previous.campaign}`); } catch {}
  }
  return { 'x-tt-source': previous.source, 'x-tt-campaign': previous.campaign };
}
