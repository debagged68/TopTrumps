import catalogue from './mini-games.json' with { type: 'json' };
import { cardArtwork, speakerName, PACKS } from './packs.mjs';

export const miniGames = catalogue.games;
export const photoCredits = catalogue.photos;
export const miniQuizPath = '/miniquiz';
export const plannedGames = [{ slug: 'under-the-influence', title: 'Under the Influence', description: 'Inebriates, drinking references and political punchlines. More reliably sourced cards are needed before launch.' }];
export const gamePath = slug => '/play/' + slug;
export function campaignPath(slug, source = 'whatsapp') {
  return gamePath(slug) + '?utm_source=' + encodeURIComponent(source) + '&utm_medium=social&utm_campaign=' + encodeURIComponent(slug);
}

// The first campaign week starts Monday 21 December 2026; the rotation advances weekly.
export function featuredGame(now = new Date()) {
  const weeks = Math.max(0, Math.floor((now.getTime() - Date.UTC(2026, 11, 21)) / 604800000));
  return miniGames[weeks % miniGames.length];
}

export function shuffled(items, random = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Build only the explicitly approved quiz subset from the canonical card catalogue.
export function buildQuiz(game, cards) {
  const contenders = game.contenders.map(name => ({ name, portrait: cardArtwork(undefined, name).src }));
  const questions = game.questions.map(id => {
    const card = cards.find(c => c.id === id && c.status === 'candidate');
    if (!card || !card.speaker || card.speaker.startsWith('Attributed to ') || card.attributionUnverified)
      throw new Error('Mini-game question is not eligible: ' + id);
    const answer = speakerName(card.speaker);
    if (!contenders.some(c => c.name === answer)) throw new Error('Missing contender: ' + answer);
    const source = card.sources?.[0]?.url ?? card.links?.find(link => link[2] !== 'Context source')?.[1];
    if (!source || !/^https:\/\//.test(source)) throw new Error('Missing reliable source for ' + id);
    const pack = PACKS.find(p => id.startsWith(p.id + '-'));
    const photoKey = game.photos[id];
    const photo = photoKey ? photoCredits[photoKey] : null;
    if (!photo?.src || !photo.label || !photo.credit) throw new Error('Missing question image: ' + id);
    if (photo.kind !== 'illustration' && (!photo.source || !photo.license || !photo.licenseUrl))
      throw new Error('Missing photo credits: ' + id);
    const context = id === 'donald-25'
      ? 'A 2012 social media post. This was a personal remark, not evidence about weight or the effects of Diet Coke.'
      : card.context || (id.startsWith('donald-') ? card.setting : card.description) || card.setting;
    // Specific editorial caveats follow the original cards, not the teaser's abbreviated wording.
    const note = id === 'westminster-19' ? 'The 2004 interview attribution is supported by later reporting; the original interview has not been independently verified.'
      : id === 'donald-25' ? 'The wording and date are reproduced in secondary reporting; the original post has not been independently archived here.'
      : id === 'washington-roast-28' ? 'Bush later recalled the remark himself; the contemporary Congressional Record also reproduces it.' : null;
    return { id, answer, photo, quote: card.front, context: context || '', setting: card.setting || '',
      source: id === 'washington-roast-28' ? card.sources?.[1]?.url || source : source, note, label: card.label, pack: pack?.name || '',
      portrait: cardArtwork(id, card.speaker).src };
  });
  if (new Set(game.questions).size !== game.questions.length || questions.length < 5 || new Set(game.contenders).size !== game.contenders.length || game.contenders.length < 6)
    throw new Error('Invalid mini-game configuration: ' + game.slug);
  return { game, contenders, questions };
}

export function newRound(quiz, random = Math.random) {
  return shuffled(quiz.questions, random).slice(0, 5).map(question => ({
    question, contenders: shuffled([quiz.contenders.find(c => c.name === question.answer), ...shuffled(quiz.contenders.filter(c => c.name !== question.answer), random).slice(0, 5)], random)
  }));
}
export function scoreAnswers(answers) {
  return answers.filter(answer => answer.correct).length;
}
