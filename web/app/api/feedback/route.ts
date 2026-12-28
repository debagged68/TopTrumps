import { handle } from '../../../lib/challenge-http';
import { submitFeedback } from '../../../lib/feedback.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const POST = handle(async ({ ctx, input }) => {
  if (input.website) return { body: { error: 'Unable to send feedback.' }, status: 400 };
  return { body: await submitFeedback(ctx.store, input) };
}, { mutate: true, limit: 'feedback', allowWhenDisabled: true });
