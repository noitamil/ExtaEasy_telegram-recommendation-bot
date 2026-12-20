// @ts-check
import { POSITIONS, byId } from './positions.js';
import { buildProfile } from './profile.js';
import { whyTexts, techniqueText } from './texts.js';
import { chooseVariant } from './variants.js';

/** Starting weights (assumptions, tuned per couple by feedback). */
export const DEFAULT_WEIGHTS = {
  clit: 2.0, front: 2.0, depth: 2.0, hands: 1.0, reach: 1.0, closeG: 1.0,
  eye: 1.5, lead: 1.0, effort: 1.5,
  lambdaBody: 2.0, lambdaHeight: 1.5, lambdaWeight: 2.0,
  mu: 3.0, beta: 1.0, gamma: 1.0, delta: 1.5, recent: 0.4,
};

const VEC_KEYS = ['depth', 'clit', 'front', 'eye', 'hands', 'reach'];

/** cosine similarity of two positions' attribute vectors */
export function sim(p, q) {
  let dot = 0, a = 0, b = 0;
  for (const k of VEC_KEYS) { dot += p[k] * q[k]; a += p[k] ** 2; b += q[k] ** 2; }
  const base = a && b ? dot / Math.sqrt(a * b) : 0;
  return Math.min(1, base * 0.7 + (p.family === q.family ? 0.3 : 0));
}

/** G(p): hard safety gates. Returns reason string if excluded, else null. */
export function gate(p, prof) {
  if (prof.gates.noHipFlexion && p.hipR95) return 'hip flexion over 95°';
  if (p.depth > prof.gates.maxDepth) return 'too deep for comfort';
  if (prof.gates.noRear && p.rear) return 'rear entry hurts';
  if (prof.gates.noFront && !p.rear) return 'face-to-face hurts';
  if (prof.signals?.[p.id]?.hurtsAllR) return 'hurts in every way you tried';
  return null;
}

const spineVal = (fit) => (fit === 'bad' ? 1 : fit === 'good' ? -0.5 : 0);
function backLoad(p, who, kind) {
  const flex = who === 'R' ? p.spineRflex : p.spineGflex;
  const ext = who === 'R' ? p.spineRext : p.spineGext;
  if (kind === 'flexion') return spineVal(flex);
  if (kind === 'extension') return spineVal(ext);
  if (kind === 'unsure') return 0.5 * Math.max(spineVal(flex), spineVal(ext), 0);
  return 0;
}

/**
 * Score one position. Returns total + list of signed contributions
 * {key, owner:'R'|'G'|'both', value} used for honest "why" texts.
 */
