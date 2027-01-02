import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deal,commit,reveal,view,GameError,selectWeighted,drawHand,hiddenFront } from '../lib/game.mjs';
import { transact } from '../lib/service.mjs';
const dataset=JSON.parse(readFileSync(new URL('../data/donald.json',import.meta.url)));
function memory(){const records=new Map();return {async read(id){return structuredClone(records.get(id)||null)},async compareAndSet(record,version){if((records.get(record.id)?.version??null)!==version)return false;records.set(record.id,structuredClone(record));return true;}}}
test('both modes pin distinct eligible cards, own scores visible, house data absent until reveal',()=>{
for(const mode of ['first','second'])for(let i=0;i<100;i++){
 const r=deal(dataset,mode),v=view(r);assert.equal(r.cards.length,2);assert.equal(new Set([...r.cards.map(c=>c.id),r.opponent.id]).size,3);assert(r.cards.every(c=>dataset.cards.find(x=>x.id===c.id).status==='candidate'));
 assert(!('opponent'in v));if(mode==='first')assert(!('opponentFront'in v));else assert.equal(v.opponentFront.front,r.opponent.front);assert(!('result'in v));assert(!('lockedCategory'in v));assert(v.cards.every(c=>Object.keys(c.scores).length===6));
 assert(!('hints' in v));
 const committed=commit(r,r.cards[0].id,'Pride');assert.equal(committed.result.category,mode==='second'?r.lockedCategory:'Pride');assert(!('opponent'in view(committed)));assert(!('result'in view(committed)));assert.equal(view(committed).opponentFront.front,r.opponent.front);assert(!('scores' in view(committed).opponentFront));assert(!('lockedCategory' in view(committed)));assert.equal(view(committed).committed,true);
 const result=view(reveal(committed));assert(result.done);assert(result.opponent);assert.equal(result.result.outcome,result.result.yours>result.result.theirs?'You win':result.result.yours<result.result.theirs?'Computer wins':'Draw');
 assert.deepEqual(commit(committed,r.cards[0].id,'Wrath'),committed);
}});
test('invalid choices and early reveal are rejected',()=>{const r=deal(dataset,'first');assert.throws(()=>commit(r,r.opponent.id,'Pride'));assert.throws(()=>commit(r,r.cards[0].id,'Unknown'));assert.throws(()=>reveal(r));assert.throws(()=>deal(dataset,'bad'));});
test('equal scores draw, computer chooses canonical first sin on a tie',()=>{const d=structuredClone(dataset);d.cards=d.cards.slice(0,4).map((c,i)=>({...c,id:'westminster-t'+i,packId:'westminster',status:'candidate',scores:Object.fromEntries(d.categories.map(x=>[x.name,50]))}));const r=deal(d,'second',()=>0,['westminster','westminster']);assert.equal(r.lockedCategory,'Pride');assert.equal(commit(r,r.cards[0].id,'Wrath').result.outcome,'Draw');});
test('snapshot scores survive later editorial mutations',()=>{const d=structuredClone(dataset),r=deal(d,'first',()=>0),score=r.cards[0].scores.Pride;d.cards.forEach(c=>c.scores.Pride=1);assert.equal(commit(r,r.cards[0].id,'Pride').result.yours,Math.max(0,score-5));});
test('concurrent initial deals, plays and reveal are idempotent',async()=>{const store=memory(),id='session',now=1000;const deals=await Promise.all(Array.from({length:10},()=>transact(store,dataset,id,{action:'deal',mode:'first'},now)));for(const d of deals)assert.deepEqual(d,deals[0]);const plays=await Promise.all([transact(store,dataset,id,{action:'play',card:deals[0].cards[0].id,category:'Pride'},now),transact(store,dataset,id,{action:'play',card:deals[0].cards[0].id,category:'Wrath'},now)]);assert.deepEqual(plays[0],plays[1]);const revealed=await Promise.all([transact(store,dataset,id,{action:'reveal'},now),transact(store,dataset,id,{action:'reveal'},now)]);assert.deepEqual(revealed[0],revealed[1]);});
test('expired rounds cannot be committed; new deal replaces expired record',async()=>{const store=memory();const d=await transact(store,dataset,'expiry',{action:'deal',mode:'first'},1000);await assert.rejects(transact(store,dataset,'expiry',{action:'play',card:d.cards[0].id,category:'Pride'},1000+86401),/expired/);const next=await transact(store,dataset,'expiry',{action:'deal',mode:'second'},1000+86401);assert.equal(next.mode,'second');});
test('unknown actions do not resolve a round',async()=>{await assert.rejects(transact(memory(),dataset,'id',{action:'oops'}),/Unknown/);});

