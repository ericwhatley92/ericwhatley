// review.js: the review deck. Cards from lessons you've finished come back spaced by sessions played (never by
// clock time, so a week away doesn't bury you). Leitner boxes: a right answer moves a card up a box and it
// comes back later; a wrong one sends it to box 0, back next session. Number cards get new numbers each time.
import { rng } from './rng.js';

export const INTERVALS = [1, 2, 4, 8, 16, 32]; // sessions until a card in box b comes back
export const NEW_PER_SESSION = 6; // new cards introduced per session, so finishing lessons doesn't flood the deck

// The cards to review now: due ones first, then up to NEW_PER_SESSION new ones, from finished lessons only.
export function dueCards(cards, profile, done) {
  const s = profile.sessions ?? 0, st = profile.review ?? {};
  const open = cards.filter((c) => done.has(c.lesson));
  const due = open.filter((c) => st[c.id] && st[c.id][1] <= s).sort((a, b) => st[a.id][1] - st[b.id][1] || st[a.id][0] - st[b.id][0]);
  return [...due, ...open.filter((c) => !st[c.id]).slice(0, NEW_PER_SESSION)];
}

// [box, due session] after an answer.
export function mark(state, ok, session) {
  const box = ok ? Math.min((state?.[0] ?? -1) + 1, INTERVALS.length - 1) : 0;
  return [box, session + INTERVALS[box]];
}

const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
// One showing of a card: a number card is generated from its id and the session, so it's the same if you reopen
// the deck in the same session and different next time.
export function instance(card, session) {
  return card.make ? { id: card.id, lesson: card.lesson, ...card.make(rng(hash(card.id) ^ Math.imul(session + 1, 7919))) } : card;
}
export function check(inst, answer) {
  if (inst.options) return answer === inst.correct;
  const tol = inst.tol ?? 0.02;
  return Number.isFinite(answer) && Math.abs(answer - inst.answer) <= tol * Math.abs(inst.answer);
}
