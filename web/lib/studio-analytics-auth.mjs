import { createHash, timingSafeEqual } from 'node:crypto';

// Fingerprint of the dedicated, random 256-bit Owner Studio credential.
// This is a one-way hash, not the credential. The token lives only in the private
// Studio's server-side secret store. To revoke access, remove/replace this hash.
const STUDIO_TOKEN_SHA256 = '4b520b514c0180951650e9d090fe8cb0bfcfd0f639c27805ea149c6c69dd6609';

export function verifyStudioAnalyticsToken(authorization, fingerprint = STUDIO_TOKEN_SHA256) {
  if (typeof authorization !== 'string' || !/^Bearer [a-f0-9]{64}$/.test(authorization)) return false;
  if (typeof fingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(fingerprint)) return false;
  const received = createHash('sha256').update(authorization.slice(7), 'utf8').digest();
  const expected = Buffer.from(fingerprint, 'hex');
  return timingSafeEqual(received, expected);
}