export function scorePosition(p0, prof, tonight = {}, state = {}) {
  const w = { ...DEFAULT_WEIGHTS, ...(state.weights || {}) };
  // Score the position the way it would actually be done: with its best variation for this couple.
  const variant = chooseVariant(p0, prof, prof.signals || {});
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const p = variant ? { ...p0, depth: clamp(p0.depth + (variant.d.depth || 0)), clit: clamp(p0.clit + (variant.d.clit || 0)), front: clamp(p0.front + (variant.d.front || 0)) } : p0;
  const n = prof.needs;
  const contrib = [];
  const add = (key, owner, value) => { if (value) contrib.push({ key, owner, value }); };

  // Σ w·u·a — pleasure mechanics
  add('clit', 'R', w.clit * n.clit * p.clit);
  add('front', 'R', w.front * n.front * p.front);
  add('depth', 'R', w.depth * n.depth * p.depth);
  add('hands', 'R', w.hands * n.hands * p.hands);
  if (prof.hasGiver) {
    add('reach', 'G', w.reach * n.reach * p.reach);
    add('closeG', 'G', w.closeG * n.closeG * p.clit);
  }
  if (tonight.eye === 'yes') add('eye', 'both', w.eye * p.eye);
  if (tonight.eye === 'no') add('eyeNew', 'both', w.eye * (1 - p.eye));
  if (tonight.lead === 'giver' && p.lead === 'G') add('leadG', 'G', w.lead);
  if (tonight.lead === 'receiver' && p.lead === 'R') add('leadR', 'R', w.lead);
  if (tonight.lead === 'turns' && p.lead === 'both') add('leadBoth', 'both', w.lead * 0.5);
  const effort = (p.effortR + (prof.hasGiver ? p.effortG : 0)) / (prof.hasGiver ? 2 : 1);
  if (tonight.energy === 'lazy') add('effort', 'both', -w.effort * effort);
  if (tonight.energy === 'high') add('active', 'both', 0.5 * w.effort * effort + 0.3 * p.depth);
  if (tonight.energy === 'lazy' && effort < 0.3) add('lowEffort', 'both', 0.3);

  // − Σ λ·c·ℓ — body load
  const c = prof.c, lb = w.lambdaBody;
  add('kneeR', 'R', -lb * c.kneeR * p.kneeR);
  add('wristR', 'R', -lb * c.wristR * p.wristR);
  add('backR', 'R', -lb * backLoad(p, 'R', c.backR));
  if (prof.hasGiver) {
    add('kneeG', 'G', -lb * c.kneeG * p.kneeG);
    add('wristG', 'G', -lb * c.wristG * p.wristG);
    add('backG', 'G', -lb * backLoad(p, 'G', c.backG));
    add('height', 'both', -w.lambdaHeight * c.height * p.heightSens);
    add('weightOnR', 'R', -w.lambdaWeight * c.giverHeavier * p.weightOnR);
    add('carryG', 'G', -w.lambdaWeight * c.receiverHeavier * p.carryG);
  }

  // − μ·max(0, L·d − V) — depth mismatch (overshoot only)
  const over = Math.max(0, prof.L * p.depth - prof.V);
  add('depthOver', 'R', -w.mu * over);
  if (over === 0 && prof.deep === 'painful') add('depthSafe', 'R', 0.2);

  // what they told us about this position
  const sig = prof.signals?.[p.id];
  if (sig?.lovedR) add('triedBestR', 'R', 1.0);
  if (sig?.lovedG && prof.hasGiver) add('triedBestG', 'G', 0.6);

  // + β·π + γ·sim(p, favourite)
  add('prior', 'both', w.beta * p.prior);
  const fav = prof.favouriteId && byId[prof.favouriteId];
  if (fav && fav.id !== p.id) add('likeFav', 'both', w.gamma * sim(p, fav));

  // history: novelty / favourites / recent
  const liked = new Set(state.liked || []);
  const recent = new Set(state.recent || []);
  if (tonight.novelty === 'favourites' && liked.has(p.id)) add('liked', 'both', 1.0);
  if (tonight.novelty === 'new' && (liked.has(p.id) || recent.has(p.id) || (fav && fav.id === p.id))) add('seen', 'both', -1.0);
  if (tonight.novelty !== 'favourites' && recent.has(p.id)) add('recent', 'both', -w.recent);

  const total = contrib.reduce((s, x) => s + x.value, 0);
  return { id: p.id, total, contrib, variant };
}

/** match % shown to people: a soft mapping of the score, not a probability */
export const matchPercent = (s) => Math.round(Math.max(55, Math.min(98, 100 / (1 + Math.exp(-(s - 1.5) / 1.2)))));

const BASE_BPM = { slow: 50, medium: 70, fast: 95, build: 60, unknown: 65 };