test('cancel expires a saved round, is idempotent and permits a different new deal',async()=>{
 const store=memory(),id='cancel';
 await transact(store,dataset,id,{action:'deal',mode:'first'},1000);
 const results=await Promise.all([transact(store,dataset,id,{action:'cancel'},1001),transact(store,dataset,id,{action:'cancel'},1001)]);
 assert.deepEqual(results,[null,null]);assert.equal((await store.read(id)).roundExpiresAt,1001);assert((await store.read(id)).expiresAt>1001);
 await assert.rejects(transact(store,dataset,id,{action:'play',card:'ignored',category:'Pride'},1002),/expired/);
 const next=await transact(store,dataset,id,{action:'deal',mode:'second'},1003);
 assert.equal(next.mode,'second');assert.equal(next.cards.length,2);
});

test('Deal second keeps its locked sin across restore, misleading client category and manual reveal',async()=>{const store=memory();const initial=await transact(store,dataset,'second-lock',{action:'deal',mode:'second'},1000);const saved=await store.read('second-lock');const locked=saved.round.lockedCategory;assert(!('hints' in initial));assert(initial.opponentFront);const other=initial.categories.find(x=>x!==locked);const committed=await transact(store,dataset,'second-lock',{action:'play',card:initial.cards[0].id,category:other},1000);assert(!('result'in committed));const restored=view((await store.read('second-lock')).round);assert.deepEqual(restored.opponentFront,initial.opponentFront);const result=await transact(store,dataset,'second-lock',{action:'reveal'},1000);assert.equal(result.result.category,locked);assert.equal(result.result.category,locked);});

test('every player gets two distinct cards and keeps both deal modes and manual reveal',async()=>{for(const mode of ['first','second']){const store=memory(),id='mobile-'+mode;const dealt=await transact(store,dataset,id,{action:'deal',mode},1000);assert.equal(dealt.cards.length,2);const record=await store.read(id);assert.notEqual(record.round.opponent.id,dealt.cards[0].id);const played=await transact(store,dataset,id,{action:'play',card:dealt.cards[0].id,category:'Pride'},1000);assert(played.committed);assert.equal(played.cards.length,2);assert(!('result'in played));const result=await transact(store,dataset,id,{action:'reveal'},1000);assert(result.done);assert.equal(result.result.category,mode==='first'?'Pride':record.round.lockedCategory);}});


test('a replayed round gets a fresh 24h window, not the previous expiry',async()=>{
 const store=memory(),id='fresh';const d=await transact(store,dataset,id,{action:'deal',mode:'first'},1000);
 await transact(store,dataset,id,{action:'play',card:d.cards[0].id,category:'Pride'},1000);await transact(store,dataset,id,{action:'reveal'},1000);
 const late=1000+86399;await transact(store,dataset,id,{action:'deal',mode:'first'},late);
 assert.equal((await store.read(id)).expiresAt,late+86400);
 const again=await transact(store,dataset,id,{action:'play',card:(await store.read(id)).round.cards[0].id,category:'Pride'},late+60);
 assert(again.committed);
});
test('invalid bodies and rule violations raise GameError, not server faults',async()=>{
 for(const bad of [null,'x',[],42])await assert.rejects(transact(memory(),dataset,'id',bad),e=>e instanceof GameError&&e.status===400);
 await assert.rejects(transact(memory(),dataset,'id',{action:'deal',mode:'bad'}),e=>e instanceof GameError);
});

