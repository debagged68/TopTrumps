import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { miniGames, buildQuiz, newRound, scoreAnswers, featuredGame, campaignPath, photoCredits, miniQuizPath } from '../lib/mini-games.mjs';

const cards = ['donald','westminster','washington-roast','unreality-tv'].flatMap(pack => JSON.parse(readFileSync(new URL('../../content/server/' + pack + '.json', import.meta.url),'utf8')).cards);
test('every available theme has five distinct eligible sourced questions and exactly six unique contenders', () => {
  for (const game of miniGames) {
    const quiz = buildQuiz(game, cards);
    assert.ok(quiz.questions.length >= 5);
    assert.equal(new Set(quiz.questions.map(q => q.id)).size, quiz.questions.length);
    assert.ok(new Set(quiz.contenders.map(c => c.name)).size >= 6);
    for (const q of quiz.questions) {
      assert.ok(q.quote && q.answer && q.context && q.source.startsWith('https://'));
      assert.ok(quiz.contenders.some(c => c.name === q.answer));
      assert.ok(q.photo?.label && q.photo?.src && q.photo?.credit, q.id + ' requires an image');
      assert.ok(existsSync(new URL('../public' + q.photo.src, import.meta.url)), q.photo.src + ' must exist');
    }
    assert.equal(game.verdicts.length, 6);
    assert.ok(existsSync(new URL('../public' + game.cover, import.meta.url)), game.cover + ' must exist');
  }
});
test('vegetable campaign contains all five teaser foods and six original contenders', () => {
  const quiz = buildQuiz(miniGames.find(g=>g.slug==='vegetable'), cards);
  assert.equal(quiz.questions.length, 5);
  assert.equal(quiz.contenders.length, 6);
  assert.deepEqual(new Set(quiz.questions.map(q=>q.photo.label)), new Set(['Lettuce','Sausages','Green olives','Diet Coke','Fish']));
  for (const p of Object.values(photoCredits)) {
    assert.ok(p.credit);
    if (p.kind !== "illustration") assert.ok(p.license && p.licenseUrl && p.source);
  }
  assert.ok(quiz.questions.find(q=>q.id==='westminster-19').note);
});
test('rounds shuffle question and answer order without duplicates', () => {
  const quiz = buildQuiz(miniGames[0], cards);
  const round = newRound(quiz, () => 0);
  assert.equal(round.length, 5);
  assert.equal(new Set(round.map(x => x.question.id)).size, 5);
  for (const row of round) {
    assert.equal(new Set(row.contenders.map(c=>c.name)).size, 6);
    assert.equal(row.contenders.filter(c=>c.name===row.question.answer).length, 1);
  }
  assert.notEqual(round[0].question.id, quiz.questions[0].id);
  assert.equal(scoreAnswers([{correct:true},{correct:false},{correct:true}]), 2);
});
test('the weekly feature rotates, deep links preserve the campaign', () => {
  assert.equal(featuredGame(new Date('2026-12-26T12:00:00Z')).slug, 'vegetable');
  assert.equal(featuredGame(new Date('2026-12-26T12:00:00Z')).title, 'Vegetable or Politician?');
  assert.equal(featuredGame(new Date('2026-12-28T00:00:00Z')).slug, 'animal-instincts');
  assert.equal(featuredGame(new Date('2027-01-18T00:00:00Z')).slug, 'vegetable');
  assert.equal(miniQuizPath, '/miniquiz');
  assert.equal(campaignPath('vegetable','instagram'), '/play/vegetable?utm_source=instagram&utm_medium=social&utm_campaign=vegetable');
});
test('held and uncertain-speaker cards cannot silently become scored questions', () => {
  const game = miniGames[0];
  assert.throws(() => buildQuiz(game, cards.map(c=>c.id===game.questions[0]?{...c,status:'hold'}:c)), /not eligible/);
  assert.throws(() => buildQuiz(game, cards.map(c=>c.id===game.questions[0]?{...c,speaker:'Attributed to Sir Mel Stride'}:c)), /not eligible/);
});

test('new questions must have valid image mappings and credits', () => {
  const game = miniGames[1];
  assert.throws(() => buildQuiz({...game, photos: {}}, cards), /Missing question image/);
  assert.throws(() => buildQuiz({...game, photos: {...game.photos, [game.questions[0]]: 'missing'}}, cards), /Missing question image/);
});
