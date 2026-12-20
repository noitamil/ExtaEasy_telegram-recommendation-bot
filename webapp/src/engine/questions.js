// @ts-check
/**
 * Questionnaire — mirrors the "Опросник" page of the design canvas, in order.
 * `path` is where the answer lands in Answers. `who`: both | R | G.
 * Special types: 'handoff' (pass the phone), 'text' (free text), 'details' (pace/depth/adjust on one screen).
 * Options with `soon: true` are a fake door: the UI routes to the "coming soon" screen instead of continuing.
 * v1: vaginal only — the anatomy question is kept but hidden (showIf false).
 */

import { RATED } from './variants.js';
import { POSITIONS } from './positions.js';

/** @param {any} a */ const together = (a) => a.mode === 'together';
/** @param {any} a */ const tried = (a) => (Array.isArray(a.tried) ? a.tried.filter((x) => x !== 'none') : []);
const NAME = Object.fromEntries(POSITIONS.map((p) => [p.id, p.name]));
/** One "how do you do it" screen per position the couple has tried, for each person. */
const variantScreens = (who) => RATED.map((pid) => ({
  id: `v${who}_${pid}`, type: 'variants', who, pid, path: `${who === 'R' ? 'receiver' : 'giver'}.variants.${pid}`,
  showIf: (a) => (who === 'R' ? askR(a) : askG(a)) && tried(a).includes(pid),
  text: `${NAME[pid]}: how does it feel for you?`,
  hint: "Tap for each way you've done it. Skip the ones you haven't.",
}));
/** Receiver questions: always together; alone only if this person is the receiver (or they switch). */
/** @param {any} a */ const askR = (a) => together(a) || a.role !== 'giver';
/** @param {any} a */ const askG = (a) => together(a) || a.role === 'giver';

const BACK = [
  { value: 'no', label: 'No' }, { value: 'flexion', label: 'Worse bending forward or sitting long' },
  { value: 'extension', label: 'Worse arching back or standing long' }, { value: 'unsure', label: 'Yes, not sure which' }];