test('recency weights reduce repeat odds while every card remains selectable',()=>{
 const recent=Array.from({length:24},(_,i)=>'r'+i);
 const candidates=[{id:'r0'},{id:'r8'},{id:'r16'},{id:'new'}];
 const counts=Object.fromEntries(candidates.map(c=>[c.id,0]));
 for(let ticket=0;ticket<45;ticket++)counts[selectWeighted(candidates,recent,()=>ticket).id]++;
 assert.deepEqual(counts,{r0:1,r8:4,r16:8,new:32});
 const tiny={...dataset,cards:dataset.cards.filter(c=>c.status==='candidate').slice(0,2)};
 const hand=drawHand(tiny,['donald','donald'],()=>0,[],tiny.cards.map(c=>c.id));
 assert.equal(new Set(hand.map(c=>c.id)).size,2);
});
test('computer draw piles survive retries, reloads, cancellation and pack switches', async () => {
  const game = JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url)));
  const store = memory();
  const id = 'draw-cycle';
  const play = {action: 'deal', mode: 'donald', packs: ['donald', 'westminster']};
  const first = await transact(store, game, id, play, 1000);
  const before = (await store.read(id)).drawnByPack;
  assert.equal(before.donald.length, 2);
  assert.equal(before.westminster.length, 1);
  assert.deepEqual(await transact(store, game, id, play, 1001), first);
  assert.deepEqual((await store.read(id)).drawnByPack, before);
  await transact(store, game, id, {action: 'cancel'}, 1002);
  assert.deepEqual((await store.read(id)).drawnByPack, before);
  await transact(store, game, id, {...play, packs: ['donald', 'unreality-tv']}, 1003);
  const saved = await store.read(id);
  assert.equal(new Set(saved.drawnByPack.donald).size, 4);
  assert.deepEqual(saved.drawnByPack.westminster, before.westminster);
  assert.equal(saved.drawnByPack['unreality-tv'].length, 1);
  assert(!('drawnByPack' in view(saved.round)));
});

test('each pack cycles through every card before refilling without round duplicates', () => {
  const game = JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url)));
  const drawn = {};
  const sequences = {donald: [], westminster: []};
  for (let i = 0; i < 50; i++) {
    const round = deal(game, 'donald', () => 0, ['donald', 'westminster'], drawn);
    const [yours, westminster] = round.cards;
    assert.equal(new Set([yours.id, westminster.id, round.opponent.id]).size, 3);
    sequences.donald.push(yours.id, round.opponent.id);
    sequences.westminster.push(westminster.id);
  }
  for (const [pack, sequence] of Object.entries(sequences)) {
    const size = game.cards.filter(c => (c.packId ?? 'donald') === pack && c.status === 'candidate').length;
    for (let start = 0; start + size <= sequence.length; start += size)
      assert.equal(new Set(sequence.slice(start, start + size)).size, size, pack);
  }

  const donald = game.cards.filter(c => !c.packId && c.status === 'candidate').map(c => c.id);
  const cycleBoundary = {donald: donald.slice(0, -1)};
  const round = deal(game, 'donald', () => 0, ['donald', 'westminster'], cycleBoundary);
  assert.equal(round.cards[0].id, donald.at(-1));
  assert.notEqual(round.opponent.id, round.cards[0].id);
  assert.deepEqual(cycleBoundary.donald, [round.opponent.id]);
});

