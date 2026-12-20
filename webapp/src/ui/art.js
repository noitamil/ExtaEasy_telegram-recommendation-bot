// Abstract "glass" shapes for the light design. Deliberately non-figurative: no bodies, no photos
// (App Store 1.1.4 and image rights), just soft forms that read as warmth and closeness.
let n = 0;
const uid = () => `a${++n}`;

/** A frosted sphere. */
export function orb() {
  const id = uid();
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><defs>
<radialGradient id="${id}b" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#E4DFDA"/><stop offset="1" stop-color="#BEB6AE"/></radialGradient>
<radialGradient id="${id}h" cx="30%" cy="25%" r="30%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
<g class="float"><circle cx="64" cy="58" r="44" fill="url(#${id}b)"/><circle cx="64" cy="58" r="44" fill="url(#${id}h)"/>
<ellipse cx="66" cy="108" rx="34" ry="5" fill="#8C847C" opacity=".18"/></g></svg>`;
}

/** Two overlapping translucent rings — "us". */
export function rings() {
  const id = uid();
  return `<svg viewBox="0 0 140 120" aria-hidden="true"><defs>
<linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#CFC7BF" stop-opacity=".7"/></linearGradient>
<linearGradient id="${id}b" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#B9B0A7" stop-opacity=".65"/></linearGradient></defs>
<g class="float"><ellipse cx="56" cy="60" rx="36" ry="40" fill="none" stroke="url(#${id}a)" stroke-width="14"/>
<ellipse cx="86" cy="58" rx="36" ry="40" fill="none" stroke="url(#${id}b)" stroke-width="14" opacity=".9"/></g></svg>`;
}

/** A soft folded ribbon — "body". Abstract, not a figure. */
export function fold(dark = false) {
  const id = uid();
  const a = dark ? '#8C847C' : '#fff', b = dark ? '#2A2623' : '#B8AFA6';
  return `<svg viewBox="0 0 160 120" aria-hidden="true"><defs>
<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<g class="float"><path d="M10 96 C40 40, 70 110, 100 60 S150 20, 158 40 L158 120 L10 120 Z" fill="url(#${id})" opacity=".85"/>
<path d="M0 110 C30 70, 60 120, 96 82 S140 54, 160 70" fill="none" stroke="${a}" stroke-opacity=".7" stroke-width="2"/></g></svg>`;
}

/** Big soft hero wave for Today. */
export function wave() {
  const id = uid();
  return `<svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBF9F7"/><stop offset="1" stop-color="#CFC6BD"/></linearGradient>
<filter id="${id}s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter></defs>
<path d="M0 150 C80 120, 140 70, 220 96 S330 60, 360 30 L360 190 L0 190 Z" fill="#A79D93" opacity=".22" filter="url(#${id}s)"/>
<path class="float" d="M0 160 C70 128, 150 86, 230 108 S320 80, 360 52 L360 190 L0 190 Z" fill="url(#${id})"/></svg>`;
}

/** Thin concentric orbits for the "reading" screen, in ink. */
export function orbits() {
  const ring = (sign, op) => Array.from({ length: 14 }, (_, k) => {
    const rx = 100 - k * 3.6, ry = 18 + k * 3.6, rot = sign * (24 + k * 1.8);
    return `<ellipse cx="110" cy="110" rx="${rx}" ry="${ry.toFixed(1)}" transform="rotate(${rot.toFixed(1)} 110 110)" stroke-opacity="${op[k % op.length]}"></ellipse>`;
  }).join('');
  return `<svg aria-hidden="true" width="240" height="240" viewBox="0 0 220 220"><g class="spin" fill="none" stroke="#8A6448" stroke-width="0.7">${ring(1, [0.12, 0.2, 0.28, 0.36])}</g><g class="spin-r" fill="none" stroke="#4F5D78" stroke-width="0.7">${ring(-1, [0.12, 0.2, 0.28, 0.36])}</g></svg>`;
}

/** Tab icons (24px, stroke). */
export const ICONS = {
  today: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M4 11 12 4l8 7v9H4z"/></svg>',
  us: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M3 19c0-3 3-5 6-5s6 2 6 5M14 14c3 0 6 2 6 5" stroke-linecap="round"/></svg>',
  body: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="5" r="2.4"/><path d="M5 20c2-5 4-8 7-8s5 3 7 8M8 11l4 2 4-2"/></svg>',
  profile: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="8" r="3.4"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/></svg>',
  arrow: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
  heart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  heartFill: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  share: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M8 8l4-4 4 4M5 14v5h14v-5"/></svg>',
  people: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="9" r="3"/><circle cx="16" cy="9" r="3"/></svg>',
  lock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
};
