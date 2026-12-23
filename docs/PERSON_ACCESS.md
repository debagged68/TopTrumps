# Unlock Every Character (paid) and accounts

Unlock Every Character is a one-off £3.50 purchase (internal entitlement remains `person`). It lets a player fill either of their two card slots with a person (a speaker, from any pack) as well as a pack. The rules stay the same: two slots, one card from each, and the same source twice needs at least four cards.

Further paid options can be added later as new entitlements beside `person`.

## Who gets what

| Flag | Value |
|---|---|
| Pack | Always YES |
| Person | YES once the account has bought Person access |

- Access belongs to the account that bought it. A friend in a challenge picks by pack unless their own account has Person access.
- The server enforces this on every deal: solo play, a new challenge, and the recipient's hand. The browser only shows it.

## Accounts

- Username (3 to 24 letters, numbers, `.`, `-` or `_`, not case sensitive) and a password. There are no password rules beyond "not empty".
- Passwords are stored only as an scrypt hash.
- An account owns one guest identity, the same one friend challenges use. Logging in on a new device gives that device a fresh session for the same account, so purchases and challenge history follow the user.
- Account guests do not expire after 30 days of inactivity; they are kept for ten years.
- Log out ends the session on that browser only.
- Login lockout: 10 wrong passwords within 15 minutes lock that username for 15 minutes. The counter is stored in DynamoDB, so it holds across every server. It applies to unknown usernames too, so it does not reveal which usernames exist.
- Password reset uses a recovery code, because accounts hold no email. Each account gets a code like `ABCD-EFGH-JKLM-NPQR-STUV` at sign-up, shown once. With the username, the code and a new password, the user can reset and is signed in. A fresh code replaces the used one.
- A signed-in user can make a new code by confirming their password, for example if they lose theirs. Accounts made before codes existed should do this.
- Only a hash of the code is stored. Wrong codes have their own lockout (10 tries in 15 minutes), separate from the login lockout.
- Anyone who loses both the password and the code cannot recover the account in the app. You can still check the Stripe receipt and grant access by hand.

## Storage (ChallengeTable, DynamoDB)

| pk | sk | Holds |
|---|---|---|
| `ACCT#<username>` | `META` | username, guest id, password hash, recovery code hash |
| `GUEST#<id>` | `ACCOUNT` | link back to the account |
| `GUEST#<id>` | `ENT#person` | Person access, with the Stripe session that paid for it |
| `PAY#<stripe session id>` | `META` | one record per payment, so a repeated webhook cannot grant twice |
| `ACCT#<username>` | `LOCK` | failed-login counter; removed after a correct login, expires after a day |
| `ACCT#<username>` | `RESETLOCK` | failed recovery-code counter, kept separate from the login lock |

## Payment flow

1. The player sees **Buy me a coffee — £3.50**, then signs in or creates an account, consents to immediate access and presses **Pay £3.50 securely**.
2. `POST /api/payments/checkout` creates a Stripe Checkout session for £3.50, named "Unlock Every Character", tagged with the player's guest id. The player pays on Stripe's page.
3. Stripe calls `POST /api/payments/webhook`. The server checks Stripe's signature, the amount (350 pence, GBP) and that the payment is paid, then writes `ENT#person`.
4. Stripe sends the player back to `/packs`, which waits until the server confirms access. Returning to the page is never treated as proof of payment.

Money goes to the bank account set in the Stripe dashboard. It is not stored in this app, the repo or AWS.

## Setup

1. **Stripe:** create the account, add your bank account under payouts, and complete business verification.
2. **Webhook:** in Stripe, add an endpoint `https://<your site>/api/payments/webhook` for the event `checkout.session.completed`. Note its signing secret (`whsec_...`).
3. **AWS:** update the stack with `infra/toptrumps-state.yaml`. It adds `StripeSecret` and lets the compute role read it.
4. **Secret:** in Secrets Manager, set `StripeSecret` to `{"secretKey":"sk_live_...","webhookSecret":"whsec_..."}`. Use `sk_test_...` first.
5. **Amplify env vars:** `TOPTRUMPS_PAYMENTS=1` and `TOPTRUMPS_STRIPE_SECRET_ARN=<StripeSecretArn output>`. Challenges must already be on (`TOPTRUMPS_CHALLENGES=1`).
6. **Test mode:** buy with Stripe's test card `4242 4242 4242 4242`, check the Person flag turns YES, then switch to live keys.

Local testing: run with `TOPTRUMPS_LOCAL_STATE=1 TOPTRUMPS_CHALLENGES=1 TOPTRUMPS_PAYMENTS=1`, set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`, and forward webhooks with `stripe listen --forward-to localhost:3123/api/payments/webhook`.

## Before going live

- UK consumer rules for digital content: the buyer must tick "I want access to all characters to start straight away, and I understand I lose my 14-day right to cancel once it starts." before Buy works. The server also refuses checkout without it, and the agreement is recorded on the Stripe payment as `metadata.consent`.
- Refunds are handled in the Stripe dashboard. A refund does not yet remove access automatically.

## Purchase funnel
The existing total purchase-offer counter is retained. Starting with the coffee offer, `coffeeOfferViews` records the eligible offer being shown (once per visit to the offer panel), `purchaseButtonClicks` records clicks on the coffee CTA, and `checkoutButtonClicks` records an enabled Pay securely click. Stripe checkout starts and confirmed purchases remain measured server-side. The coffee counters begin at this release, not at the start of historic tracking.