test('Un-Reality TV can fill either or both pack slots and complete a computer round', () => {
  const game = JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url)));
  for (const packs of [['donald', 'unreality-tv'], ['unreality-tv', 'unreality-tv']]) {
    for (const mode of ['first', 'second']) {
      const round = deal(game, mode, () => 0, packs);
      assert.deepEqual(round.cards.map(card => card.id.startsWith('unreality-tv-')),
        packs.map(pack => pack === 'unreality-tv'));
      assert.equal(new Set([...round.cards.map(card => card.id), round.opponent.id]).size, 3);
      const tv = round.cards[1];
      assert(tv.context);
      assert.equal(Object.keys(tv.scores).length, 6);
      const played = reveal(commit(round, tv.id, 'Stupidity'));
      assert(Number.isInteger(played.result.yours));
      assert(Number.isInteger(played.result.theirs));
    }
  }
  const cabbageCard = game.cards.find(card => card.id === 'unreality-tv-22');
  assert.equal(cabbageCard?.front, 'Cabbage is a bit more colder.');
  assert.equal(cabbageCard.status, 'candidate');
  const essexCard = game.cards.find(card => card.id === 'unreality-tv-23');
  assert.equal(essexCard?.front, 'Is Essex a continent?');
  assert.equal(essexCard.status, 'candidate');
  const railroadCard = game.cards.find(card => card.id === 'unreality-tv-25');
  assert.equal(railroadCard?.status, 'candidate');
  assert.match(railroadCard.context, /actual train ran underground/);
  assert(!game.cards.some(card => card.id === 'unreality-tv-24'));
});

test('Challenge The Donald deals one Donald opponent and returns both score sets immediately', async () => {
  const game = JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url)));
  const packChoices = [
    ['donald', 'donald'],
    ['donald', 'unreality-tv'],
    ['donald', 'westminster'],
    ['unreality-tv', 'unreality-tv'],
    ['westminster', 'unreality-tv'],
    ['westminster', 'westminster'],
  ];
  assert.deepEqual(
    game.cards.filter(card => card.packId === 'westminster').map(card => card.n),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25],
  );
  assert.deepEqual(
    game.cards.filter(card => !card.packId && [41, 42, 48, 49, 50, 51, 52, 53].includes(card.n)).map(card => card.n),
    [41, 42, 48, 49, 50, 51, 52, 53],
  );
  for (const packs of packChoices) {
    const store = memory();
    const id = 'donald-solo';
    const hand = await transact(store, game, id, { action: 'deal', mode: 'donald', packs });
    const { round, drawnByPack } = await store.read(id);
    assert(hand.cards.every((card, index) => (game.cards.find(entry => entry.id === card.id)?.packId ?? 'donald') === packs[index]));
    assert(hand.opponentFront.id.startsWith('donald-'));
    assert.equal(new Set([...hand.cards.map(card => card.id), hand.opponentFront.id]).size, 3);
    assert.equal(Object.values(drawnByPack).flat().length, 3);
    assert(!('scores' in hand.opponentFront));
    assert(!('lockedCategory' in hand));
    assert(!('result' in hand));
    const play = { action: 'play', card: hand.cards[0].id };
    const result = await transact(store, game, id, play);
    assert(result.done);
    assert.equal(result.result.category, round.lockedCategory);
    assert.equal(result.opponent.id, hand.opponentFront.id);
    assert.equal(Object.keys(result.played.scores).length, 6);
    assert.equal(Object.keys(result.opponent.scores).length, 6);
    assert.deepEqual(await transact(store, game, id, play), result);
  }
});

test('only editorially approved front context is shown before reveal', () => {
  const game = JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url)));
  // Give every card context, so whichever card the computer draws must have it stripped.
  const all = { ...game, cards: game.cards.map(c => ({ ...c, context: c.context ?? 'Explains the scores.' })) };
  for (const mode of ['donald', 'second', 'first']) {
    for (const ticket of [0, 3]) {
      const round = deal(all, mode, n => Math.min(ticket, n - 1), ['donald', 'westminster']);
      const before = view(round);
      const expected = round.opponent.contextOnFront ? round.opponent.context : undefined;
      if (before.opponentFront) assert.equal(before.opponentFront.context, expected);
      const played = commit(round, round.cards[0].id, mode === 'first' ? 'Pride' : undefined);
      assert.equal(view(played).opponentFront.context, expected);
      const after = view(reveal(played));
      assert.equal(after.opponent.context, round.opponent.context, `${mode}: context returns on reveal`);
      assert(after.cards.every(c => 'context' in c), 'your own cards keep their context');
    }
  }
});

