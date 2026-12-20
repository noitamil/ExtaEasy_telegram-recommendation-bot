// @ts-check
/**
 * Variations of the five most common positions: the "how exactly" layer.
 * Each variation shifts the position's attributes (d = deltas on depth / clit / front, 0..1 scale).
 * Deltas are expert starting estimates (assumption, not literature): direction from anatomy
 * (pelvic tilt changes the angle of entry — cf. "angling", Hensel 2021), size tuned by couple feedback.
 *
 * Answers per person: answers.receiver.variants[pid] / answers.giver.variants[pid] =
 *   { choice?: variantId|'own', rate: { [variantId]: 'best'|'ok'|'hurts' }, pace?: Pace, bpm?: number (tapped), own?: string }
 */

/** Positions people get asked about, in the order of the questionnaire. Popularity order is our assumption. */
export const RATED = ['missionary', 'rider', 'doggy', 'spooning', 'reverse_rider'];

/**
 * @typedef {{ id: string, label: string, cue: string, who?: 'R'|'G', d: {depth?: number, clit?: number, front?: number}, hipR95?: boolean, kneeR?: number, wristR?: number }} Variant
 * @type {Record<string, Variant[]>}
 */
export const VARIANTS = {
  missionary: [
    { id: 'knees_bent', label: 'Knees bent, feet on the bed', cue: 'Knees bent, feet flat on the bed.', d: {} },
    { id: 'legs_wrapped', label: 'Legs wrapped around them', cue: 'Wrap your legs around your partner and pull them close.', d: { depth: 0.1, clit: 0.15 } },
    { id: 'legs_shoulders', label: 'Legs up on their shoulders', cue: 'Rest your legs on their shoulders. Start slow: this is the deepest.', d: { depth: 0.35, front: 0.2, clit: -0.2 }, hipR95: true },
    { id: 'pillow', label: 'Pillow under your hips', cue: 'A firm pillow under your hips tilts the angle to the front wall.', d: { front: 0.35, depth: 0.1 } },
  ],
  rider: [
    { id: 'lean_forward', label: 'Leaning forward', cue: 'Lean forward onto your hands and grind, so your clitoris presses against them.', d: { clit: 0.15, depth: -0.15, front: -0.1 }, wristR: 0.4 },
    { id: 'upright', label: 'Sitting upright', cue: 'Sit upright and let your weight take you all the way down.', d: { depth: 0.2 } },
    { id: 'lean_back', label: 'Leaning back', cue: 'Lean back on your hands: the angle moves to the front wall.', d: { front: 0.3, clit: -0.3 }, wristR: 0.5 },
  ],
  doggy: [
    { id: 'chest_low', label: 'Chest down, back arched', cue: 'Lower your chest to the bed and arch your back.', d: { depth: 0.05, front: 0.1 } },
    { id: 'on_hands', label: 'Up on straight arms', cue: 'Stay up on straight arms: a little shallower.', d: { depth: -0.15 }, wristR: 0.3 },
    { id: 'knees_wide', label: 'Knees wide apart', cue: 'Knees wide: deeper and more open.', d: { depth: 0.1 } },
    { id: 'knees_close', label: 'Knees close together', cue: 'Knees close together: tighter and a little shallower.', d: { depth: -0.1, front: 0.1 } },
  ],
  spooning: [
    { id: 'legs_together', label: 'Legs together', cue: 'Keep your legs together: snug and shallow.', d: { depth: -0.1 } },
    { id: 'top_leg_forward', label: 'Top leg bent forward', cue: 'Bend your top leg forward toward your chest.', d: { depth: 0.15, front: 0.1 } },
    { id: 'top_leg_up', label: 'Top leg lifted', cue: 'Lift your top leg over their leg or hip.', d: { depth: 0.2, clit: 0.1 } },
  ],
  reverse_rider: [
    { id: 'lean_forward', label: 'Leaning forward', cue: 'Lean forward toward their feet: more pressure on the front wall.', d: { front: 0.2 }, wristR: 0.4 },
    { id: 'upright', label: 'Sitting upright', cue: 'Sit upright and rock your hips.', d: { depth: 0.15 } },
    { id: 'lean_back', label: 'Leaning back', cue: 'Lean back onto their chest: shallower, and hands can reach in front.', d: { depth: -0.2, clit: 0.2 } },
  ],
};

const SCORE = { best: 1, ok: 0, hurts: -1 };

