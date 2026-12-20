// @ts-check
export { POSITIONS, byId } from './positions.js';
export { buildProfile } from './profile.js';
export { recommend, scorePosition, gate, sim, matchPercent, DEFAULT_WEIGHTS } from './scoring.js';
export { applyFeedback } from './feedback.js';
export { QUESTIONS, TONIGHT } from './questions.js';
export { parseFavourite, parseFavouriteLocal, normalizeFavourite, favouritePrompt, PACE, DEPTH, ADJUST, MAX_TEXT } from './favourite.js';
export { makeCode, normalizeCode, partnerRole, sideOf, splitAnswers, mergePair, cleanPart } from './pairing.js';
export { VARIANTS, RATED, variantSignals, inferFeelMost, chooseVariant, variantById } from './variants.js';
export { parseOwnWay, parseOwnWayLocal, normalizeOwnWay, ownWayPrompt } from './ownway.js';
