// @ts-check
import { variantSignals, inferFeelMost } from './variants.js';
/**
 * Turns questionnaire answers into what the formula needs:
 * needs u_k, constraints c_j, length factor L, comfortable depth V, gates.
 *
 * @typedef {{
 *  mode?: 'together'|'partner_away'|'solo',
 *  height?: 'same'|'giver_taller'|'receiver_taller',
 *  weight?: 'same'|'giver_heavier'|'receiver_heavier',
 *  receiver: {
 *    anatomy?: 'vaginal'|'anal',
 *    orgasmAlone?: 'often'|'sometimes'|'rarely'|'unsure',
 *    feelMost?: 'front'|'deep'|'outside'|'unsure',
 *    deep?: 'love'|'aroused'|'painful',
 *    painWhere?: 'behind'|'front'|'none',
 *    back?: 'no'|'flexion'|'extension'|'unsure',
 *    protect?: Array<'knees'|'hips'|'wrists'>
 *  },
 *  giver?: null | {
 *    length?: 'short'|'avg'|'long'|'skip',
 *    extra?: Array<'none'|'balls'|'perineum'|'base'|'vibrator'|'other'>,
 *    back?: 'no'|'flexion'|'extension'|'unsure',
 *    protect?: Array<'knees'|'hips'|'wrists'>
 *  },
 *  favourite?: null | { id?: string|null, text?: string, pace?: Pace, depth?: 'shallow'|'medium'|'deep', adjust?: string[] },
 *  pace?: Pace,
 * }} Answers
 * @typedef {'slow'|'medium'|'fast'|'build'|'unknown'} Pace
 * @typedef {{ lead?: 'giver'|'receiver'|'turns', energy?: 'lazy'|'normal'|'high', novelty?: 'favourites'|'new'|'surprise', eye?: 'yes'|'either'|'no' }} Tonight
 */

/** @param {Answers} a */
export function buildProfile(a) {
  const r = a.receiver || {};
  const g = a.giver || null;
  const hasGiver = !!g && a.mode !== 'solo';
    // Their own answer wins; 'not sure' falls back to what their favourite variations point to.
  const feelMost = r.feelMost && r.feelMost !== 'unsure' ? r.feelMost : inferFeelMost(a);
  const signals = variantSignals(a);

  // Needs (0..1): what the receiver's pleasure route asks of a position.
  const needs = { clit: 0.4, front: 0.4, depth: 0.4, hands: 0.5, reach: 0, closeG: 0 };
  if (feelMost === 'front') Object.assign(needs, { front: 1, clit: 0.2, depth: 0.3 });
  if (feelMost === 'deep') Object.assign(needs, { depth: 1, clit: 0.2, front: 0.3 });
  if (feelMost === 'outside') Object.assign(needs, { clit: 1, front: 0.2, depth: 0.1 });
  // Wallen & Lloyd proxy: rarely from penetration alone -> clitoral contact and free hands matter more.
  if (r.orgasmAlone === 'rarely') { needs.clit = Math.min(1, needs.clit + 0.5); needs.hands = 1; }
  if (r.orgasmAlone === 'sometimes') needs.hands = 0.6;
  if (r.orgasmAlone === 'often') needs.hands = 0.2;

  const extra = (g && g.extra) || [];
  if (extra.includes('balls') || extra.includes('perineum')) needs.reach = 1;
  if (extra.includes('base')) needs.closeG = 1;

  // Constraints (0..1)
  const rp = r.protect || [], gp = (g && g.protect) || [];
  const c = {
    kneeR: rp.includes('knees') ? 1 : 0,
    kneeG: gp.includes('knees') ? 1 : 0,
    wristR: rp.includes('wrists') ? 1 : 0,
    wristG: gp.includes('wrists') ? 1 : 0,
    backR: r.back || 'no',
    backG: (g && g.back) || 'no',
    height: a.height && a.height !== 'same' ? 1 : 0,
    giverHeavier: a.weight === 'giver_heavier' ? 1 : 0,
    receiverHeavier: a.weight === 'receiver_heavier' ? 1 : 0,
  };

  // Depth fit: L from length bucket (Veale 2015: mean 13.1 cm, SD 1.7), V from comfort.
  const L = !hasGiver ? 1 : ({ short: 0.8, avg: 1, long: 1.2, skip: 1 })[(g && g.length) || 'skip'] ?? 1;
  let V = ({ love: 1.2, aroused: 1.0, painful: 0.6 })[r.deep || 'aroused'] ?? 1;
  const fav = a.favourite || null;
  if (fav && fav.depth === 'shallow') V -= 0.1;
  if (fav && fav.depth === 'deep') V += 0.1;

  // Hard gates
  const gates = {
    noHipFlexion: rp.includes('hips'),
    maxDepth: r.deep === 'painful' ? 0.7 : 1.01,
    noRear: r.deep === 'painful' && r.painWhere === 'behind',
    noFront: r.deep === 'painful' && r.painWhere === 'front',
  };

  const pace = (fav && fav.pace) || a.pace || 'unknown';
  return { needs, c, L, V, gates, hasGiver, pace, favouriteId: (fav && fav.id) || null, feelMost, signals, deep: r.deep || 'aroused', extra };
}
