// A short, typeable URL for TikTok videos when the profile cannot host a clickable link.
// The source is attributable; a particular post cannot be inferred from a shared URL.
export function GET() {
  return new Response(null, {
    status: 307,
    headers: {
      Location: '/?utm_source=tiktok&utm_medium=social&utm_campaign=tiktok-typed',
      'Cache-Control': 'no-store',
    },
  });
}
