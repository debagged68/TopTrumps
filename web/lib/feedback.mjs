import { randomUUID } from 'node:crypto';
import { op } from './challenge-store.mjs';
import { GameError } from './game.mjs';

export const feedbackCategories = ['quote', 'idea', 'feedback'];
export async function submitFeedback(store, input, now = Date.now()) {
  const category = input.category;
  const message = typeof input.message === 'string' ? input.message.trim() : '';
  const source = typeof input.source === 'string' ? input.source.trim() : '';
  if (!feedbackCategories.includes(category) || message.length < 3 || message.length > 1000)
    throw new GameError('Choose a category and enter 3–1,000 characters.', 400);
  if (source) {
    let url;
    try { url = new URL(source); } catch { throw new GameError('Enter a valid source link or leave it blank.', 400); }
    if (!['https:', 'http:'].includes(url.protocol) || source.length > 400)
      throw new GameError('Enter a valid source link or leave it blank.', 400);
  }
  const item = { pk: 'FEEDBACK', sk: 'ENTRY#' + String(now).padStart(13, '0') + '#' + randomUUID(),
    category, message, source, createdAt: now };
  if (!await store.commit([op.create(item)])) throw new Error('Feedback could not be stored.');
  return { received: true };
}

export async function feedbackPage(store, before) {
  const cursor = typeof before === 'string' && /^ENTRY#[0-9]{13}#[0-9a-f-]{36}$/.test(before) ? before : undefined;
  const rows = await store.query('FEEDBACK', 'ENTRY#', 31, cursor);
  return { items: rows.slice(0, 30), next: rows.length > 30 ? rows[29].sk : null };
}