export const QUESTIONS = [
  { id: 'q0', who: 'both', path: 'mode', text: 'How are you doing this?', hint: 'Pick one. You can change it later.', options: [
    { value: 'together', label: 'Together, on one phone', note: 'pass it back and forth' },
    { value: 'partner_away', label: "I'll send my partner a link", note: 'get your half now, theirs joins later' },
    { value: 'solo', label: 'Just me, no partner', note: 'explore what fits your body', soon: true } ] },
  { id: 'q0b', who: 'both', path: 'role', showIf: (a) => a.mode === 'partner_away', text: 'Which one are you?', hint: 'Receiver is the one being penetrated, giver is the one penetrating, with a penis or a toy.', options: [
    { value: 'receiver', label: "I'm the receiver", tone: 'r' }, { value: 'giver', label: "I'm the giver", tone: 'g' },
    { value: 'switch', label: "We switch · we'll pick one for tonight" } ] },
  { id: 'q1', who: 'both', path: 'height', text: "What's your height difference?", hint: 'Height decides which standing and edge-of-bed positions line up.', options: [
    { value: 'same', label: 'About the same · within 15 cm' }, { value: 'giver_taller', label: 'Giver is 15+ cm taller' }, { value: 'receiver_taller', label: 'Receiver is 15+ cm taller' } ] },
  { id: 'q2', who: 'both', path: 'weight', text: 'Is one of you much heavier?', hint: 'So nobody ends up carrying too much weight.', options: [
    { value: 'same', label: 'About the same' }, { value: 'giver_heavier', label: 'Giver is noticeably heavier' }, { value: 'receiver_heavier', label: 'Receiver is noticeably heavier' } ] },
  { id: 'qt', who: 'both', path: 'tried', multi: true, text: 'Which of these have you tried together?', hint: "Next, each of you tells us how you like them. That's what makes your three fit you.", options: [
    ...RATED.map((pid) => ({ value: pid, label: NAME[pid], pose: pid })), { value: 'none', label: 'None of them yet', exclusive: true } ] },
  { id: 'h1', type: 'handoff', who: 'R', showIf: together, text: 'RECEIVER, TAKE THE PHONE', hint: "Your partner won't see these answers. Only what fits you both shows up at the end." },
  { id: 'q3', who: 'R', path: 'receiver.anatomy', showIf: () => false, text: 'What kind of penetration are we planning for?', options: [
    { value: 'vaginal', label: 'Vaginal' }, { value: 'anal', label: 'Anal' } ] },
  { id: 'q4', who: 'R', path: 'receiver.orgasmAlone', showIf: askR, text: 'Can you orgasm from penetration alone?', hint: "Alone = without anyone touching your clitoris. Most people can't — it's anatomy, not skill.", options: [
    { value: 'often', label: 'Often' }, { value: 'sometimes', label: 'Sometimes' }, { value: 'rarely', label: 'Rarely or never' }, { value: 'unsure', label: 'Not sure yet' } ] },
  { id: 'q5', who: 'R', path: 'receiver.feelMost', showIf: askR, text: 'Where do you feel it most?', hint: 'Pick what feels best, not what you think you should.', options: [
    { value: 'front', label: 'A spot on the front wall', note: 'the side towards your belly, a few cm inside' },
    { value: 'deep', label: 'Deep inside', note: 'the far end — feels like fullness' },
    { value: 'outside', label: 'Outside, when our bodies press together', note: 'grinding on your clitoris, not in-and-out' },
    { value: 'unsure', label: "I don't know yet", note: "normal — we'll mix all three" } ] },
  { id: 'q6', who: 'R', path: 'receiver.deep', showIf: askR, text: 'How does deep penetration feel?', hint: 'Deep = all the way in. For many it gets better the more turned on they are.', options: [
    { value: 'love', label: 'Love it' }, { value: 'aroused', label: "Good, but only when I'm really turned on" },
    { value: 'painful', label: 'Often uncomfortable or painful', note: "we'll pick shallower positions" } ] },
  { id: 'q6a', who: 'R', path: 'receiver.painWhere', showIf: (a) => askR(a) && a.receiver?.deep === 'painful', text: 'Does it hurt more in some positions?', hint: 'Helps us skip those.', footnote: "If it hurts regularly, it's worth talking to a doctor.", options: [
    { value: 'behind', label: 'From behind', note: 'your partner is behind you' }, { value: 'front', label: 'Face to face' }, { value: 'none', label: 'No clear pattern' } ] },
  { id: 'q8r', who: 'R', path: 'receiver.back', showIf: askR, text: 'Does sex ever bother your lower back?', hint: 'Tell us what makes it worse, not where it hurts.', options: BACK },
  { id: 'q9r', who: 'R', path: 'receiver.protect', multi: true, showIf: askR, text: 'Anything we should go easy on?', hint: "Pick all that apply. We'll skip positions that load them.", options: [
    { value: 'knees', label: 'Knees · kneeling hurts' }, { value: 'hips', label: 'Hips · tight hips or a hip replacement' }, { value: 'wrists', label: 'Wrists · leaning on hands hurts' }, { value: 'nothing', label: 'Nothing', exclusive: true } ] },
  ...variantScreens('R'),
  { id: 'h2', type: 'handoff', who: 'G', showIf: together, text: 'GIVER, YOUR TURN', hint: "Your partner won't see these answers." },
  { id: 'q7', who: 'G', path: 'giver.length', showIf: askG, text: 'How long is your penis or toy when erect?', hint: 'Measured along the top, body to tip. Average is about 13 cm. Only used to match depth.', options: [
    { value: 'short', label: 'Under 11.5 cm' }, { value: 'avg', label: '11.5–15 cm' }, { value: 'long', label: 'Over 15 cm' }, { value: 'skip', label: 'Prefer not to say' } ] },
  { id: 'q7a', who: 'G', path: 'giver.extra', multi: true, showIf: askG, text: 'Does extra touch make it better for you?', hint: 'Anything besides the penetration itself. Pick all that apply.', options: [
    { value: 'none', label: 'No, penetration is enough', exclusive: true }, { value: 'balls', label: 'Balls touched or held' },
    { value: 'perineum', label: 'Pressure just behind the balls', note: 'the perineum' },
    { value: 'base', label: 'The base pressing on my clitoris', note: 'with a strap-on' },
    { value: 'vibrator', label: 'A vibrator on me at the same time' }, { value: 'other', label: 'Something else' } ] },
  { id: 'q8g', who: 'G', path: 'giver.back', showIf: askG, text: 'Does sex ever bother your lower back?', hint: 'Tell us what makes it worse, not where it hurts.', options: BACK },
  { id: 'q9g', who: 'G', path: 'giver.protect', multi: true, showIf: askG, text: 'Anything we should go easy on?', hint: "Pick all that apply. We'll skip positions that load them.", options: [
    { value: 'knees', label: 'Knees · kneeling hurts' }, { value: 'hips', label: 'Hips · tight or replaced' }, { value: 'wrists', label: 'Wrists · leaning on hands hurts' }, { value: 'nothing', label: 'Nothing', exclusive: true } ] },
  ...variantScreens('G'),
  { id: 'h3', type: 'handoff', who: 'both', showIf: (a) => together(a) && !tried(a).length, kicker: 'TOGETHER AGAIN', text: 'BACK TO BOTH OF YOU', hint: 'One last question.' },
  { id: 'q10b', who: 'both', path: 'pace', showIf: (a) => !tried(a).length, text: 'What pace do you usually enjoy?', hint: 'Sets the starting rhythm.', options: [
    { value: 'slow', label: 'Slow' }, { value: 'medium', label: 'Medium' }, { value: 'fast', label: 'Fast' }, { value: 'build', label: 'Slow, then faster' }, { value: 'unknown', label: 'No idea' } ] },
];

/** Asked every visit, ~15 seconds, all on one screen. */
export const TONIGHT = [
  { id: 't1', path: 'lead', text: 'Who leads?', options: [
    { value: 'giver', label: 'Giver' }, { value: 'receiver', label: 'Receiver' }, { value: 'turns', label: 'Turns' } ] },
  { id: 't2', path: 'energy', text: 'Energy', options: [
    { value: 'lazy', label: 'Lazy' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' } ] },
  { id: 't3', path: 'novelty', text: 'Familiar or new?', options: [
    { value: 'favourites', label: 'Favourites' }, { value: 'new', label: 'New' }, { value: 'surprise', label: 'Surprise' } ] },
  { id: 't4', path: 'eye', text: 'Face to face?', options: [
    { value: 'yes', label: 'Yes' }, { value: 'either', label: 'Either' }, { value: 'no', label: 'Without' } ] },
];
