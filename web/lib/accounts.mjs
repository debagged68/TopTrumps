// Simple accounts: a username and a password, nothing else. There are deliberately no password
// rules beyond "not empty"; passwords are hashed with scrypt and never stored or logged.
//
// An account owns one guest identity (the same tt_guest identity used for challenges), and
// that guest owns the paid entitlements. Logging in on a new device issues that device a fresh
// credential for the same guest, so purchases and challenge history follow the account.
import { scrypt, randomBytes, randomInt, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { GameError } from "./game.mjs";
import { newGuest, hashCredential } from "./guest.mjs";
import { key, op } from "./challenge-store.mjs";
import { authenticate, ensureGuest, ACCOUNT_RETAIN_SECONDS } from "./challenge-service.mjs";
import { freeFeatureLocked, hasPersonAccess } from "./entitlements.mjs";
import { statsOwner } from "./player-stats.mjs";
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

// Recovery code: shown once at sign-up (and whenever a new one is made). It is the only way to
// reset a forgotten password, because accounts hold no email. 20 characters from a 31-letter
// alphabet without look-alikes is about 99 bits, far beyond guessing, and only its hash is stored.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function makeRecoveryCode() {
  const chars = Array.from({ length: 20 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]);
  return chars.join("").match(/.{4}/g).join("-");
}
const normaliseCode = (value) => String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const hashCode = (value) => createHash("sha256").update(normaliseCode(value)).digest("hex");
function codeMatches(value, storedHash) {
  if (normaliseCode(value).length !== 20 || typeof storedHash !== "string") return false;
  const a = Buffer.from(hashCode(value), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const loginFailed = () => new GameError("Wrong username or password.", 401, "login");

// Password guessing is limited per username, not per server: 10 wrong tries inside 15 minutes
// lock that username for 15 minutes. The counter is a DynamoDB item, so every instance sees
// it. It applies to any well-formed username, real or not, so it never reveals who exists.
export const LOCKOUT = Object.freeze({ attempts: 10, windowSeconds: 900, lockSeconds: 900 });

async function lockedFor(ctx, k) {
  const record = await ctx.store.get(k);
  return record?.lockedUntil > ctx.now ? record.lockedUntil - ctx.now : 0;
}

async function recordFailure(ctx, k) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await ctx.store.get(k);
    const fresh = !current || ctx.now >= current.windowStart + LOCKOUT.windowSeconds;
    const failures = (fresh ? 0 : current.failures) + 1;
    const lock = failures >= LOCKOUT.attempts;
    const next = {
      ...k,
      failures: lock ? 0 : failures,
      windowStart: lock || fresh ? ctx.now : current.windowStart,
      lockedUntil: lock ? ctx.now + LOCKOUT.lockSeconds : (current?.lockedUntil ?? 0),
      version: (current?.version ?? 0) + 1,
      purgeAt: ctx.now + 86400,
    };
    // A version check makes concurrent wrong guesses count one by one, not overwrite each other.
    if (await ctx.store.commit([op.replace(next, current?.version ?? null)])) return;
  }
}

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
  const recoveryCode = makeRecoveryCode();
  const saved = await ctx.store.commit([
    op.create({ ...key.account(name), username, guestId: who.guestId, passwordHash: await hashPassword(password), recoveryHash: hashCode(recoveryCode), createdAt: ctx.now }),
    op.create({ ...key.guestAccount(who.guestId), username: name, createdAt: ctx.now }),
  ]);
  if (!saved) throw taken();
  await ctx.store.touch(key.guest(who.guestId), { accountId: name, purgeAt: ctx.now + ACCOUNT_RETAIN_SECONDS });
  return { account: { username }, recoveryCode, issuedCredential: who.issuedCredential };
}

export async function logIn(ctx, input) {
  const name = typeof input?.username === "string" ? input.username.trim().toLowerCase() : "";
  const password = typeof input?.password === "string" ? input.password.slice(0, 128) : "";
  const wellFormed = USERNAME.test(name);
  if (wellFormed) {
    const wait = await lockedFor(ctx, key.lockout(name));
    if (wait)
      throw new GameError(`Too many wrong attempts. Try again in ${Math.ceil(wait / 60)} minute${wait > 60 ? "s" : ""}.`, 429, "locked");
  }
  const account = wellFormed ? await ctx.store.get(key.account(name)) : null;
  const ok = await checkPassword(password, account?.passwordHash);
  if (!account || !ok || !password) {
    if (wellFormed) await recordFailure(ctx, key.lockout(name));
    throw loginFailed();
  }
  await ctx.store.commit([op.delete(key.lockout(name))]);
  if (!(await ctx.store.get(key.guest(account.guestId)))) throw loginFailed();
  const { credential } = newGuest();
  const saved = await ctx.store.commit([
    op.create({ ...key.auth(hashCredential(credential)), guestId: account.guestId, createdAt: ctx.now, purgeAt: ctx.now + ctx.config.guestInactivitySeconds }),
  ]);
  if (!saved) throw new GameError("Please try again.", 409, "conflict");
  await ctx.store.touch(key.guest(account.guestId), { lastSeenAt: ctx.now, purgeAt: ctx.now + ACCOUNT_RETAIN_SECONDS });
  return { account: { username: account.username }, issuedCredential: credential };
}

