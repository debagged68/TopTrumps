// Simple accounts: a username and a password, nothing else. There are deliberately no password
// rules beyond "not empty"; passwords are hashed with scrypt and never stored or logged.
//
// An account owns one guest identity (the same tt_guest identity used for challenges), and
// that guest owns the paid entitlements. Logging in on a new device issues that device a fresh
// credential for the same guest, so purchases and challenge history follow the account.
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { GameError } from "./game.mjs";
import { newGuest, hashCredential } from "./guest.mjs";
import { key, op } from "./challenge-store.mjs";
import { authenticate, ensureGuest, ACCOUNT_RETAIN_SECONDS } from "./challenge-service.mjs";
import { hasPersonAccess } from "./entitlements.mjs";
import { paymentsEnabled } from "./payments.mjs";

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 32;
const USERNAME = /^[A-Za-z0-9._-]{3,24}$/;
const DUMMY_SALT = Buffer.alloc(16, 7);

async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, KEY_LENGTH);
  return `s1$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

async function checkPassword(password, stored) {
  const [version, salt, hash] = String(stored ?? "").split("$");
  if (version !== "s1" || !salt || !hash) {
    await scryptAsync(password, DUMMY_SALT, KEY_LENGTH); // same cost whether or not the user exists
    return false;
  }
  const expected = Buffer.from(hash, "base64url");
  const actual = await scryptAsync(password, Buffer.from(salt, "base64url"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function cleanUsername(value) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!USERNAME.test(name))
    throw new GameError("Choose a username of 3 to 24 letters, numbers, dots, dashes or underscores.", 400, "username");
  return name;
}

function cleanPassword(value) {
  if (typeof value !== "string" || !value.length || value.length > 128)
    throw new GameError("Enter a password.", 400, "password");
  return value;
}

const loginFailed = () => new GameError("Wrong username or password.", 401, "login");

export async function signUp(ctx, credential, input) {
  const username = cleanUsername(input?.username);
  const password = cleanPassword(input?.password);
  const name = username.toLowerCase();
  const taken = () => new GameError("That username is taken.", 409, "username_taken");
  if (await ctx.store.get(key.account(name))) throw taken();
  const who = await ensureGuest(ctx, credential);
  // A brand-new guest must exist before the account links to it.
  if (who.ops.length && !(await ctx.store.commit(who.ops)))
    throw new GameError("Please try again.", 409, "conflict");
  if (await ctx.store.get(key.guestAccount(who.guestId)))
    throw new GameError("This browser is already signed in to an account. Log out first.", 409, "has_account");
  const saved = await ctx.store.commit([
    op.create({ ...key.account(name), username, guestId: who.guestId, passwordHash: await hashPassword(password), createdAt: ctx.now }),
    op.create({ ...key.guestAccount(who.guestId), username: name, createdAt: ctx.now }),
  ]);
  if (!saved) throw taken();
  await ctx.store.touch(key.guest(who.guestId), { accountId: name, purgeAt: ctx.now + ACCOUNT_RETAIN_SECONDS });
  return { account: { username }, issuedCredential: who.issuedCredential };
}

export async function logIn(ctx, input) {
  const name = typeof input?.username === "string" ? input.username.trim().toLowerCase() : "";
  const password = typeof input?.password === "string" ? input.password.slice(0, 128) : "";
  const account = USERNAME.test(name) ? await ctx.store.get(key.account(name)) : null;
  const ok = await checkPassword(password, account?.passwordHash);
  if (!account || !ok || !password) throw loginFailed();
  if (!(await ctx.store.get(key.guest(account.guestId)))) throw loginFailed();
  const { credential } = newGuest();
  const saved = await ctx.store.commit([
    op.create({ ...key.auth(hashCredential(credential)), guestId: account.guestId, createdAt: ctx.now, purgeAt: ctx.now + ctx.config.guestInactivitySeconds }),
  ]);
  if (!saved) throw new GameError("Please try again.", 409, "conflict");
  await ctx.store.touch(key.guest(account.guestId), { lastSeenAt: ctx.now, purgeAt: ctx.now + ACCOUNT_RETAIN_SECONDS });
  return { account: { username: account.username }, issuedCredential: credential };
}

// Ends this browser's session. The account and its purchases are untouched.
export async function logOut(ctx, credential) {
  if (credential) await ctx.store.commit([op.delete(key.auth(hashCredential(credential)))]);
  return {};
}

// What this browser may do. Packs are always yes; Person is yes only once bought.
export async function me(ctx, credential) {
  const guest = await authenticate(ctx, credential);
  const link = guest ? await ctx.store.get(key.guestAccount(guest.guestId)) : null;
  const account = link ? await ctx.store.get(key.account(link.username)) : null;
  return {
    account: account ? { username: account.username } : null,
    access: { packs: true, person: await hasPersonAccess(ctx.store, guest?.guestId) },
    payments: paymentsEnabled(),
  };
}