// ---- Dealer advantage: Donald Deck cards lose 5 points on the sin played ----
import { DEALER_ADVANTAGE, hasDealerAdvantage, PACKS, cardArtwork, PRESIDENT_PORTRAIT } from '../lib/packs.mjs';
const full = JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url)));

test('Donald is one selectable pack and person with 54 playable cards', () => {
  const team = JSON.parse(readFileSync(new URL('../data/team.json', import.meta.url)));
  const donald = full.cards.filter(c => c.status === 'candidate' && !c.packId);
  assert.equal(PACKS.filter(pack => pack.id.startsWith('donald')).length, 1);
  assert.equal(donald.length, 54);
  assert.deepEqual(team.filter(person => /donald/i.test(person.name)).map(({ name, playableCount }) =>
    [name, playableCount]), [['Donald Trump', 54]]);
  assert(donald.every(card => hasDealerAdvantage(card)));
  assert.equal(team.find(person => person.name === "Donald Trump").portrait, "/portraits/donald-trump.webp");
  for (const id of ["donald-36", "donald-44", "donald-53", "donald-54", "donald-55"]) {
    assert.equal(cardArtwork(id, "Donald Trump").src, PRESIDENT_PORTRAIT);
  }
  assert.equal(cardArtwork("donald-04", "Donald Trump").src, "/portraits/donald-trump.webp");
  assert(full.cards.filter(card => card.packId).every(card => !hasDealerAdvantage(card)));
  const oldSelection = deal(full, 'donald', () => 0, ['donald-extended', 'donald']);
  assert(oldSelection.cards.every(card => card.id.startsWith('donald-')));
  assert.equal(new Set(oldSelection.cards.map(card => card.id)).size, 2);
});

test('a Donald Deck card loses 5 points on the sin played, which can flip the result', () => {
  const donaldCard = full.cards.find(c => c.status === 'candidate' && !c.packId);
  const sin = full.categories[0].name;
  const base = deal(full, 'donald', () => 0, ['donald', 'donald']);
  const mine = { ...donaldCard, scores: { ...donaldCard.scores, [sin]: 60 } };
  const round = { ...base, mode: 'second', lockedCategory: sin, cards: [mine, base.cards[1]], opponent: { ...base.opponent, scores: { ...base.opponent.scores, [sin]: 58 } } };
  const played = commit(round, mine.id);
  assert.equal(played.result.rawYours, 60);
  assert.equal(played.result.penalty, 5);
  assert.equal(played.result.yours, 55);
  assert.equal(played.result.theirs, 58);
  assert.equal(played.result.outcome, 'Computer wins', '60 would have beaten 58, but 55 does not');
});

test('new Donald rounds apply the handicap to former President cards and existing deals keep their rules', () => {
  const base = deal(full, 'donald', () => 0, ['donald', 'donald']);
  const sin = full.categories[0].name;
  const card = full.cards.find(card => card.id === 'donald-41');
  const round = { ...base, mode: 'second', lockedCategory: sin, cards: [card, base.cards[1]] };
  assert.equal(commit(round, card.id).result.yours, Math.max(0, card.scores[sin] - DEALER_ADVANTAGE));
  assert.equal(commit({ ...round, rulesVersion: '3.3' }, card.id).result.yours, card.scores[sin]);

  const mixed = deal(full, 'donald', () => 0, ['donald', 'westminster']);
  const other = mixed.cards[1];
  const result = commit({ ...mixed, mode: 'second', lockedCategory: sin }, other.id).result;
  assert.equal(result.yours, other.scores[sin]);
  assert(!('penalty' in result));
});