// Forgotten password: username + recovery code + a new password. Success signs this browser in,
// replaces the password, and issues a fresh recovery code (the old one stops working). Wrong
// codes are counted per username in their own lock, so guessing cannot lock the real login.
export async function resetPassword(ctx, input) {
  const name = typeof input?.username === "string" ? input.username.trim().toLowerCase() : "";
  const newPassword = cleanPassword(input?.newPassword);
  const wellFormed = USERNAME.test(name);
  const lockKey = key.resetLock(name);
  if (wellFormed) {
    const wait = await lockedFor(ctx, lockKey);
    if (wait)
      throw new GameError(`Too many wrong attempts. Try again in ${Math.ceil(wait / 60)} minute${wait > 60 ? "s" : ""}.`, 429, "locked");
  }
  const account = wellFormed ? await ctx.store.get(key.account(name)) : null;
  if (!account || !codeMatches(input?.recoveryCode, account.recoveryHash)) {
    if (wellFormed) await recordFailure(ctx, lockKey);
    throw new GameError("That username and recovery code do not match.", 401, "reset");
  }
  if (!(await ctx.store.get(key.guest(account.guestId))))
    throw new GameError("That username and recovery code do not match.", 401, "reset");
  const recoveryCode = makeRecoveryCode();
  await ctx.store.commit([
    op.put({ ...account, passwordHash: await hashPassword(newPassword), recoveryHash: hashCode(recoveryCode) }),
    op.delete(lockKey),
    op.delete(key.lockout(name)),
  ]);
  const { credential } = newGuest();
  const saved = await ctx.store.commit([
    op.create({ ...key.auth(hashCredential(credential)), guestId: account.guestId, createdAt: ctx.now, purgeAt: ctx.now + ctx.config.guestInactivitySeconds }),
  ]);
  if (!saved) throw new GameError("Please try again.", 409, "conflict");
  await ctx.store.touch(key.guest(account.guestId), { lastSeenAt: ctx.now, purgeAt: ctx.now + ACCOUNT_RETAIN_SECONDS });
  return { account: { username: account.username }, recoveryCode, issuedCredential: credential };
}

// A signed-in user confirms their password and gets a new recovery code. The old code stops working.
export async function newRecoveryCode(ctx, credential, input) {
  const guest = await authenticate(ctx, credential);
  const link = guest ? await ctx.store.get(key.guestAccount(guest.guestId)) : null;
  const account = link ? await ctx.store.get(key.account(link.username)) : null;
  if (!account) throw new GameError("Log in first.", 401, "login");
  const lockKey = key.lockout(link.username);
  const wait = await lockedFor(ctx, lockKey);
  if (wait) throw new GameError(`Too many wrong attempts. Try again in ${Math.ceil(wait / 60)} minute${wait > 60 ? "s" : ""}.`, 429, "locked");
  const password = typeof input?.password === "string" ? input.password.slice(0, 128) : "";
  if (!password || !(await checkPassword(password, account.passwordHash))) {
    await recordFailure(ctx, lockKey);
    throw new GameError("Wrong password.", 401, "login");
  }
  const recoveryCode = makeRecoveryCode();
  await ctx.store.commit([op.put({ ...account, recoveryHash: hashCode(recoveryCode) })]);
  return { recoveryCode };
}

// Ends this browser's session. The account and its purchases are untouched.
export async function logOut(ctx, credential) {
  if (credential) await ctx.store.commit([op.delete(key.auth(hashCredential(credential)))]);
  return {};
}

// What this browser may do after account and entitlement checks.
export async function me(ctx, credential) {
  const guest = await authenticate(ctx, credential);
  const link = guest ? await ctx.store.get(key.guestAccount(guest.guestId)) : null;
  const account = link ? await ctx.store.get(key.account(link.username)) : null;
  const person = await hasPersonAccess(ctx.store, guest?.guestId);
  const [friendLocked, rivalLocked] = person ? [false, false] : await Promise.all([
    freeFeatureLocked(ctx.store, guest?.guestId, "friend"),
    freeFeatureLocked(ctx.store, guest?.guestId, "rival"),
  ]);
  return {
    account: account ? { username: account.username } : null,
    access: { packs: true, person },
    payments: paymentsEnabled(),
    ...((friendLocked || rivalLocked) ? { freeUses: { friendLocked, rivalLocked } } : {}),
    ...(account && link?.username === statsOwner() ? { owner: true } : {}),
  };
}
