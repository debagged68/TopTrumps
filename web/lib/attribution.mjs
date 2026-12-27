export const sources = {
  direct: 'Direct / unknown', x: 'X', facebook: 'Facebook', google: 'Google',
  bing: 'Bing', chatgpt: 'ChatGPT', youtube: 'YouTube', instagram: 'Instagram',
  whatsapp: 'WhatsApp', tiktok: 'TikTok', reddit: 'Reddit', other: 'Other referral',
};

const aliases = new Map([
  ['twitter', 'x'], ['t.co', 'x'], ['fb', 'facebook'], ['ig', 'instagram'],
  ['openai', 'chatgpt'], ['chatgpt.com', 'chatgpt'], ['yt', 'youtube'],
]);

export function sourceKey(value, fallback = 'direct') {
  const source = String(value ?? '').trim().toLowerCase();
  if (!source) return fallback;
  return aliases.get(source) ?? (Object.hasOwn(sources, source) ? source : 'other');
}

export function campaignKey(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,39}$/i.test(value)
    ? value.toLowerCase()
    : '';
}

export function referralSource(referrer) {
  let host;
  try { host = new URL(referrer).hostname.toLowerCase(); } catch { return null; }
  if (host === 'trumpthatquote.com' || host === 'www.trumpthatquote.com' || host === 'checkout.stripe.com') return null;
  if (host === 't.co') return 'x';
  if (/^(?:[a-z0-9-]+\.)*google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host)) return 'google';
  for (const [domain, source] of [
    ['x.com', 'x'], ['twitter.com', 'x'], ['facebook.com', 'facebook'],
    ['bing.com', 'bing'], ['chatgpt.com', 'chatgpt'], ['youtube.com', 'youtube'],
    ['youtu.be', 'youtube'], ['instagram.com', 'instagram'], ['whatsapp.com', 'whatsapp'],
    ['wa.me', 'whatsapp'], ['tiktok.com', 'tiktok'], ['reddit.com', 'reddit'],
  ]) {
    if (host === domain || host.endsWith('.' + domain)) return source;
  }
  return 'other';
}

export function requestAttribution(headers) {
  return {
    source: sourceKey(headers.get('x-tt-source')),
    campaign: campaignKey(headers.get('x-tt-campaign')),
  };
}