test('the penalty never takes a score below zero and a tie after it is a draw', () => {
  const donaldCard = full.cards.find(c => c.status === 'candidate' && !c.packId);
  const sin = full.categories[0].name;
  const low = { ...deal(full, 'donald', () => 0, ['donald', 'donald']), mode: 'second', lockedCategory: sin };
  const lowCard = { ...donaldCard, scores: { ...donaldCard.scores, [sin]: 3 } };
  const r1 = commit({ ...low, cards: [lowCard, low.cards[1]], opponent: { ...low.opponent, scores: { ...low.opponent.scores, [sin]: 0 } } }, lowCard.id);
  assert.equal(r1.result.yours, 0);
  const tieCard = { ...donaldCard, scores: { ...donaldCard.scores, [sin]: 55 } };
  const r2 = commit({ ...low, cards: [tieCard, low.cards[1]], opponent: { ...low.opponent, scores: { ...low.opponent.scores, [sin]: 50 } } }, tieCard.id);
  assert.equal(r2.result.yours, 50);
  assert.equal(r2.result.outcome, 'Draw');
});

test('the handicap shows in the revealed solo result but friend challenges are scored raw', async () => {
  const { resolve } = await import('../lib/challenge-rules.mjs');
  const donaldCard = full.cards.find(c => c.status === 'candidate' && !c.packId);
  const sin = full.categories[0].name;
  const a = { ...donaldCard, scores: { ...donaldCard.scores, [sin]: 60 } };
  const b = { ...a, id: 'x', scores: { ...a.scores, [sin]: 58 } };
  assert.equal(resolve(a, b, sin).senderScore, 60, 'challenges ignore the dealer advantage');
});


test('a named rival is the opponent and a free matchup is used only after a valid play', async () => {
  const game = JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url)));
  const store = memory();
  const used = [];
  const options = {
    rival: 'person:boris-johnson',
    prepareRival: async () => 'guest-id',
    authorizeRivalPlay: async (guestId, roundId) => used.push([guestId, roundId]),
  };
  const dealt = await transact(store, game, 'trial', { action: 'deal', mode: 'donald' }, 1000, options);
  assert.equal(dealt.rival, true);
  assert.equal(dealt.opponentFront.speaker, 'Boris Johnson');
  assert(dealt.cards.every(card => card.speaker === 'Donald Trump'));
  assert.equal(dealt.rivalGuestId, undefined);
  assert.deepEqual(used, []);
  await assert.rejects(transact(store, game, 'trial', { action: 'play', card: 'invalid' }, 1001, options));
  const move = { action: 'play', card: dealt.cards[0].id, showResult: true };
  assert.equal((await transact(store, game, 'trial', move, 1002, options)).done, true);
  await transact(store, game, 'trial', move, 1003, options);
  assert.deepEqual(used, [['guest-id', dealt.roundId]]);
});


test('a new deal from home replaces only the parked round it saw', async () => {
  const store = memory();
  const input = { action: 'deal', mode: 'first' };
  const original = await transact(store, dataset, 'home', input, 1000);
  const replacement = await transact(store, dataset, 'home', { ...input, replaceRoundId: original.roundId }, 1001);
  assert.notEqual(replacement.roundId, original.roundId);
  const repeated = await transact(store, dataset, 'home', { ...input, replaceRoundId: original.roundId }, 1002);
  assert.equal(repeated.roundId, replacement.roundId);
});