/** Ratings of one person for one position. */
const ratesOf = (person, pid) => (person && person.variants && person.variants[pid] && person.variants[pid].rate) || {};

/**
 * What the couple told us, per position:
 * pref[vid] = combined score (receiver counts more for pain), hurtsAll = every rated variation hurts the receiver.
 */
export function variantSignals(a) {
  /** @type {Record<string, {pref: Record<string, number>, hurtsAllR: boolean, lovedR: boolean, lovedG: boolean, pace?: string, bpm?: number}>} */
  const out = {};
  for (const pid of Object.keys(VARIANTS)) {
    const rr = ratesOf(a.receiver, pid), gr = ratesOf(a.giver, pid);
    const pref = {};
    for (const v of VARIANTS[pid]) {
      const r = rr[v.id], g = gr[v.id];
      let s = 0;
      if (r) s += r === 'hurts' ? -3 : SCORE[r] * 1.5;
      if (g) s += g === 'hurts' ? -2 : SCORE[g];
      if (r || g) pref[v.id] = s;
    }
    const rVals = Object.values(rr);
    const pace = a.receiver?.variants?.[pid]?.pace || a.giver?.variants?.[pid]?.pace;
    // Tapped pace: both partners' taps are averaged.
    const taps = [a.receiver?.variants?.[pid]?.bpm, a.giver?.variants?.[pid]?.bpm].filter((x) => typeof x === 'number' && x >= 30 && x <= 180);
    const bpm = taps.length ? Math.round(taps.reduce((x, y) => x + y, 0) / taps.length) : undefined;
    out[pid] = {
      pref,
      hurtsAllR: rVals.length > 0 && rVals.every((x) => x === 'hurts'),
      lovedR: rVals.includes('best'),
      lovedG: Object.values(gr).includes('best'),
      pace,
      bpm,
    };
  }
  return out;
}

/**
 * Where the receiver's "best" variations point: more clit, front wall or depth.
 * Replaces the old "where do you feel it most" question.
 * @returns {'outside'|'front'|'deep'|'unsure'}
 */
export function inferFeelMost(a) {
  const sum = { clit: 0, front: 0, depth: 0 };
  let n = 0;
  for (const pid of Object.keys(VARIANTS)) {
    const rr = ratesOf(a.receiver, pid);
    for (const v of VARIANTS[pid]) {
      const w = rr[v.id] === 'best' ? 1 : rr[v.id] === 'hurts' ? -0.5 : 0;
      if (!w) continue;
      n++;
      for (const k of /** @type {const} */ (['clit', 'front', 'depth'])) sum[k] += w * (v.d[k] || 0);
    }
  }
  if (!n) return 'unsure';
  const [k, val] = Object.entries(sum).sort((x, y) => y[1] - x[1])[0];
  if (val < 0.12) return 'unsure';
  return k === 'clit' ? 'outside' : k === 'front' ? 'front' : 'deep';
}

/**
 * Pick the variation to recommend for a position.
 * Uses what the couple said first; otherwise what fits the receiver's needs. Never a variation that hurts or breaks a gate.
 * @returns {null | (Variant & { why: 'yours'|'fit' })}
 */
export function chooseVariant(p, prof, signals) {
  const list = VARIANTS[p.id];
  if (!list) return null;
  const sig = signals[p.id] || { pref: {} };
  let best = null, bestVal = -Infinity;
  for (const v of list) {
    if (prof.gates.noHipFlexion && v.hipR95) continue;
    if (p.depth + (v.d.depth || 0) > prof.gates.maxDepth) continue;
    const told = sig.pref[v.id];
    if (told !== undefined && told < 0) continue;
    const fit = 2 * ((prof.needs.clit * (v.d.clit || 0)) + (prof.needs.front * (v.d.front || 0)) + (prof.needs.depth * (v.d.depth || 0)))
      - (prof.c.wristR ? (v.wristR || 0) : 0)
      - Math.max(0, prof.L * (p.depth + (v.d.depth || 0)) - prof.V) * 3;
    const val = (told || 0) * 2 + fit;
    if (val > bestVal) { bestVal = val; best = { ...v, why: told > 0 ? 'yours' : 'fit' }; }
  }
  return best;
}

/** Variations by id, for one position — used by the UI. */
export const variantById = (pid, vid) => (VARIANTS[pid] || []).find((v) => v.id === vid) || null;
