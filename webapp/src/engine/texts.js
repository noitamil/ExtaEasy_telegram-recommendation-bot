// @ts-check
/** Template texts — also the fallback when the LLM is unavailable. Warm, non-explicit. */

const YOU = {
  clit: 'It keeps steady contact on your clitoris',
  front: 'It angles toward the front wall you said feels best',
  depth: 'You can go as deep as you enjoy',
  hands: 'Hands stay free to touch you at the same time',
  leadR: 'You set the depth and the pace',
  depthSafe: 'It stays shallow enough to keep it comfortable',
  backR: 'It is one of the kinder positions for your back',
  eye: 'You can see each other the whole time',
  eyeNew: 'Something new, without eye contact',
  lowEffort: 'It asks almost no effort',
  likeFav: 'It is close to the one you already love, with a twist',
  liked: 'You both rated it well last time',
  triedBestR: 'You said this one feels best for you',
};
const PARTNER = {
  reach: 'You can easily reach back to touch them',
  closeG: 'Your bodies stay pressed close, the base against them',
  leadG: 'They set the rhythm',
  lowEffortG: 'It asks very little effort from them',
  kneesFreeG: 'No weight on their knees',
  backG: 'They move from the hips, easy on the back',
  triedBestG: 'They said they love this one too',
};

export function whyTexts(p, contrib, prof) {
  const pos = contrib.filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
  const you = [];
  for (const c of pos) {
    if (c.owner === 'G') continue;
    const t = YOU[c.key];
    if (t && !you.includes(t)) you.push(t);
    if (you.length === 2) break;
  }
  const partner = [];
  if (prof.hasGiver) {
    for (const c of pos) {
      if (c.owner !== 'G') continue;
      const t = PARTNER[c.key];
      if (t && !partner.includes(t)) partner.push(t);
      if (partner.length === 2) break;
    }
    if (partner.length < 2 && p.effortG <= 0.3) partner.push(PARTNER.lowEffortG);
    if (partner.length < 2 && prof.c.kneeG && p.kneeG === 0) partner.push(PARTNER.kneesFreeG);
    if (partner.length < 2 && prof.c.backG !== 'no' && (p.spineGflex === 'good' || p.spineGext === 'good')) partner.push(PARTNER.backG);
    if (partner.length === 0) partner.push(p.lead === 'R' ? 'They can lie back and enjoy the view' : 'An easy rhythm for them to settle into');
  }
  return {
    you: you.length ? you.join('. ') + '.' : 'A gentle all-rounder for your body.',
    partner: prof.hasGiver ? partner.join('. ') + '.' : 'Once your partner answers, this part becomes about them.',
  };
}

const TECH = {
  rocking: 'Stay all the way in and grind, instead of moving in and out.',
  angling: 'Tilt your hips until the pressure lands on the front wall.',
  'slow-deep': 'Long, slow strokes, all the way in.',
  shallowing: 'Keep it to the first few centimetres: shallow and slow.',
  steady: 'Find an even rhythm and stay with it.',
};

export function techniqueText(mode, prof) {
  let t = TECH[mode] || TECH.steady;
  if (prof.needs.hands >= 0.6) t += ' Add a hand or a toy in front at the same time.';
  return t;
}