test('all five weekly quotes are playable with editorial context on both player and opponent fronts', () => {
  const ids = ['donald-54', 'donald-55', 'westminster-24', 'westminster-25', 'washington-roast-28'];
  for (const id of ids) {
    const card = full.cards.find(c => c.id === id);
    assert.equal(card.status, 'candidate');
    assert(card.contextOnFront);
    assert(card.context && card.context.length <= 160);
    assert(card.links.length > 0);
    assert.equal(Object.keys(card.scores).length, 6);
    const pack = card.packId ?? 'donald';
    const round = deal(full, 'first', () => 0, [pack, pack], { [pack]: full.cards.filter(c => (c.packId ?? 'donald') === pack && c.id !== id).map(c => c.id) });
    assert.equal(round.cards[0].id, id);
    assert.equal(view(round).cards[0].context, card.context);
    // Ensure the public hidden-front projection preserves editorially approved context.
    assert.equal(hiddenFront(card).context, card.context);
    assert(!('scores' in hiddenFront(card)));
  }
});

test("Donald draws only his card before player chooses and the chosen hand preserves his card", async () => {
  const game = JSON.parse(readFileSync(new URL("../data/game.json", import.meta.url)));
  const store = memory(), id = "opponent-first", now = 1000;
  const opened = await transact(store, game, id, { action: "start" }, now);
  assert.equal(opened.awaitingHand, true);
  assert.equal(opened.committed, false);
  assert.deepEqual(opened.cards, []);
  assert(opened.opponentFront.id.startsWith("donald-"));
  assert(!("scores" in opened.opponentFront));
  assert(!("lockedCategory" in opened));
  assert.equal(Object.values((await store.read(id)).drawnByPack).flat().length, 1);
  await assert.rejects(transact(store, game, id, { action: "play", card: opened.opponentFront.id }, now), GameError);
  await assert.rejects(transact(store, game, id, { action: "reveal" }, now), GameError);
  await assert.rejects(transact(store, game, id, { action: "hand", roundId: "another", packs: ["donald", "westminster"] }, now), GameError);
  const before = await store.read(id);
  const choice = { action: "hand", roundId: opened.roundId, packs: ["donald", "westminster"] };
  const hand = await transact(store, game, id, choice, now + 5);
  assert.equal(hand.roundId, opened.roundId);
  assert.deepEqual(hand.opponentFront, opened.opponentFront);
  assert(!hand.awaitingHand);
  assert.deepEqual(hand.cards.map(c => game.cards.find(x => x.id === c.id).packId ?? "donald"), choice.packs);
  assert.equal(new Set([hand.opponentFront.id, ...hand.cards.map(c => c.id)]).size, 3);
  const after = await store.read(id);
  assert.equal(after.round.lockedCategory, before.round.lockedCategory);
  assert.equal(after.roundExpiresAt, before.roundExpiresAt);
  assert.equal(Object.values(after.drawnByPack).flat().length, 3);
  assert.deepEqual(await transact(store, game, id, { ...choice, packs: ["unreality-tv","washington-roast"] }, now + 6), hand);
  const played = await transact(store, game, id, { action: "play", card: hand.cards[0].id }, now + 7);
  assert(played.done);
  assert.equal(played.opponent.id, opened.opponentFront.id);
  assert.equal(played.result.category, before.round.lockedCategory);
});

test("concurrent choices for the same Donald round draw just one hand, including a person choice", async () => {
  const game = JSON.parse(readFileSync(new URL("../data/game.json", import.meta.url)));
  const store = memory(), id = "single-hand", now = 1000;
  const opens = await Promise.all([transact(store, game, id, { action: "start" }, now), transact(store, game, id, { action: "start" }, now)]);
  assert.deepEqual(opens[0], opens[1]);
  const { personSlot } = await import("../lib/people.mjs");
  const choice = { action: "hand", roundId: opens[0].roundId, packs: [personSlot("Boris Johnson"),"donald"] };
  const hands = await Promise.all([transact(store, game, id, choice, now), transact(store, game, id, choice, now)]);
  assert.deepEqual(hands[0], hands[1]);
  assert.equal(hands[0].cards[0].speaker, "Boris Johnson");
  assert.equal(Object.values((await store.read(id)).drawnByPack).flat().length, 3);
});
