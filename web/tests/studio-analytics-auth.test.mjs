import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { verifyStudioAnalyticsToken } from '../lib/studio-analytics-auth.mjs';

const token = 'af'.repeat(32);
const fingerprint = createHash('sha256').update(token).digest('hex');

test('the studio credential must match its SHA-256 fingerprint', () => {
  assert.equal(verifyStudioAnalyticsToken('Bearer ' + token, fingerprint), true);
  assert.equal(verifyStudioAnalyticsToken('Bearer ' + 'ab'.repeat(32), fingerprint), false);
});

test('missing, malformed and short credentials are rejected', () => {
  for (const header of [null, undefined, '', 'Basic ' + token, 'Bearer wrong', token, 'Bearer ' + token + '0', 'Bearer ' + token.toUpperCase()]) {
    assert.equal(verifyStudioAnalyticsToken(header, fingerprint), false);
  }
  assert.equal(verifyStudioAnalyticsToken('Bearer ' + token, ''), false);
  assert.equal(verifyStudioAnalyticsToken('Bearer ' + token, 'a'.repeat(63)), false);
  assert.equal(verifyStudioAnalyticsToken('Bearer ' + token, 'z'.repeat(64)), false);
});
