// @ts-check
// Partner pairing by invite code. Pure helpers shared by the app and the server.
// Flow: A answers shared + own part -> server makes a code -> B installs, enters the code,
// answers only their own part -> both phones merge the halves and run the same formula locally.

export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
export const CODE_RE = /^[A-HJKMNP-Z2-9]{3}-?[A-HJKMNP-Z2-9]{3}$/;
export const MAX_PART_BYTES = 8000;

/** @param {(n: number) => Uint8Array} [randomBytes] */
export function makeCode(randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const b = randomBytes(6);
  const s = Array.from(b, (x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
  return `${s.slice(0, 3)}-${s.slice(3)}`;
}

/** Users type codes sloppily: lower case, spaces, a missing dash. */
export function normalizeCode(input) {
  const s = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length !== 6) return null;
  const code = `${s.slice(0, 3)}-${s.slice(3)}`;
  return CODE_RE.test(code) ? code : null;
}

/** The person who joins takes the other role. "switch" counts as receiver for tonight. */
export const partnerRole = (role) => (role === 'giver' ? 'receiver' : 'giver');
export const sideOf = (role) => (role === 'giver' ? 'giver' : 'receiver');

const SHARED_KEYS = ['height', 'weight', 'favourite', 'pace', 'tried'];

/** What the inviter sends: the questions answered "together" plus their own half. */
export function splitAnswers(a) {
  const shared = {};
  for (const k of SHARED_KEYS) if (a[k] !== undefined) shared[k] = a[k];
  const side = sideOf(a.role);
  return { shared, side, part: a[side] || {} };
}

/** Both halves -> one answers object for the formula. Same result on both phones. */
export function mergePair({ shared = {}, receiver = {}, giver = {} }) {
  return { ...shared, mode: 'partner_away', paired: true, receiver: { anatomy: 'vaginal', ...receiver }, giver: { ...giver } };
}

/** Keep stored blobs small and boring. */
export function cleanPart(part) {
  if (!part || typeof part !== 'object' || Array.isArray(part)) return null;
  const s = JSON.stringify(part);
  return s.length <= MAX_PART_BYTES ? JSON.parse(s) : null;
}
