// @ts-check
/**
 * Position library v0 — expert estimates (0..1), except spine (McGill 2014/2015)
 * and hip flexion >95° (Charbonnier 2014). Calibrate with feedback data later.
 *
 * @typedef {'G'|'R'|'both'} Lead
 * @typedef {'good'|'bad'|null} SpineFit
 * @typedef {{
 *  id:string, name:string, family:string, description:string,
 *  depth:number, clit:number, front:number, eye:number, hands:number, reach:number,
 *  lead:Lead, kneeR:number, kneeG:number, wristR:number, wristG:number,
 *  hipR95:boolean, rear:boolean,
 *  spineRflex:SpineFit, spineRext:SpineFit, spineGflex:SpineFit, spineGext:SpineFit,
 *  heightSens:number, weightOnR:number, carryG:number, effortR:number, effortG:number,
 *  prior:number, bpm:[number,number], bodyNote:string
 * }} Position
 */

/** @type {Position[]} */
export const POSITIONS = [
  { id: 'missionary', name: 'Missionary', family: 'face-to-face-top', description: 'You lie on your back; your partner is on top, facing you.',
    depth: .6, clit: .3, front: .3, eye: 1, hands: .3, reach: .2, lead: 'G', kneeR: 0, kneeG: .5, wristR: 0, wristG: .5, hipR95: false, rear: false,
    spineRflex: 'bad', spineRext: null, spineGflex: 'bad', spineGext: 'good', heightSens: .2, weightOnR: .5, carryG: 0, effortR: .2, effortG: .7, prior: .02, bpm: [55, 100],
    bodyNote: 'If your partner rests on hands rather than elbows, it is easier on their back.' },
  { id: 'cat', name: 'Coital alignment', family: 'face-to-face-top', description: 'Missionary, but your partner slides up a little so your bodies stay pressed together.',
    depth: .3, clit: .9, front: .2, eye: 1, hands: .2, reach: .1, lead: 'both', kneeR: 0, kneeG: .3, wristR: 0, wristG: .3, hipR95: false, rear: false,
    spineRflex: 'bad', spineRext: null, spineGflex: null, spineGext: null, heightSens: .2, weightOnR: .7, carryG: 0, effortR: .3, effortG: .5, prior: .02, bpm: [40, 70],
    bodyNote: 'Move together as one, pressing rather than thrusting.' },
  { id: 'pillow_missionary', name: 'Missionary with a pillow', family: 'face-to-face-top', description: 'You lie back with a pillow under your hips; your partner is on top.',
    depth: .75, clit: .3, front: .7, eye: 1, hands: .3, reach: .2, lead: 'G', kneeR: 0, kneeG: .5, wristR: 0, wristG: .5, hipR95: false, rear: false,
    spineRflex: null, spineRext: null, spineGflex: null, spineGext: null, heightSens: .2, weightOnR: .4, carryG: 0, effortR: .2, effortG: .6, prior: .02, bpm: [55, 100],
    bodyNote: 'A firm pillow under your hips changes the angle toward the front wall.' },
  { id: 'legs_up', name: 'Legs on shoulders', family: 'face-to-face-kneel', description: 'You lie back with your legs resting on your partner, who kneels.',
    depth: 1, clit: .1, front: .6, eye: .9, hands: .4, reach: .2, lead: 'G', kneeR: 0, kneeG: .7, wristR: 0, wristG: .2, hipR95: true, rear: false,
    spineRflex: null, spineRext: null, spineGflex: null, spineGext: null, heightSens: .3, weightOnR: .3, carryG: 0, effortR: .3, effortG: .7, prior: 0, bpm: [50, 95],
    bodyNote: 'Deepest of all: start slow and only once you are fully warmed up.' },
  { id: 'butterfly', name: 'Butterfly', family: 'edge-of-bed', description: 'You lie at the edge of the bed; your partner stands.',
    depth: .8, clit: .5, front: .7, eye: .9, hands: .8, reach: .3, lead: 'G', kneeR: 0, kneeG: 0, wristR: 0, wristG: 0, hipR95: true, rear: false,
    spineRflex: null, spineRext: null, spineGflex: null, spineGext: null, heightSens: .5, weightOnR: 0, carryG: 0, effortR: .1, effortG: .6, prior: .02, bpm: [60, 120],
    bodyNote: 'Bed height decides the angle; a cushion under you fine-tunes it.' },
  { id: 'rider', name: 'Rider', family: 'receiver-on-top', description: 'Your partner lies back; you kneel astride, facing them.',
    depth: .6, clit: .8, front: .5, eye: 1, hands: .7, reach: .7, lead: 'R', kneeR: .8, kneeG: 0, wristR: 0, wristG: 0, hipR95: false, rear: false,
    spineRflex: null, spineRext: null, spineGflex: null, spineGext: null, heightSens: 0, weightOnR: 0, carryG: .3, effortR: .8, effortG: .1, prior: .1, bpm: [45, 100],
    bodyNote: 'A pillow under your knees eases the kneel.' },
  { id: 'reverse_rider', name: 'Reverse rider', family: 'receiver-on-top', description: 'Your partner lies back; you kneel astride, facing their feet.',
    depth: .6, clit: .4, front: .8, eye: 0, hands: .8, reach: .9, lead: 'R', kneeR: .8, kneeG: 0, wristR: .2, wristG: 0, hipR95: false, rear: false,
    spineRflex: null, spineRext: null, spineGflex: null, spineGext: null, heightSens: 0, weightOnR: 0, carryG: .3, effortR: .8, effortG: .1, prior: 0, bpm: [50, 100],
    bodyNote: 'Lean forward a little to shift the angle.' },
  { id: 'lotus', name: 'Lotus', family: 'seated', description: 'Your partner sits; you sit in their lap facing them, legs around them.',
    depth: .4, clit: .7, front: .3, eye: 1, hands: .5, reach: .4, lead: 'both', kneeR: .5, kneeG: .3, wristR: 0, wristG: 0, hipR95: true, rear: false,
    spineRflex: null, spineRext: null, spineGflex: null, spineGext: null, heightSens: .1, weightOnR: 0, carryG: .6, effortR: .5, effortG: .3, prior: .06, bpm: [35, 60],
    bodyNote: 'Slow and close; rock together rather than bounce.' },
  { id: 'spooning', name: 'Spooning', family: 'side-lying', description: 'You both lie on your sides, your partner behind you.',
    depth: .3, clit: .6, front: .4, eye: .2, hands: .9, reach: .5, lead: 'both', kneeR: 0, kneeG: 0, wristR: 0, wristG: 0, hipR95: false, rear: true,
    spineRflex: 'good', spineRext: null, spineGflex: 'bad', spineGext: 'good', heightSens: .3, weightOnR: 0, carryG: 0, effortR: .1, effortG: .3, prior: 0, bpm: [35, 70],
    bodyNote: 'The easiest pace of the night; hands are free to wander.' },
  { id: 'doggy', name: 'From behind, kneeling', family: 'rear-kneel', description: 'You are on hands and knees; your partner kneels behind you.',
    depth: .9, clit: .3, front: .9, eye: 0, hands: .7, reach: .7, lead: 'G', kneeR: .7, kneeG: .6, wristR: .6, wristG: 0, hipR95: false, rear: true,
    spineRflex: 'good', spineRext: 'bad', spineGflex: 'good', spineGext: 'bad', heightSens: .5, weightOnR: 0, carryG: 0, effortR: .4, effortG: .5, prior: -.05, bpm: [60, 130],
    bodyNote: 'Resting on your hands, not elbows, is kinder to a sensitive back; your partner moves from the hips.' },
  { id: 'prone', name: 'Lying flat', family: 'rear-flat', description: 'You lie on your front; your partner lies over you.',
    depth: .5, clit: .7, front: .7, eye: 0, hands: .3, reach: .1, lead: 'G', kneeR: 0, kneeG: .4, wristR: 0, wristG: .4, hipR95: false, rear: true,
    spineRflex: null, spineRext: null, spineGflex: null, spineGext: null, heightSens: .1, weightOnR: .6, carryG: 0, effortR: 0, effortG: .5, prior: 0, bpm: [45, 90],
    bodyNote: 'A pillow under your hips adds gentle pressure where it helps.' },
  { id: 'standing', name: 'Standing, from behind', family: 'standing', description: 'You lean on a table or wall; your partner stands behind you.',
    depth: .7, clit: .4, front: .8, eye: 0, hands: .6, reach: .5, lead: 'G', kneeR: .3, kneeG: .3, wristR: .4, wristG: 0, hipR95: false, rear: true,
    spineRflex: null, spineRext: null, spineGflex: null, spineGext: null, heightSens: 1, weightOnR: 0, carryG: 0, effortR: .6, effortG: .8, prior: 0, bpm: [60, 120],
    bodyNote: 'Works best when hips line up; a step or bent knees fix height differences.' },
];

export const byId = Object.fromEntries(POSITIONS.map((p) => [p.id, p]));