export function rhythmFor(p, prof, stage, tonight = {}, state = {}) {
  let mode = 'steady';
  if (prof.deep === 'painful') mode = 'shallowing';
  else if (prof.feelMost === 'outside' || p.clit >= 0.8) mode = 'rocking';
  else if (prof.feelMost === 'front') mode = 'angling';
  else if (prof.feelMost === 'deep') mode = 'slow-deep';
  const sig = prof.signals?.[p.id];
  const pace = sig?.pace || prof.pace;
  const tapped = sig?.bpm; // the couple tapped their own pace for this position: start from it
  let bpm = tapped || (BASE_BPM[pace] ?? 65);
  if (stage === 'warm-up') bpm -= 8;
  if (stage === 'finish') bpm += pace === 'build' ? 24 : 10;
  if (tonight.energy === 'lazy') bpm -= 6;
  if (tonight.energy === 'high') bpm += 6;
  bpm += state.bpmOffset || 0;
  if (mode === 'rocking' && !tapped) bpm = Math.min(bpm, 70);
  // Never clip what they tapped: widen the position's range to include it.
  const lo = Math.min(p.bpm[0], tapped || 999) - (tapped ? 8 : 0), hi = Math.min(180, Math.max(p.bpm[1], tapped || 0) + (tapped ? 10 : 0));
  bpm = Math.round(Math.max(lo, Math.min(hi, bpm)));
  return { mode, bpm, buildTo: pace === 'build' && stage === 'finish' ? Math.min(hi, bpm + 24) : null };
}

/**
 * Full recommendation: gate -> score -> MMR top 3 -> evening arc.
 * @param {import('./profile.js').Answers} answers
 * @param {import('./profile.js').Tonight} tonight
 * @param {{weights?:object, V?:number, bpmOffset?:number, liked?:string[], recent?:string[]}} state
 */
export function recommend(answers, tonight = {}, state = {}, count = 3) {
  const prof = buildProfile(answers);
  if (typeof state.vOffset === 'number') prof.V += state.vOffset;
  const excluded = [];
  const scored = [];
  for (const p of POSITIONS) {
    const why = gate(p, prof);
    if (why) { excluded.push({ id: p.id, why }); continue; }
    scored.push(scorePosition(p, prof, tonight, state));
  }
  scored.sort((a, b) => b.total - a.total);

  // MMR: next = argmax S − δ·max sim(p, picked); "take turns" asks for both leads
  const w = { ...DEFAULT_WEIGHTS, ...(state.weights || {}) };
  const picked = [];
  const pool = [...scored];
  while (picked.length < count && pool.length) {
    let best = null, bestVal = -Infinity;
    for (const s of pool) {
      const p = byId[s.id];
      const maxSim = picked.length ? Math.max(...picked.map((q) => sim(p, byId[q.id]))) : 0;
      let val = s.total - w.delta * maxSim;
      if (tonight.lead === 'turns' && picked.length) {
        const leads = new Set(picked.map((q) => byId[q.id].lead));
        if (!leads.has(p.lead)) val += 0.5;
      }
      if (val > bestVal) { bestVal = val; best = s; }
    }
    picked.push(best);
    pool.splice(pool.indexOf(best), 1);
  }

  // Evening arc: gentlest -> warm-up, most intense -> finish
  const intensity = (id) => byId[id].depth * 0.6 + (byId[id].effortR + byId[id].effortG) * 0.2;
  const ordered = [...picked].sort((a, b) => intensity(a.id) - intensity(b.id));
  const stages = ordered.length === 3 ? ['warm-up', 'main', 'finish'] : ordered.map((_, i) => (i === 0 ? 'warm-up' : 'main'));

  const items = ordered.map((s, i) => {
    const p = byId[s.id];
    const stage = stages[i];
    const rhythm = rhythmFor(p, prof, stage, tonight, state);
    const texts = whyTexts(p, s.contrib, prof);
    return {
      id: p.id, name: p.name, description: p.description, stage,
      score: s.total, match: matchPercent(s.total),
      rhythm, technique: (s.variant ? s.variant.cue + ' ' : '') + techniqueText(rhythm.mode, prof),
      variant: s.variant ? { id: s.variant.id, label: s.variant.label, cue: s.variant.cue, why: s.variant.why } : null,
      whyYou: texts.you, whyPartner: texts.partner,
      bodyNote: p.bodyNote, contrib: s.contrib,
    };
  });
  return { items, excluded, profile: prof };
}
