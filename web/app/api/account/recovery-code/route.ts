import { handle } from '../../../../lib/challenge-http';
import * as svc from '../../../../lib/accounts.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// A signed-in user confirms their password and gets a new recovery code.
export const POST = handle(async ({ ctx, credential, input }) => ({ body: await svc.newRecoveryCode(ctx, credential, input) }), { mutate: true, limit: 'login' });
