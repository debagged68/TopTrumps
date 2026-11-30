import { handle } from '../../../../lib/challenge-http';
import * as svc from '../../../../lib/accounts.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Who is signed in here and what they can play. Never creates a guest.
export const GET = handle(async ({ ctx, credential }) => ({ body: await svc.me(ctx, credential) }));
