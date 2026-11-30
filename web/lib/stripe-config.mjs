// Stripe keys. Production reads one JSON secret from Secrets Manager (TOPTRUMPS_STRIPE_SECRET_ARN)
// holding {"secretKey": "...", "webhookSecret": "..."}. Environment variables are accepted only
// outside production, for test-mode development with the Stripe CLI.
import { secretsManagerLoader } from "./challenge-secret.mjs";

export async function stripeSecrets(env = process.env) {
  if (env.NODE_ENV !== "production" && env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET)
    return { secretKey: env.STRIPE_SECRET_KEY, webhookSecret: env.STRIPE_WEBHOOK_SECRET };
  if (!env.TOPTRUMPS_STRIPE_SECRET_ARN) return null;
  const raw = await secretsManagerLoader(env, env.TOPTRUMPS_STRIPE_SECRET_ARN);
  let parsed;
  try {
    parsed = JSON.parse(raw ?? "");
  } catch {
    return null;
  }
  if (!/^(sk|rk)_(test|live)_/.test(parsed?.secretKey ?? "") || !/^whsec_/.test(parsed?.webhookSecret ?? "")) return null;
  return { secretKey: parsed.secretKey, webhookSecret: parsed.webhookSecret };
}
