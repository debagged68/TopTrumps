// Human challenges reuse the same score comparison as computer play.
import { compareScores, scoreAgainstDealer } from './game.mjs';

// Canonical, viewer-neutral result. Wording such as "You win" is never stored.
export function resolve(senderCard, recipientCard, category, rulesVersion) {
  const senderScore = senderCard.scores[category];
  const { rawScore, penalty, score: recipientScore } = scoreAgainstDealer(recipientCard, category, rulesVersion);
  const comparison = compareScores(senderScore, recipientScore);
  const winnerRole = comparison === 'win' ? 'sender' : comparison === 'loss' ? 'recipient' : null;
  return {
    category, senderScore, recipientScore, winnerRole,
    ...(penalty ? { rawRecipientScore: rawScore, penalty } : {}),
  };
}

export function outcomeFor(result, role) {
  if (result.winnerRole === null) return 'draw';
  return result.winnerRole === role ? 'win' : 'loss';
}

export function otherRole(role) {
  return role === 'sender' ? 'recipient' : 'sender';
}
