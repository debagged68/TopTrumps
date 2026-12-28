import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../lib/challenge-store.mjs';
import { submitFeedback, feedbackPage } from '../lib/feedback.mjs';

test('public feedback is saved for owner review, not in the quote deck', async () => {
  const store = memoryStore();
  const sent = await submitFeedback(store, { category: 'quote', message: 'A funny quote and context', source: 'https://example.org' }, 1798450000000);
  assert.deepEqual(sent, { received: true });
  const inbox = await feedbackPage(store);
  assert.equal(inbox.items.length, 1);
  assert.equal(inbox.items[0].message, 'A funny quote and context');
  assert.equal(inbox.items[0].source, 'https://example.org');
  assert.equal(inbox.items[0].pk, 'FEEDBACK');
});
test('feedback rejects empty messages, bogus categories, overlong messages and unsafe links', async () => {
  const store = memoryStore();
  for (const input of [
    {category:'other',message:'a suggestion'},
    {category:'feedback',message:' '},
    {category:'idea',message:'x'.repeat(1001)},
    {category:'quote',message:'a quote',source:'javascript:alert(1)'},
  ]) await assert.rejects(() => submitFeedback(store,input));
  assert.equal((await feedbackPage(store)).items.length,0);
});
test('feedback order and paging retain every entry', async () => {
  const store = memoryStore();
  for (let i=0;i<35;i++) await submitFeedback(store,{category:'idea',message:'Idea '+i},1798450000000+i);
  const first=await feedbackPage(store), second=await feedbackPage(store,first.next);
  assert.equal(first.items.length,30);
  assert.equal(first.items[0].message,'Idea 34');
  assert.equal(second.items.length,5);
  assert.equal(second.items[4].message,'Idea 0');
  assert.equal(second.next,null);
});
