import { handle } from '../../../../lib/challenge-http';
import * as svc from '../../../../lib/accounts.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Forgotten password: username + recovery code + new password. Signs this browser in.
export const POST = handle(async ({ ctx, input }) => {
  const { issuedCredential, ...body } = await svc.resetPassword(ctx, input);
  return { body, issuedCredential };
}, { mutate: true, limit: 'login' });
