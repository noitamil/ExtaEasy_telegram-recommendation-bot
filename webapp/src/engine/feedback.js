// @ts-check
import { DEFAULT_WEIGHTS } from './scoring.js';

const FACTOR_KEYS = ['clit', 'front', 'depth', 'hands', 'reach', 'closeG'];

/**
 * After an evening: w_k <- w_k + eta * (r - r_hat) * u_k * a_k, plus direct nudges.
 * @param {object} state  couple state {weights, vOffset, bpmOffset, liked, recent, history}
 * @param {{id:string, match:number, contrib:{key:string,value:number}[]}} item  the recommended item
 * @param {{receiver?:number, giver?:number}} ratings  1..5
 * @param {string[]} changes  'deeper'|'shallower'|'faster'|'slower'|'more_clit'|'easier'
 */
export function applyFeedback(state, item, ratings, changes = [], eta = 0.2) {
  const s = structuredClone(state || {});
  s.weights = { ...DEFAULT_WEIGHTS, ...(s.weights || {}) };
  const vals = [ratings.receiver, ratings.giver].filter((x) => typeof x === 'number');
  const r = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length - 1) / 4 : 0.5;
  const rHat = item.match / 100;
  const err = r - rHat;
  for (const c of item.contrib) {
    if (!FACTOR_KEYS.includes(c.key)) continue;
    const w = s.weights[c.key];
    const ua = w ? c.value / w : 0; // contribution = w*u*a  ->  u*a
    s.weights[c.key] = Math.max(0.2, Math.min(4, w + eta * err * ua));
  }
  if (changes.includes('deeper')) s.vOffset = (s.vOffset || 0) + 0.1;
  if (changes.includes('shallower')) s.vOffset = (s.vOffset || 0) - 0.1;
  if (changes.includes('faster')) s.bpmOffset = (s.bpmOffset || 0) + 8;
  if (changes.includes('slower')) s.bpmOffset = (s.bpmOffset || 0) - 8;
  if (changes.includes('more_clit')) s.weights.clit = Math.min(4, s.weights.clit + 0.3);
  if (changes.includes('easier')) s.weights.effort = Math.min(4, s.weights.effort + 0.3);
  s.liked = [...new Set([...(s.liked || []).filter((id) => id !== item.id), ...(r >= 0.75 ? [item.id] : [])])];
  s.history = [...(s.history || []), { id: item.id, r, at: new Date().toISOString() }];
  return s;
}
