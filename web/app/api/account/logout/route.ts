import { handle } from '../../../../lib/challenge-http';
import * as svc from '../../../../lib/accounts.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const POST = handle(async ({ ctx, credential }) => ({ body: await svc.logOut(ctx, credential), clearCredential: true }), { mutate: true });
