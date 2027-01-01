import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { PACKS, chooseQuickDealPacks } from '../lib/packs.mjs';
import { deal } from '../lib/game.mjs';

test('quick deal picks two different playable free decks with actual cover art', () => {
  const packs = PACKS.filter(p => p.owned && p.available && p.cards > 0);
  const data = JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url)));
  for (let a = 0; a < packs.length; a++) {
    for (let b = 0; b < packs.length - 1; b++) {
      const draws = [(a + .5) / packs.length, (b + .5) / (packs.length - 1)];
      const slots = chooseQuickDealPacks(() => draws.shift());
      assert.equal(new Set(slots).size, 2);
      for (const id of slots) {
        const pack = packs.find(p => p.id === id);
        assert(pack);
        assert(existsSync(new URL('../public' + pack.art, import.meta.url)));
      }
      const round = deal(data, 'donald', () => 0, slots);
      assert.equal(round.cards.length, 2);
      for (let i = 0; i < slots.length; i++) assert(round.cards[i].id.startsWith(slots[i] + '-'));
      assert(round.opponent.id.startsWith('donald-'));
      assert.equal(new Set([...round.cards.map(c => c.id), round.opponent.id]).size, 3);
    }
  }
});
