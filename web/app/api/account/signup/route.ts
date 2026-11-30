import { handle } from '../../../../lib/challenge-http';
import * as svc from '../../../../lib/accounts.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const POST = handle(async ({ ctx, credential, input }) => {
  const { issuedCredential, ...body } = await svc.signUp(ctx, credential, input);
  return { body, issuedCredential };
}, { mutate: true, limit: 'login' });
