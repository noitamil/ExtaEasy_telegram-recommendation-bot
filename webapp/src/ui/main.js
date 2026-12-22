// ExtaEasy v0.2 — light design, three features (Today · Us · Body) + Profile. Vanilla JS.
// Same build runs on the web, as a Telegram Mini App and inside the iOS app (Capacitor).
import { QUESTIONS, TONIGHT, POSITIONS, byId, recommend, applyFeedback, splitAnswers, mergePair, normalizeCode, VARIANTS, parseOwnWay } from '../engine/index.js';
import { API_URL, APP_LINK } from '../config.js';
import { pairApi } from './pair.js';
import { voiceSupported, listen } from './voice.js';
import { poseSvg, RIBBON_SVG } from './poses.js';
import { track, trackAppOpened, setAnalyticsConsent, setCoupleId } from './analytics.js';
import { insightForDay, dayIndex } from '../content/insights.js';
import { questionForDay, SKIP_REASONS, PARTNER_QUESTIONS } from '../content/questions.js';
import { orb, rings, fold, wave, orbits, ICONS } from './art.js';
import { initTelegram, tgHaptic, tgShare, tgStartParam } from './telegram.js';
import { PORTRAIT, PORTRAIT_TEXTS, MARKS, ZONE_MARKS, portraitDone } from '../content/portrait.js';

initTelegram();
// An invite opened from Telegram (t.me/extaeasy_app/link?startapp=CODE) lands here with the code.
const START_CODE = normalizeCode(tgStartParam() || new URLSearchParams(location.search).get('startapp') || '');
const app = document.getElementById('app');
const STORE = 'extaeasy.v1';
const SOLO_KEY = 'extaeasy.solo_email';
const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch { /* private mode */ } };

let store = load();
// v0.1 users already went through the old onboarding (account + answers): don't make them do it again.
if (store.onboarded === undefined && store.account && store.answers?.mode) store.onboarded = true;
setAnalyticsConsent(store.consent?.analytics, { decided: !!store.consent });
setCoupleId(store.coupleId);
trackAppOpened();
let answers = store.answers || freshAnswers();
let tonight = {};
let result = null;
let bodySession = null; // { start, viewed:Set } for biomechanics_session_completed
let route = startRoute();

function freshAnswers() { return { mode: 'partner_away', receiver: { anatomy: 'vaginal' }, giver: {}, favourite: {} }; }
function startRoute() {
  if (START_CODE && !store.pair) return { name: 'join', code: START_CODE, auto: true };
  if (!store.onboarded) return { name: 'splash' };
  if (!store.consent?.sensitive) return { name: 'consent', resume: true };
  if (store.pair && !store.pair.done && store.pair.submitted) return { name: 'waiting' };
  return { name: 'learn' };
}
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const today = () => dayIndex(new Date());
const secs = (from) => Math.max(0, Math.round((Date.now() - from) / 1000));

const INTRO = [
  ['Learn yourself first.', 'What turns you on, what doesn’t, where you’re comfortable. A private portrait, just for you.', 'Continue'],
  ['Then bring your partner.', 'Connect through Telegram. Answer privately, reveal together, plan the evening as two.', 'Continue'],
  ['Fitted to your bodies.', 'Positions, angles and pace from biomechanics research, tuned to the two of you. 18+ only.', 'Begin'],
];

/* ---------- helpers ---------- */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== undefined && v !== null && v !== false) el.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}
const getPath = (o, p) => p.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
function setPath(o, p, v) { const ks = p.split('.'); let x = o; ks.slice(0, -1).forEach((k) => { x[k] = x[k] && typeof x[k] === 'object' ? x[k] : {}; x = x[k]; }); x[ks.at(-1)] = v; }
// The mode question is asked in the main onboarding; a partner who joined by code answers only their own half.
const visibleQuestions = () => QUESTIONS.filter((q) => (!q.showIf || q.showIf(answers)) && q.id !== 'q0' && !(answers.joined && q.who === 'both'));
// Line drawings recoloured for the light background: receiver clay, giver slate.
const pose = (id, w = 180, hgt = 110, stroke = 1.4) => h('span', { class: 'pose', html: poseSvg(id, { width: w, height: hgt, stroke }).replaceAll('#EBDCC6', '#A4795A').replaceAll('#A9B8FF', '#5C6B88').replaceAll('#E9EEF8', '#1C1A18') });
const fmtDate = (iso, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(iso).toLocaleDateString('en-GB', o).toUpperCase();
const MODE_LABEL = { steady: 'steady', shallowing: 'shallow', rocking: 'rocking', angling: 'angled', 'slow-deep': 'slow & deep' };
const meta = (it) => `${it.stage} · ${it.variant ? it.variant.label.toLowerCase() : it.rhythm.buildTo ? 'build up' : MODE_LABEL[it.rhythm.mode] || it.rhythm.mode} · ${it.rhythm.buildTo ? `${it.rhythm.bpm}–${it.rhythm.buildTo}` : it.rhythm.bpm} bpm`;
const isExclusive = (o) => o.exclusive || o.value === 'nothing' || o.value === 'none';

const btn = (label, onclick, cls = '') => h('button', { class: `btn ${cls}`.trim(), onclick }, label);
const link = (label, onclick) => h('button', { class: 'link', onclick }, label);
const spacer = () => h('div', { class: 'spacer' });
const art = (svg, cls = 'art') => h('span', { class: cls, html: svg });
const backBtn = (onclick) => h('button', { class: 'back', 'aria-label': 'Back', onclick, html: '<svg width="22" height="22" viewBox="0 0 20 20"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path></svg>' });
const topBar = (onBack, mid = h('div'), right = h('div', { style: 'width:40px' })) => h('div', { class: 'top' }, onBack ? backBtn(onBack) : h('div', { style: 'width:40px' }), mid, right);
const brandTop = () => h('div', { class: 'top brand' }, h('div', { class: 'logo sm' }, 'ExtaEasy', h('span', { class: 'dot' }, '.')),
  h('button', { class: 'iconbtn', 'aria-label': 'Partner', html: ICONS.people, onclick: () => go({ name: 'invite' }) }));
const whoLabel = (who) => who === 'R' ? h('div', { class: 'lbl r' }, 'Receiver · just for you')
  : who === 'G' ? h('div', { class: 'lbl g' }, 'Giver · just for you') : h('div', { class: 'lbl both' }, 'Together');

/* ---------- transitions ---------- */
let busy = false;
let pairTimer = null;
const BODY_ROUTES = new Set(['body', 'results', 'card', 'tonight', 'rate', 'diary', 'diaryEntry', 'reading']);
function go(next) {
  if (busy) return; busy = true;
  stopMetro(); clearTimeout(pairTimer);
  if (bodySession && BODY_ROUTES.has(route.name) && !BODY_ROUTES.has(next.name)) endBodySession();
  const cur = app.firstElementChild;
  if (cur) cur.classList.add('leave');
  setTimeout(() => { route = next; render(true); busy = false; }, cur && !reduced() ? 380 : 0);
}
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function render(animate = false) {
  const view = VIEWS[route.name]();
  view.classList.add('screen');
  view.dataset.screen = route.name;
  if (TABBED.has(route.name) && store.onboarded) view.append(tabBar());
  if (animate) view.classList.add('pre');
  app.replaceChildren(view);
  if (animate) { const enter = () => view.classList.remove('pre'); requestAnimationFrame(() => requestAnimationFrame(enter)); setTimeout(enter, 60); }
  view.querySelector('[autofocus]')?.focus();
}

/* ---------- tab bar ---------- */
const TABBED = new Set(['learn', 'today', 'us', 'body', 'tonight', 'results', 'diary', 'diaryEntry', 'profile', 'invite']);
function tabBar() {
  const tab = (label, name, target, icon = name) => h('button', { class: 'tab' + (activeTab() === name ? ' on' : ''), 'aria-current': activeTab() === name ? 'page' : null, onclick: () => activeTab() !== name && go(target()) },
    h('span', { html: ICONS[icon] }), label);
  return h('nav', { class: 'tabbar', 'aria-label': 'Main' },
    tab('LEARN', 'learn', () => ({ name: 'learn' }), 'today'),
    tab('BODY', 'body', () => ({ name: 'body' })),
    tab('US', 'us', () => ({ name: 'us' })),
    tab('PROFILE', 'profile', () => ({ name: 'profile' })));
}
const activeTab = () => (['learn', 'today'].includes(route.name) ? 'learn' : route.name.startsWith('us') ? 'us' : ['profile', 'invite'].includes(route.name) ? 'profile' : 'body');

/* ---------- views ---------- */
const VIEWS = {
  /* ===== Main onboarding ===== */
  splash: () => h('section', {}, art(orb(), 'hero-art'),
    h('div', { class: 'logo', style: 'margin-top:28px' }, 'ExtaEasy', h('span', { class: 'dot' }, '.')),
    h('p', { class: 'p' }, 'Daily closeness, honest questions and positions fitted to both of your bodies.'),
    spacer(),
    btn('Begin', () => { store.onboardStart = Date.now(); save(); track('onboarding_started'); go({ name: 'age' }); }, 'solid'),
    link('I have an invite code', () => go({ name: 'join' })), h('p', { class: 'small' }, '18+ · private by design')),

  join: () => {
    const input = h('input', { value: route.code || '', class: 'field code', maxlength: '7', placeholder: 'K7Q-X4M', 'aria-label': 'Invite code', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', autofocus: true });
    const msg = h('p', { class: 'small', 'aria-live': 'polite' });
    const send = btn('Join', async () => {
      const code = normalizeCode(input.value);
      if (!code) { msg.textContent = 'Codes look like K7Q-X4M: 6 letters and numbers.'; return; }
      send.disabled = true; send.textContent = 'Checking…';
      const r = await pairApi.join(code);
      send.disabled = false; send.textContent = 'Join';
      if (!r.ok) { msg.textContent = r.error === 'not_found' ? "We can't find that code. Check it with your partner." : r.error === 'already_joined' ? 'Someone already joined with this code. Ask your partner for a new one.' : r.error === 'no_server' ? 'Invites are not switched on in this build yet.' : "Can't reach ExtaEasy right now. Check your connection."; return; }
      answers = { ...freshAnswers(), ...r.shared, mode: 'partner_away', role: r.side, joined: true };
      store.pair = { code: r.code, token: r.token, side: r.side, joined: true }; store.answers = answers;
      store.onboardStart = Date.now(); save();
      track('onboarding_started');
      track('partner_invite_accepted', { invite_id: shortHash(r.code) });
      go({ name: 'age' });
    }, 'solid');
    if (route.auto) { route.auto = false; setTimeout(() => send.click(), 300); }
    return h('section', {}, topBar(() => go({ name: 'splash' })), spacer(),
      h('h1', { class: 'hw' }, 'Join your partner'),
      h('p', { class: 'p' }, 'Enter the code your partner sent you. You answer only your own half, privately.'),
      h('div', { class: 'fieldwrap' }, input), msg, spacer(), send);
  },

  age: () => h('section', {}, topBar(() => go({ name: 'splash' })), spacer(),
    h('h1', { class: 'hw' }, 'Are you 18 or older?'),
    h('p', { class: 'p' }, 'ExtaEasy talks openly about sex between adults.'),
    spacer(), h('div', { class: 'stack' }, btn('Yes, I’m 18+', () => go({ name: 'intro', i: 0 }), 'solid'), btn('No', () => go({ name: 'underage' })))),

  underage: () => h('section', {}, spacer(), h('h1', { class: 'hw' }, 'See you later'),
    h('p', { class: 'p' }, 'ExtaEasy is for adults only.'), spacer(), link('Back', () => go({ name: 'splash' }))),

  intro: () => {
    const [t, b, cta] = INTRO[route.i];
    const last = route.i === INTRO.length - 1;
    const shapes = [orb, rings, () => fold(false)];
    return h('section', {}, h('div', { class: 'top' }, backBtn(() => go(route.i ? { name: 'intro', i: route.i - 1 } : { name: 'age' })), dots(route.i, INTRO.length), h('div', { style: 'width:40px' })),
      art(shapes[route.i](), 'hero-art'),
      h('h1', { class: 'hw xl pre-line' }, t), h('p', { class: 'p' }, b), spacer(),
      btn(cta, () => go(last ? { name: 'consent' } : { name: 'intro', i: route.i + 1 }), 'solid'));
  },

  mode: () => {
    const q0 = QUESTIONS.find((q) => q.id === 'q0');
    const pick = (o) => {
      answers.mode = o.value; store.answers = answers; save();
      if (o.soon) { go({ name: 'solo' }); return; }
      go({ name: 'consent' });
    };
    return h('section', {}, topBar(() => go({ name: 'intro', i: INTRO.length - 1 })),
      h('h1', { class: 'q' }, q0.text), h('p', { class: 'p' }, q0.hint),
      h('div', { class: 'opts' }, q0.options.map((o) => h('button', { class: `opt${answers.mode === o.value ? ' on' : ''}`, onclick: () => pick(o) },
        h('span', { class: 'olabel' }, o.label, o.soon && h('span', { class: 'soon' }, 'SOON')), o.note && h('small', {}, o.note)))),
      spacer());
  },

  solo: () => {
    const saved = (() => { try { return localStorage.getItem(SOLO_KEY); } catch { return null; } })();
    const input = h('input', { class: 'field', type: 'email', placeholder: 'you@example.com', 'aria-label': 'Email', autocomplete: 'email' });
    const msg = h('p', { class: 'small', 'aria-live': 'polite' }, saved ? `We'll write to ${saved}.` : '');
    return h('section', {}, topBar(() => go({ name: 'mode' })), art(orb(), 'hero-art'),
      h('h1', { class: 'hw' }, 'Solo is coming'),
      h('p', { class: 'p' }, "A version just for you: what fits your body, with or without a toy. Want a note when it's ready?"),
      h('div', { class: 'fieldwrap' }, input), msg, spacer(),
      btn("Tell me when it's ready", () => {
        const v = input.value.trim();
        if (!/^\S+@\S+\.\S+$/.test(v)) { msg.textContent = 'That email looks off.'; return; }
        try { localStorage.setItem(SOLO_KEY, v); } catch { /* */ }
        msg.textContent = "Thanks — we'll let you know.";
      }, 'solid'),
      link('Try it with a partner instead', () => { delete answers.mode; go({ name: 'mode' }); }));
  },

  consent: () => {
    const two = answers.mode === 'together';
    const st = (route.cst ||= { me: false, partner: false, stats: false });
    const box = (key, label) => h('button', { class: 'check' + (st[key] ? ' on' : ''), role: 'checkbox', 'aria-checked': String(st[key]), onclick: () => { st[key] = !st[key]; render(); } },
      h('span', { class: 'box', 'aria-hidden': 'true' }, st[key] ? '✓' : ''), h('span', {}, label));
    const ok = st.me && (!two || st.partner);
    const agree = () => {
      store.consent = { sensitive: new Date().toISOString(), people: two ? 2 : 1, analytics: st.stats, version: 2 };
      setAnalyticsConsent(st.stats); save();
      go(store.onboarded ? startRoute() : (store.account ? finishOnboardingRoute() : { name: 'auth' }));
    };
    return h('section', {}, topBar(() => go(store.onboarded ? { name: 'splash' } : answers.joined ? { name: 'intro', i: INTRO.length - 1 } : { name: 'mode' })),
      h('h1', { class: 'hw' }, 'Before we start'),
      h('p', { class: 'p' }, 'ExtaEasy works with what you tell us about your relationship, your sex life and your body. EU law treats this as sensitive data, so we need a clear yes.'),
      h('div', { class: 'block' },
        h('p', { class: 'p left' }, '· Your answers and your diary stay on this device.\n· Words you type or say may be read once by AI (xAI, USA) to understand them. Not stored.\n· If you invite a partner, your half waits on our server only until both of you have it, 7 days at most.\n· No ads, no selling, ever.\n· Change your mind any time in Profile → Privacy. That deletes everything.')),
      h('div', { class: 'checks' },
        box('me', 'I agree that ExtaEasy uses my answers about sex, my body and our relationship to personalise what it shows.'),
        two && box('partner', 'My partner is here, has read this and agrees too.'),
        box('stats', 'Optional: share anonymous usage stats. Which screens you use, never your answers.')),
      spacer(),
      h('button', { class: 'btn' + (ok ? ' solid' : ''), disabled: !ok, onclick: agree }, 'I agree'),
      link('Not now', () => go({ name: 'splash' })));
  },

  auth: () => {
    const create = (provider) => { store.account = { provider, at: new Date().toISOString(), stub: true }; save(); track('account_created', { signup_method: provider }); finishOnboarding(); };
    return h('section', {}, topBar(() => go({ name: 'consent' })), art(rings(), 'hero-art'),
      h('h1', { class: 'hw' }, 'Create your space'),
      h('p', { class: 'p' }, 'A free account keeps your diary, questions and partner link safe across devices.'),
      spacer(),
      h('div', { class: 'stack' },
        btn('Continue with Apple', () => create('apple'), 'solid'), // TODO real Sign in with Apple
        btn('Continue with Google', () => create('google')), // TODO real Google OAuth
        btn('Continue with email', () => go({ name: 'email' }))),
      h('p', { class: 'small' }, 'By continuing you agree to the Terms and Privacy Policy. We never post or share anything.'));
  },

  email: () => {
    // TODO real auth: send a 6-digit code from the backend and verify it. This stub accepts ANY 6 digits.
    const em = h('input', { class: 'field', type: 'email', placeholder: 'you@example.com', 'aria-label': 'Email', autocomplete: 'email', autofocus: true });
    const code = h('input', { class: 'field code', inputmode: 'numeric', maxlength: '6', placeholder: '••••••', 'aria-label': '6-digit code', autocomplete: 'one-time-code' });
    const msg = h('p', { class: 'small', 'aria-live': 'polite' }, 'Demo build: any 6 digits work.');
    return h('section', {}, topBar(() => go({ name: 'auth' })),
      h('h1', { class: 'hw' }, 'Your email'),
      h('p', { class: 'p' }, "We'll send a 6-digit code. No passwords to remember."),
      h('label', { class: 'lbl left' }, 'Email'), em, h('label', { class: 'lbl left' }, 'Code'), code, msg, spacer(),
      btn('Continue', () => {
        if (!/^\S+@\S+\.\S+$/.test(em.value.trim())) { msg.textContent = 'That email looks off.'; return; }
        if (!/^\d{6}$/.test(code.value.trim())) { msg.textContent = 'Enter the 6-digit code.'; return; }
        store.account = { provider: 'email', email: em.value.trim(), at: new Date().toISOString(), stub: true }; save();
        track('account_created', { signup_method: 'email' }); finishOnboarding();
      }, 'solid'));
  },

  /* ===== Learn yourself (portrait) ===== */
  learn: () => {
    const P = store.portrait || {};
    const done = portraitDone(P);
    const ins = insightForDay(new Date());
    const group = (mark) => PORTRAIT.flatMap((s) => s.items.filter(([id]) => P.marks?.[`${s.id}.${id}`] === mark).map(([, label]) => label));
    const chips = (list) => h('div', { class: 'chips', style: 'justify-content:flex-start;margin-top:10px' }, list.map((t) => h('span', { class: 'chip on', style: 'display:inline-flex;align-items:center' }, t)));
    const block = (title, list) => list.length ? h('div', { class: 'block' }, h('div', { class: 'lbl' }, title), chips(list)) : null;
    const pairCard = store.pair?.done || answers.paired
      ? h('button', { class: 'gcard', onclick: () => go({ name: 'us' }) }, art(rings()), h('div', { class: 'lbl' }, 'Connected'), h('h3', { style: 'margin-top:8px;max-width:72%' }, 'Tonight’s question'), h('span', { class: 'go', html: ICONS.arrow }))
      : h('button', { class: 'gcard', onclick: () => go(answers.done ? { name: 'invite' } : { name: 'body' }) }, art(rings()), h('div', { class: 'lbl' }, 'Partner'), h('h3', { style: 'margin-top:8px;max-width:72%' }, 'Connect your partner in Telegram'), h('span', { class: 'go', html: ICONS.arrow }));
    if (!done) return h('section', { class: 'feature' }, brandTop(),
      h('div', { style: 'margin-top:14px' }, h('span', { class: 'chiplabel' }, 'Learn yourself')),
      h('h1', { class: 'insight-title' }, 'Your portrait'),
      h('p', { class: 'insight-body' }, 'What turns you on, what doesn’t, where you like to be touched and what’s off limits. About 3 minutes. Only you see it.'),
      art(orb(), 'hero-art'),
      btn(P.marks ? 'Continue my portrait' : 'Start', () => go({ name: 'portrait', i: 0 }), 'solid'),
      h('button', { class: 'gcard dark', style: 'margin-top:16px', onclick: () => go({ name: 'body' }) }, art(fold(true)), h('h3', {}, 'Body'), h('p', { class: 'p' }, 'Positions, angles and pace that fit you'), h('span', { class: 'go', html: ICONS.arrow })),
      pairCard, spacer());
    return h('section', { class: 'feature' }, brandTop(),
      h('div', { style: 'margin-top:14px' }, h('span', { class: 'chiplabel' }, 'Your portrait')),
      h('h1', { class: 'insight-title' }, 'This is you'),
      block('Turns you on', group('yes')),
      block('Curious about', group('maybe')),
      block('Not for you', group('no')),
      P.texts?.hardno && h('div', { class: 'block' }, h('div', { class: 'lbl' }, 'Off limits'), h('p', { class: 'p left' }, P.texts.hardno)),
      P.texts?.present && h('div', { class: 'block' }, h('div', { class: 'lbl' }, 'Helps you be present'), h('p', { class: 'p left' }, P.texts.present)),
      link('Edit my portrait', () => go({ name: 'portrait', i: 0 })),
      h('button', { class: 'gcard dark', style: 'margin-top:16px', onclick: () => go({ name: 'body' }) }, art(fold(true)), h('h3', {}, 'Body'), h('p', { class: 'p' }, answers.done ? 'Your positions, angles and pace' : 'Positions, angles and pace that fit you'), h('span', { class: 'go', html: ICONS.arrow })),
      pairCard,
      h('button', { class: 'gcard', onclick: () => go({ name: 'today' }) }, h('div', { class: 'lbl' }, 'Today’s insight'), h('h3', { style: 'margin-top:8px;max-width:80%' }, ins.title), h('span', { class: 'go', html: ICONS.arrow })),
      spacer());
  },

  portrait: () => {
    const P = (store.portrait ||= { marks: {}, texts: {} });
    const steps = PORTRAIT.length + PORTRAIT_TEXTS.length;
    const i = route.i;
    const back = () => go(i ? { name: 'portrait', i: i - 1 } : { name: 'learn' });
    const next = () => { save(); go(i + 1 < steps ? { name: 'portrait', i: i + 1 } : { name: 'learn' }); };
    if (i < PORTRAIT.length) {
      const sec = PORTRAIT[i];
      const labels = sec.zones ? ZONE_MARKS : MARKS;
      const row = ([id, label]) => {
        const key = `${sec.id}.${id}`;
        return h('div', { style: 'width:100%;text-align:left;margin-top:16px' }, h('div', { style: 'font-size:15px;font-weight:500;margin-bottom:6px' }, label),
          h('div', { class: 'seg' }, Object.entries(labels).map(([v, t]) => h('button', { class: P.marks[key] === v ? 'on' : '', 'aria-pressed': String(P.marks[key] === v), onclick: () => { P.marks[key] = v; save(); haptic(); render(); } }, t))));
      };
      const all = sec.items.every(([id]) => P.marks[`${sec.id}.${id}`]);
      return h('section', {}, h('div', { class: 'top' }, backBtn(back), bar(i, steps), h('div', { style: 'width:40px' })),
        h('h1', { class: 'q' }, sec.title), h('p', { class: 'p' }, sec.hint),
        sec.items.map(row), spacer(),
        btn(all ? 'Next' : 'Mark all to continue', next, 'solid' + (all ? '' : ' muted')),
        all ? null : link('Skip for now', next));
    }
    const t = PORTRAIT_TEXTS[i - PORTRAIT.length];
    const ta = h('textarea', { class: 'field', rows: '5', placeholder: t.placeholder, 'aria-label': t.title });
    ta.value = P.texts[t.id] || '';
    ta.addEventListener('input', () => { P.texts[t.id] = ta.value.slice(0, 1000); save(); });
    return h('section', {}, h('div', { class: 'top' }, backBtn(back), bar(i, steps), h('div', { style: 'width:40px' })),
      h('h1', { class: 'q' }, t.title), h('p', { class: 'p' }, t.hint),
      h('div', { class: 'fieldwrap' }, ta), spacer(),
      btn(i + 1 < steps ? 'Next' : 'See my portrait', next, 'solid'));
  },

  /* ===== Feature A — Today (Daily Insight) ===== */
  today: () => {
    const day = today();
    const ins = insightForDay(new Date());
    const I = (store.insights ||= { saved: [], feedback: {}, generated: {}, read: {}, completed: {} });
    if (!I.generated[day]) { I.generated[day] = ins.id; save(); track('daily_insight_generated', { insight_id: ins.id, insight_category: ins.category, content_type: 'text', generation_version: 'library_v1' }); }
    insightTimers(ins, day);
    const saved = I.saved.includes(ins.id);
    const fb = I.feedback[ins.id];
    const share = async () => {
      const text = `${ins.title} ${ins.body}\n— ExtaEasy`;
      let channel = 'share_sheet';
      if (tgShare(text)) channel = 'telegram';
      else if (navigator.share) { try { await navigator.share({ title: 'ExtaEasy', text }); } catch { return; } }
      else { try { await navigator.clipboard.writeText(text); channel = 'copy'; } catch { return; } }
      track('daily_insight_shared', { insight_id: ins.id, share_channel: channel }); completeInsight(ins, day);
    };
    const q = questionForDay(day);
    const qe = (store.us || {})[day];
    const qState = qe?.skipped ? 'Skipped today' : qe?.me && qe?.partner ? (qe.revealed ? 'Revealed together' : 'Ready to reveal') : qe?.me ? 'Waiting for your partner' : q.text;
    const last = (store.diary || []).at(-1);
    const bodySub = !answers.done ? 'Positions, angles and pace for your bodies' : last && !last.rated ? 'How was your last evening?' : 'Tonight’s three, fitted to you';
    return h('section', { class: 'feature' }, brandTop(),
      h('div', { class: 'date' }, fmtDate(new Date().toISOString(), { weekday: 'short', month: 'short', day: 'numeric' })),
      h('div', { style: 'margin-top:14px' }, h('span', { class: 'chiplabel' }, 'Today’s insight')),
      h('h1', { class: 'insight-title' }, ins.title),
      h('p', { class: 'insight-body' }, ins.body),
      ins.source && h('div', { class: 'src' }, ins.source),
      h('div', { class: 'actions' },
        h('button', { class: 'iconbtn' + (saved ? ' on' : ''), 'aria-label': saved ? 'Saved' : 'Save', 'aria-pressed': String(saved), html: saved ? ICONS.heartFill : ICONS.heart, onclick: () => {
          if (saved) I.saved = I.saved.filter((x) => x !== ins.id); else { I.saved.push(ins.id); track('daily_insight_saved', { insight_id: ins.id, insight_category: ins.category }); completeInsight(ins, day); }
          save(); render();
        } }),
        h('button', { class: 'iconbtn', 'aria-label': 'Share', html: ICONS.share, onclick: share }),
        h('div', { class: 'spacer', style: 'min-height:0' }),
        fb ? h('span', { class: 'small', style: 'margin:0' }, fb === 1 ? 'Thanks — more like this.' : 'Noted — fewer like this.')
          : h('div', { class: 'seg' }, h('button', { onclick: () => feedbackInsight(ins, day, 1) }, 'Helpful'), h('button', { onclick: () => feedbackInsight(ins, day, 0) }, 'Not for us'))),
      art(wave(), 'hero-art'),
      h('button', { class: 'gcard', onclick: () => go({ name: 'us' }) }, art(rings()), h('div', { class: 'lbl' }, 'Tonight’s question'), h('h3', { style: 'margin-top:8px;max-width:72%' }, qState), h('span', { class: 'go', html: ICONS.arrow })),
      h('button', { class: 'gcard dark', onclick: () => go({ name: 'body' }) }, art(fold(true)), h('h3', {}, 'Body'), h('p', { class: 'p' }, bodySub), h('span', { class: 'go', html: ICONS.arrow })),
      spacer());
  },

  /* ===== Feature C — Us (Partner Questions) ===== */
  us: () => {
    const day = today();
    const q = questionForDay(day);
    const U = (store.us ||= {});
    const e = (U[day] ||= { qid: q.id });
    if (!e.generated) { e.generated = Date.now(); save(); track('partner_question_generated', { question_id: q.id, question_category: q.category, question_type: 'open_text', content_version: 'library_v1' }); }
    if (route.viewedDay !== day) { route.viewedDay = day; track('partner_question_viewed', { question_id: q.id, question_category: q.category }); }
    const history = Object.entries(U).filter(([d, x]) => Number(d) !== day && x.me && x.partner).sort((a, b) => b[0] - a[0]).slice(0, 10);
    const box = (cls, label, content, onclick, locked) => h(onclick ? 'button' : 'div', { class: `answerbox ${cls}${locked ? ' locked' : ''}`, onclick, style: onclick ? 'cursor:pointer;font:inherit;color:inherit' : null },
      h('div', { class: 'lbl', style: 'display:flex;justify-content:space-between' }, h('span', {}, label), locked && h('span', { html: ICONS.lock })), h('div', { class: 'txt' }, content));
    let body;
    if (e.skipped) body = [h('p', { class: 'p left' }, 'You skipped today’s question.'), link('Answer it after all', () => { delete e.skipped; save(); render(); })];
    else body = [
      e.me ? box('me', 'You', 'Answered · hidden until you both reply', null, true) : box('me', 'You', 'Your answer…', () => go({ name: 'usAnswer', who: 'me' })),
      e.partner ? box('them', 'Your partner', 'Answered · hidden until you both reply', null, true)
        : box('them', 'Your partner', e.me ? 'Pass the phone to your partner →' : 'Their answer is hidden until you both respond.', e.me ? () => go({ name: 'usPass' }) : null, !e.me),
      e.me && e.partner ? btn(e.revealed ? 'See your answers' : 'Reveal together', () => go({ name: 'usReveal', day }), 'solid') : null,
      !e.me || !e.partner ? link('Skip today', () => go({ name: 'usSkip' })) : null,
    ];
    return h('section', { class: 'feature' }, brandTop(),
      h('div', { class: 'lbl', style: 'margin-top:16px;display:flex;gap:6px;align-items:center' }, 'Today’s question', h('span', { html: ICONS.people })),
      h('h1', { class: 'insight-title' }, q.text),
      h('p', { class: 'insight-body' }, 'Answer privately. Reveal together.'),
      h('div', { style: 'margin-top:22px;display:flex;flex-direction:column;gap:10px;width:100%' }, body),
      history.length ? h('div', { class: 'lbl left', style: 'margin-top:30px' }, 'Your answers so far') : null,
      history.length ? h('div', { class: 'list' }, history.map(([d, x]) => h('button', { class: 'row', onclick: () => go({ name: 'usReveal', day: Number(d) }) },
        h('div', { class: 'rowtext' }, h('div', { class: 'meta' }, fmtDate(new Date(Number(d) * 86400000).toISOString())), h('div', { class: 'name' }, questionText(x.qid)))))) : null,
      spacer());
  },

  usPass: () => h('section', {}, topBar(() => go({ name: 'us' })), spacer(), h('span', { class: 'ribbon', html: RIBBON_SVG }),
    h('h1', { class: 'hw' }, 'Pass the phone'), h('p', { class: 'p' }, 'Your answer is hidden. Hand the phone to your partner so they can answer privately.'),
    spacer(), btn('I’m the partner — continue', () => go({ name: 'usAnswer', who: 'partner' }), 'solid')),

  usAnswer: () => {
    const day = today();
    const q = questionForDay(day);
    const e = ((store.us ||= {})[day] ||= { qid: q.id });
    const who = route.who;
    const st = (route.st ||= { start: Date.now(), started: false, voice: false });
    const status = h('p', { class: 'small', 'aria-live': 'polite' }, 'Stays on this device. Your partner sees it only when you reveal together.');
    const field = voiceField({ placeholder: 'Write or say your answer', value: '', label: 'Your answer', rows: 5, status, qid: q.id,
      onInput: (t) => { if (!st.started && t.trim()) { st.started = true; track('partner_answer_started', { question_id: q.id }); } },
      onVoice: () => { st.voice = true; } });
    field.ta.setAttribute('autofocus', '');
    const submit = btn('Save answer', () => {
      field.stop();
      const text = field.ta.value.trim();
      if (!text) { status.textContent = 'Write a few words first, or skip today.'; return; }
      e[who] = { text, at: Date.now() };
      save();
      track('partner_answer_submitted', { question_id: q.id, answer_type: st.voice ? 'voice' : 'text', time_to_submit_seconds: secs(st.start) });
      track('partner_answer_completed', { question_id: q.id });
      if (e.me && e.partner) {
        track('both_partners_answered', { question_id: q.id, completion_latency_seconds: Math.round(Math.abs(e.partner.at - e.me.at) / 1000) });
        go({ name: 'usReveal', day });
      } else go({ name: who === 'me' && answers.mode === 'together' ? 'usPass' : 'us' });
    }, 'solid');
    return h('section', {}, topBar(() => go({ name: 'us' })),
      h('div', { class: `lbl ${who === 'me' ? 'r' : 'g'}` }, who === 'me' ? 'You · private' : 'Your partner · private'),
      h('h1', { class: 'q' }, q.text), field.el, status, spacer(), submit);
  },

  usReveal: () => {
    const day = route.day ?? today();
    const e = (store.us || {})[day];
    if (!e?.me || !e?.partner) return VIEWS.us();
    if (!e.revealed) { e.revealed = Date.now(); save(); }
    const qid = e.qid;
    const disc = e.discussion;
    return h('section', {}, topBar(() => go({ name: 'us' })), art(rings(), 'hero-art'),
      h('h1', { class: 'q' }, questionText(qid)),
      h('div', { style: 'margin-top:20px;width:100%' },
        h('div', { class: 'answerbox me' }, h('div', { class: 'lbl' }, 'You'), h('div', { class: 'txt' }, e.me.text)),
        h('div', { class: 'answerbox them' }, h('div', { class: 'lbl' }, 'Your partner'), h('div', { class: 'txt' }, e.partner.text))),
      !disc && h('p', { class: 'p' }, 'Anything surprise you? Ask each other what’s behind your answers.'),
      disc === 'started' && h('p', { class: 'p' }, 'Take your time. Listen first, then ask: “tell me more about that”.'),
      disc === 'completed' && h('p', { class: 'p' }, 'Nice. This one’s saved in your answers.'),
      spacer(),
      !disc && btn('Let’s talk about it', () => { e.discussion = 'started'; save(); track('partner_discussion_started', { question_id: qid, discussion_entry_point: 'reveal' }); render(); }, 'solid'),
      disc === 'started' && btn('We talked about it', () => { e.discussion = 'completed'; save(); track('partner_discussion_completed', { question_id: qid, completion_method: 'button' }); render(); }, 'solid'),
      link('Back to Us', () => go({ name: 'us' })));
  },

  usSkip: () => {
    const day = today();
    const q = questionForDay(day);
    return h('section', {}, topBar(() => go({ name: 'us' })),
      h('h1', { class: 'q' }, 'Skip today’s question?'), h('p', { class: 'p' }, 'No pressure. A new one comes tomorrow.'),
      h('div', { class: 'opts' }, SKIP_REASONS.map(([v, l]) => h('button', { class: 'opt', onclick: () => {
        const e = ((store.us ||= {})[day] ||= { qid: q.id });
        e.skipped = v; save();
        track('partner_question_skipped', { question_id: q.id, skip_reason_category: v });
        go({ name: 'us' });
      } }, h('span', { class: 'olabel' }, l)))), spacer());
  },

  /* ===== Feature B — Body (Biomechanics) ===== */
  body: () => {
    if (!answers.done) {
      return h('section', { class: 'feature' }, brandTop(),
        h('div', { class: 'lbl', style: 'margin-top:16px' }, 'Body'),
        h('h1', { class: 'insight-title' }, 'Positions, angles and pace for your bodies.'),
        h('p', { class: 'insight-body' }, 'A few private questions for each of you, then three positions for tonight: the variation, the angle and the rhythm that fit you both.'),
        h('div', { class: 'poseframe', style: 'margin-top:22px' }, pose('rider', 260, 150, 1.4)),
        h('div', { class: 'block' }, h('p', { class: 'p left', style: 'margin:0' }, '· About 5 minutes, together or with a link\n· Based on biomechanics research\n· Your answers stay on this device')),
        spacer(),
        btn('Start', () => {
          store.bioStart = Date.now(); save();
          track('biomechanics_onboarding_started', { onboarding_version: 'v2', entry_point: route.from || 'body_tab' });
          go({ name: 'q', i: 0 });
        }, 'solid'));
    }
    if (result) return VIEWS.results();
    return VIEWS.tonight();
  },

  q: () => {
    const qs = visibleQuestions();
    const q = qs[route.i];
    if (!q) { finishProfile(); return h('section'); }
    const next = () => { const n = visibleQuestions(); route.i + 1 < n.length ? go({ name: 'q', i: route.i + 1 }) : finishProfile(); };
    const back = () => (route.i > 0 ? go({ name: 'q', i: route.i - 1 }) : go({ name: 'body' }));
    const top = h('div', { class: 'top' }, backBtn(back), bar(route.i, qs.length), h('div', { style: 'width:40px' }));

    if (q.type === 'handoff') return h('section', {}, top, spacer(), h('span', { class: 'ribbon', html: RIBBON_SVG }),
      h('div', { class: 'lbl', style: 'margin-top:24px' }, q.kicker || privateCount(qs, route.i)), h('h1', { class: 'hw' }, sentence(q.text)), q.hint && h('p', { class: 'p' }, q.hint),
      spacer(), btn(q.who === 'both' ? 'Continue' : 'I’m ready', next, 'solid'));

    if (q.type === 'variants') {
      const cur = getPath(answers, q.path) || {};
      const saveV = (patch) => setPath(answers, q.path, { ...(getPath(answers, q.path) || {}), ...patch });
      const chosen = cur.choice || null;
      const choose = (vid) => {
        const off = chosen === vid;
        const rate = Object.fromEntries(Object.entries(cur.rate || {}).filter(([, v]) => v === 'hurts'));
        if (!off && vid !== 'own') rate[vid] = 'best';
        saveV({ choice: off ? null : vid, rate });
        render();
      };
      const opts = [...VARIANTS[q.pid].map((v) => ({ value: v.id, label: v.label })), { value: 'own', label: 'My own way' }];
      const status = h('p', { class: 'small', 'aria-live': 'polite' });
      const own = voiceField({ placeholder: 'How you do it, and anything that hurts', value: cur.own || '', label: 'Your own way', rows: 3, onInput: (t) => saveV({ own: t }), status, qid: q.id });
      const pad = tapPad(cur.bpm, (bpm) => { saveV({ bpm, pace: bpm < 58 ? 'slow' : bpm < 85 ? 'medium' : 'fast' }); });
      const go2 = btn('Continue', async () => {
        own.stop();
        const text = chosen === 'own' || (own.ta.value || '').trim() ? (own.ta.value || '').trim() : '';
        saveV({ own: text });
        if (text) {
          go2.disabled = true; go2.textContent = 'Reading…';
          const r = await parseOwnWay(q.pid, text, { apiUrl: API_URL });
          const now = getPath(answers, q.path) || {};
          saveV({ rate: { ...r.rate, ...(now.rate || {}) }, pace: now.pace || r.pace || undefined, parsed: r.source });
          if (route.name !== 'q') return;
        }
        next();
      }, 'solid');
      return h('section', {}, top, whoLabel(q.who), h('div', { class: 'poseframe', style: 'margin-top:14px' }, pose(q.pid, 220, 128, 1.4)),
        h('h1', { class: 'q' }, `${byId[q.pid].name}: what feels best?`), h('p', { class: 'p' }, 'Pick the way you like most.'),
        h('div', { class: 'opts' }, opts.map((o) => h('button', { class: `opt${chosen === o.value ? ' on' : ''}`, 'aria-pressed': String(chosen === o.value), onclick: () => choose(o.value) },
          h('span', { class: 'olabel' }, o.label)))),
        chosen === 'own' && own.el,
        chosen === 'own' && h('p', { class: 'small' }, (API_URL ? 'AI reads this once to understand it. Nothing is stored on our servers.' : 'Stays on this device.') + (voiceSupported() ? ' Voice turns into text on your device.' : '')),
        status,
        h('div', { class: 'lbl', style: 'margin-top:28px' }, 'Your pace here'),
        h('p', { class: 'small', style: 'margin-top:6px' }, 'Tap the circle in the rhythm you move.'),
        pad, spacer(), go2, link('Skip', next));
    }

    const opts = q.optionsFrom === 'positions' ? POSITIONS.map((p) => ({ value: p.id, label: p.name, pose: p.id })) : q.options;
    const cur = getPath(answers, q.path);
    const pick = (o) => {
      if (q.multi) { setPath(answers, q.path, toggleMulti(cur, o, opts)); render(); return; }
      setPath(answers, q.path, o.value);
      next();
    };
    return h('section', {}, top, whoLabel(q.who),
      h('h1', { class: 'q' }, q.text), q.hint && h('p', { class: 'p' }, q.hint),
      h('div', { class: 'opts' },
        opts.map((o) => {
          const on = q.multi ? Array.isArray(cur) && cur.includes(o.value) : cur === o.value;
          return h('button', { class: `opt${on ? ' on' : ''}${o.tone ? ' ' + o.tone : ''}`, 'aria-pressed': String(on), onclick: () => pick(o) },
            o.pose && pose(o.pose, 54, 34, 1.8),
            h('span', { class: 'olabel' }, o.label), o.note && h('small', {}, o.note));
        })),
      q.footnote && h('p', { class: 'small' }, q.footnote), spacer(),
      q.multi && h('button', { class: 'btn solid', disabled: !(Array.isArray(cur) && cur.length), onclick: next }, 'Continue'));
  },

  reading: () => {
    setTimeout(() => { if (route.name === 'reading') computeAndShow(); }, reduced() ? 600 : 2600);
    return h('section', {}, spacer(), h('span', { class: 'orbits', html: orbits() }),
      h('h1', { class: 'hw', style: 'margin-top:30px' }, 'Reading your bodies'),
      h('p', { class: 'p' }, 'Matching angles, depth and pace to both of you.'),
      h('div', { class: 'loadbar' }, h('span')), spacer());
  },

  tonight: () => {
    const seg = (q) => h('div', {}, h('div', { class: 'qname' }, q.text),
      h('div', { class: 'seg', role: 'radiogroup', 'aria-label': q.text }, q.options.map((o) => {
        const on = tonight[q.path] === o.value;
        return h('button', { role: 'radio', 'aria-checked': String(on), class: on ? 'on' : '', onclick: () => { tonight[q.path] = o.value; render(); } }, o.label);
      })));
    const last = (store.diary || []).at(-1);
    return h('section', { class: 'feature' }, brandTop(),
      h('div', { class: 'date' }, fmtDate(new Date().toISOString())),
      h('h1', { class: 'insight-title' }, 'Tonight’s three'), h('p', { class: 'insight-body' }, 'Fifteen seconds. Skip any you like.'),
      last && !last.rated && h('button', { class: 'gcard row-card', style: 'margin-top:18px', onclick: () => go({ name: 'rate', id: last.id }) },
        h('div', {}, h('div', { class: 'lbl' }, 'Last evening'), h('div', { class: 'name', style: 'margin-top:4px' }, 'How was it? Rate it to sharpen tonight.')), h('span', { html: ICONS.arrow })),
      h('div', { class: 'segs' }, TONIGHT.map(seg)), spacer(),
      btn('Show tonight’s three', () => go({ name: 'reading' }), 'solid'),
      link('Our diary', () => go({ name: 'diary' })));
  },

  results: () => {
    const savedId = result.savedId;
    if (!bodySession) bodySession = { start: Date.now(), viewed: new Set() };
    return h('section', { class: 'feature' }, brandTop(),
      h('div', { class: 'date' }, fmtDate(new Date().toISOString())),
      h('h1', { class: 'insight-title' }, 'Tonight'),
      h('div', { class: 'list' }, result.items.map((it, i) => h('button', { class: 'row', onclick: () => go({ name: 'card', i }) },
        pose(it.id, 84, 52, 1.8), h('div', { class: 'rowtext' }, h('div', { class: 'name' }, it.name), h('div', { class: 'meta' }, meta(it)))))),
      spacer(),
      savedId ? btn('How was it?', () => go({ name: 'rate', id: savedId }), 'solid') : btn('Save to our diary', saveToDiary, 'solid'),
      link(savedId ? 'Saved to your diary' : 'Show three others', savedId ? () => go({ name: 'diary' }) : () => computeAndShow(true)));
  },

  card: () => {
    const it = result.items[route.i];
    const p = byId[it.id];
    if (route.viewed !== it.id) { route.viewed = it.id; bodySession?.viewed.add(it.id); track('position_viewed', { position_id: it.id, position_category: p?.family }); }
    const liked = (store.savedPositions || []).includes(it.id);
    return h('section', {},
      topBar(() => go({ name: 'results' }), h('div', { class: 'lbl' }, `${route.i + 1} / ${result.items.length}`),
        h('button', { class: 'iconbtn' + (liked ? ' on' : ''), 'aria-label': liked ? 'Saved' : 'Save position', 'aria-pressed': String(liked), html: liked ? ICONS.heartFill : ICONS.heart, onclick: () => {
          const s = new Set(store.savedPositions || []);
          if (liked) s.delete(it.id); else { s.add(it.id); track('position_saved', { position_id: it.id }); }
          store.savedPositions = [...s]; save(); render();
        } })),
      h('div', { class: 'poseframe' }, pose(it.id, 260, 160, 1.3)),
      h('h1', { class: 'hw' }, it.name),
      it.variant && h('div', { class: 'lbl', style: 'margin-top:10px' }, (it.variant.why === 'yours' ? 'Your way · ' : 'Try it · ') + it.variant.label),
      h('p', { class: 'p' }, it.technique),
      h('button', { class: 'metro', id: 'metro', 'aria-label': `Play the rhythm, ${it.rhythm.bpm} beats per minute`, onclick: () => toggleMetro(it.rhythm.bpm) },
        h('span', { class: 'bpm' }, String(it.rhythm.bpm)), h('span', { class: 'bpmu' }, 'BPM')),
      h('p', { class: 'small' }, 'tap to feel the rhythm'),
      h('div', { class: 'why' },
        h('p', {}, h('b', { class: 'r' }, 'For you · '), it.whyYou),
        h('p', {}, h('b', { class: 'g' }, 'For your partner · '), it.whyPartner),
        it.bodyNote && h('p', { class: 'dim' }, it.bodyNote)));
  },

  rate: () => {
    const entry = (store.diary || []).find((e) => e.id === route.id);
    if (!entry) return VIEWS.tonight();
    const item = entry.items.find((x) => x.stage === 'main') || entry.items[0];
    const st = (route.st ||= { receiver: 0, giver: 0, changes: [] });
    const dotsRow = (key, label, cls) => h('div', { class: 'rateRow' }, h('div', { class: `lbl ${cls}` }, label),
      h('div', { class: `rdots ${cls}`, role: 'radiogroup', 'aria-label': label }, [1, 2, 3, 4, 5].map((n) =>
        h('button', { role: 'radio', 'aria-checked': String(st[key] === n), 'aria-label': `${n} of 5`, class: n <= st[key] ? 'on' : '', onclick: () => { st[key] = n; render(); } }))));
    const CH = [['deeper', 'Deeper'], ['shallower', 'Shallower'], ['faster', 'Faster'], ['slower', 'Slower'], ['more_clit', 'More clitoral contact'], ['easier', 'Easier on the body']];
    const status = h('p', { class: 'small', 'aria-live': 'polite' });
    const note = voiceField({ placeholder: 'Anything to remember for next time', value: st.note || '', label: 'Note', rows: 2, onInput: (t) => { st.note = t; }, status, qid: 'rate' });
    return h('section', {}, topBar(() => go({ name: 'body' })),
      h('div', { class: 'lbl' }, fmtDate(entry.at, { day: 'numeric', month: 'long' })),
      h('h1', { class: 'hw' }, `How was ${item.name.toLowerCase()}?`),
      dotsRow('receiver', 'Receiver', 'r'), dotsRow('giver', 'Giver', 'g'),
      h('div', { class: 'lbl left', style: 'margin-top:24px' }, 'Next time'),
      h('div', { class: 'chips' }, CH.map(([v, l]) => {
        const on = st.changes.includes(v);
        return h('button', { class: 'chip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { st.changes = on ? st.changes.filter((x) => x !== v) : [...st.changes, v]; render(); } }, l);
      })),
      note.el, status, spacer(),
      h('button', { class: 'btn' + (st.receiver || st.giver ? ' solid' : ''), disabled: !(st.receiver || st.giver), onclick: () => { note.stop(); submitRating(entry, item, st); } }, 'Save'),
      link("We didn't try it", () => { entry.rated = 'skipped'; save(); go({ name: 'body' }); }));
  },

  diary: () => {
    const all = [...(store.diary || [])].reverse();
    const favOnly = route.fav;
    const list = favOnly ? all.filter((e) => e.score >= 4) : all;
    return h('section', { class: 'feature' }, topBar(() => go({ name: 'body' }), h('div', { class: 'lbl' }, 'Body')),
      h('h1', { class: 'insight-title', style: 'margin-top:0' }, 'Our diary'),
      h('div', { class: 'seg wide' },
        h('button', { class: favOnly ? '' : 'on', onclick: () => { route.fav = false; render(); } }, 'All evenings'),
        h('button', { class: favOnly ? 'on' : '', onclick: () => { route.fav = true; render(); } }, 'Our favourites')),
      list.length ? h('div', { class: 'list' }, list.map((e) => h('button', { class: 'drow', onclick: () => go({ name: 'diaryEntry', id: e.id }) },
        h('div', { class: 'dtop' }, h('span', { class: 'lbl' }, fmtDate(e.at, { day: 'numeric', month: 'long' })), h('span', { class: 'small', style: 'margin:0' }, e.rated === true ? `${e.score} / 5` : e.rated === 'skipped' ? 'skipped' : 'not rated')),
        h('div', { class: 'thumbs' }, e.items.map((it) => pose(it.id, 56, 34, 1.8))),
        h('div', { class: 'meta' }, e.items.map((it) => it.name).join(' · ')))))
        : h('p', { class: 'p', style: 'margin-top:40px' }, favOnly ? 'Rate an evening 4 or 5 and it lands here.' : 'Save tonight’s three and your evenings show up here.'),
      spacer());
  },

  diaryEntry: () => {
    const e = (store.diary || []).find((x) => x.id === route.id);
    if (!e) return VIEWS.diary();
    return h('section', { class: 'feature' }, topBar(() => go({ name: 'diary' }), h('div', { class: 'lbl' }, fmtDate(e.at, { weekday: 'long' }))),
      h('h1', { class: 'insight-title', style: 'margin-top:0' }, fmtDate(e.at, { day: 'numeric', month: 'long' })),
      h('div', { class: 'list' }, e.items.map((it) => h('div', { class: 'row static' }, pose(it.id, 84, 52, 1.8),
        h('div', { class: 'rowtext' }, h('div', { class: 'lbl' }, it.stage + (e.ratedItem === it.id ? ' · rated' : '')), h('div', { class: 'name' }, it.name),
          h('div', { class: 'meta' }, meta(it).split(' · ').slice(1).join(' · ') + (e.ratedItem === it.id && e.ratings ? ` · receiver ${e.ratings.receiver || '–'}/5, giver ${e.ratings.giver || '–'}/5` : '')))))),
      e.note && h('div', { class: 'block' }, h('div', { class: 'lbl' }, 'Your note'), h('p', { class: 'p left' }, e.note)),
      spacer(),
      btn('Repeat this evening', () => { result = { items: e.items }; go({ name: 'results' }); }, 'solid'),
      !e.rated && link('Rate it', () => go({ name: 'rate', id: e.id })));
  },

  /* ===== Partner invite (Body pairing) ===== */
  invite: () => {
    const p = store.pair;
    const msg = h('p', { class: 'small', 'aria-live': 'polite' }, route.err ? "Can't reach ExtaEasy right now. Check your connection and try again." : '');
    const top = topBar(() => go({ name: 'profile' }));
    if (!pairApi.enabled()) return h('section', {}, top, art(rings(), 'hero-art'), h('h1', { class: 'hw' }, 'Invites are coming'),
      h('p', { class: 'p' }, 'Soon your partner will join from their own phone with a code. For now, do everything together on one phone and pass it back and forth.'), spacer(),
      btn('Back to Today', () => go({ name: 'today' }), 'solid'));
    if (answers.mode !== 'partner_away' && !p) return h('section', {}, top, art(rings(), 'hero-art'), h('h1', { class: 'hw' }, 'Invite your partner'),
      h('p', { class: 'p' }, 'To invite a partner to their own phone, switch to “send my partner a link” and answer your half of Body.'), spacer(),
      btn('Switch to a link', () => { answers.mode = 'partner_away'; answers.done = false; store.answers = answers; save(); go({ name: 'body' }); }, 'solid'));
    if (!answers.done) return h('section', {}, top, art(rings(), 'hero-art'), h('h1', { class: 'hw' }, 'Answer your half first'),
      h('p', { class: 'p' }, 'Your code appears after your Body questions.'), spacer(), btn('Go to Body', () => go({ name: 'body' }), 'solid'));
    if (!p?.code) {
      if (!route.creating && !route.err) {
        route.creating = true;
        const { shared, part } = splitAnswers(answers);
        pairApi.create(answers.role, shared, part).then((r) => {
          route.creating = false;
          if (r.ok) { store.pair = { code: r.code, token: r.token, side: r.side, submitted: true }; save(); }
          else route.err = r.error;
          if (route.name === 'invite') render();
        });
      }
      return h('section', {}, top, spacer(), h('h1', { class: 'hw' }, route.err ? 'No connection' : 'Making your code'), msg, spacer(),
        route.err ? btn('Try again', () => { route.err = null; render(); }, 'solid') : null);
    }
    const tgLink = `https://t.me/extaeasy_app/link?startapp=${p.code.replace('-', '')}`;
    const text = `Let's try ExtaEasy together. Open this and you're connected to me: ${tgLink}\n(or enter the code ${p.code})`;
    const copy = async () => { try { await navigator.clipboard.writeText(text); msg.textContent = 'Copied.'; track('partner_invited', { invite_channel: 'copy' }); } catch { msg.textContent = text; } };
    const share = async () => {
      if (tgShare(text)) { track('partner_invited', { invite_channel: 'telegram' }); return; }
      if (navigator.share) { try { await navigator.share({ title: 'ExtaEasy', text }); track('partner_invited', { invite_channel: 'share_sheet' }); } catch { /* cancelled */ } } else copy();
    };
    return h('section', {}, top,
      h('h1', { class: 'hw' }, 'Invite your partner'),
      h('p', { class: 'p' }, 'Send them the link in Telegram. It opens ExtaEasy and connects you. They answer their half privately, then your positions appear for both of you.'),
      h('div', { class: 'lbl', style: 'margin-top:30px' }, 'Your code'),
      h('div', { class: 'paircode', 'aria-label': `Code ${p.code.split('').join(' ')}` }, p.code),
      h('div', { class: 'block' }, h('div', { class: 'lbl' }, 'They will see'), h('p', { class: 'p left' }, '· Your three positions and the rhythm\n· Why each one fits them'),
        h('div', { class: 'lbl', style: 'margin-top:14px' }, "They won't see"), h('p', { class: 'p left' }, '· Your private answers\n· Your diary notes')),
      spacer(), btn('Send the code', share, 'solid'), link('Copy', copy), msg,
      p.done ? null : link("I'll wait for them", () => go({ name: 'waiting' })), link('Later', () => go({ name: 'learn' })));
  },

  waiting: () => {
    const p = store.pair;
    if (!p) return VIEWS.today();
    if (p.joined && !p.submitted && !route.sending) {
      route.sending = true;
      pairApi.submit(p.code, p.token, answers[p.side] || {}).then((r) => {
        route.sending = false;
        if (r.ok) { p.submitted = true; save(); route.err = null; } else route.err = r.error;
        if (route.name === 'waiting') render();
      });
    }
    if (p.submitted) schedulePairCheck();
    const mine = !p.joined;
    return h('section', {}, spacer(), h('span', { class: 'ribbon', html: RIBBON_SVG }),
      h('h1', { class: 'hw' }, mine ? 'Waiting for your partner' : 'Your half is in'),
      h('p', { class: 'p' }, mine ? `They need ExtaEasy and your code ${p.code}. Your three positions appear here the moment they finish.` : "Waiting for your partner's half. Your three positions appear here the moment it's in."),
      route.err && h('p', { class: 'small' }, "Can't reach ExtaEasy right now. We'll keep trying."),
      spacer(), mine && btn('Send the code again', () => go({ name: 'invite' }), 'solid'),
      link('See my half now', () => go({ name: 'reading' })), link('Go to Today', () => go({ name: 'today' })));
  },

  /* ===== Profile ===== */
  profile: () => {
    const s = (store.settings ||= {});
    const toggle = (key, label) => h('div', { class: 'srow' }, h('span', {}, label),
      h('button', { class: 'switch' + (s[key] ? ' on' : ''), role: 'switch', 'aria-checked': String(!!s[key]), 'aria-label': label, onclick: () => { s[key] = !s[key]; save(); render(); } }));
    const nav = (label, value, onclick) => h('button', { class: 'srow', onclick }, h('span', {}, label), h('span', { class: 'dim' }, value));
    const I = store.insights || {}, U = store.us || {};
    const together = Object.values(U).filter((x) => x.me && x.partner).length;
    const talked = Object.values(U).filter((x) => x.discussion === 'completed').length;
    const evenings = (store.diary || []).filter((e) => e.rated === true);
    const avg = evenings.length ? evenings.reduce((a, e) => a + (e.score || 0), 0) / evenings.length : 0;
    const mrow = (label, val, max, txt) => h('div', { class: 'mrow' }, h('span', {}, label), h('span', { class: 'mbar' }, h('i', { style: `width:${Math.round(Math.min(1, val / max) * 100)}%` })), h('span', { class: 'mval' }, txt));
    return h('section', { class: 'feature settings' }, h('div', { class: 'top brand' }, h('div', { class: 'logo sm' }, 'ExtaEasy', h('span', { class: 'dot' }, '.')), h('div')),
      art(rings(), 'hero-art'),
      h('div', { class: 'lbl', style: 'margin-top:6px' }, 'Relationship mirror'),
      h('h1', { class: 'insight-title', style: 'margin-top:6px' }, 'Your connection, so far'),
      h('div', { class: 'mirror' },
        mrow('Insights read', Object.keys(I.read || {}).length, 21, String(Object.keys(I.read || {}).length)),
        mrow('Answered together', together, 21, String(together)),
        mrow('Talked it through', talked, Math.max(1, together), String(talked)),
        mrow('Evenings rated', evenings.length, 10, evenings.length ? `${avg.toFixed(1)}★` : '0')),
      h('p', { class: 'small', style: 'font-style:italic' }, 'A portrait, not a score. Counted on this device only.'),
      h('div', { class: 'lbl left', style: 'margin-top:28px' }, 'Us'),
      h('div', { class: 'sgroup' },
        nav('Partner', store.pair?.done ? 'Connected' : 'Invite ›', () => go({ name: 'invite' })),
        nav('Our diary', `${(store.diary || []).length} ›`, () => go({ name: 'diary' })),
        nav('Edit our Body answers', '›', () => { answers.done = false; result = null; store.answers = answers; save(); go({ name: 'body' }); })),
      h('div', { class: 'lbl left' }, 'Privacy'),
      h('div', { class: 'sgroup' },
        toggle('faceId', 'Lock with Face ID'), toggle('hideSwitcher', 'Hide content in app switcher'), toggle('reminder', 'Daily reminder'),
        h('div', { class: 'srow' }, h('span', {}, 'Anonymous usage stats'),
          h('button', { class: 'switch' + (store.consent?.analytics ? ' on' : ''), role: 'switch', 'aria-checked': String(!!store.consent?.analytics), 'aria-label': 'Anonymous usage stats', onclick: () => {
            store.consent = { ...(store.consent || {}), analytics: !store.consent?.analytics }; setAnalyticsConsent(store.consent.analytics); save(); render();
          } })),
        h('button', { class: 'srow', onclick: () => { if (!route.withdraw) { route.withdraw = true; render(); return; } wipe(); } },
          h('span', {}, route.withdraw ? 'Tap again: withdraw and delete everything' : 'Data consent'), h('span', { class: 'dim' }, route.withdraw ? '' : 'Given · Withdraw ›'))),
      h('div', { class: 'lbl left' }, 'Account'),
      h('div', { class: 'sgroup' },
        nav('Account', store.account ? `${store.account.provider} ›` : 'Not signed in ›', () => go({ name: 'auth' })),
        h('button', { class: 'srow danger', onclick: () => { if (!route.confirm) { route.confirm = true; render(); return; } wipe(); } },
          h('span', {}, route.confirm ? 'Tap again to delete everything' : 'Delete my account and data'))),
      spacer());
  },
};

/* ---------- small pieces ---------- */
const MIC_SVG = '<svg width="18" height="18" viewBox="0 0 18 18"><rect x="6" y="2" width="6" height="10" rx="3" fill="none" stroke="currentColor" stroke-width="1.3"></rect><path d="M3.5 9a5.5 5.5 0 0 0 11 0M9 14.5V16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"></path></svg>';
const sentence = (t) => (t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t);
const questionText = (qid) => (QUESTION_BY_ID[qid] || {}).text || '';
const QUESTION_BY_ID = Object.fromEntries(PARTNER_QUESTIONS.map((q) => [q.id, q]));
function shortHash(s) { let x = 0; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x.toString(36); }

/** Tap the rhythm: median of the last taps -> BPM. Each tap is felt as a haptic. onSet(bpm) after 4+ taps. */
function tapPad(initial, onSet) {
  let taps = [];
  const num = h('span', { class: 'bpm' }, initial ? String(initial) : 'TAP');
  const pad = h('button', { class: 'metro tap', 'aria-label': 'Tap your pace. Tap at least four times.' }, num, h('span', { class: 'bpmu' }, initial ? 'BPM' : ''));
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const t = performance.now();
    if (taps.length && t - taps[taps.length - 1] > 2000) taps = [];
    taps.push(t);
    haptic();
    pad.classList.add('beat'); setTimeout(() => pad.classList.remove('beat'), 90);
    if (taps.length < 4) { num.textContent = String(4 - taps.length); pad.lastChild.textContent = 'MORE'; return; }
    const last = taps.slice(-9);
    const iv = last.slice(1).map((x, i) => x - last[i]).sort((x, y) => x - y);
    const bpm = Math.round(Math.max(30, Math.min(180, 60000 / iv[Math.floor(iv.length / 2)])));
    num.textContent = String(bpm); pad.lastChild.textContent = 'BPM';
    pad.setAttribute('aria-label', `Your pace: ${bpm} beats per minute. Tap again to change.`);
    onSet(bpm);
  });
  return pad;
}
/** Text area with a mic button (voice -> text on the device). */
function voiceField({ placeholder, value = '', label, rows = 4, onInput, onVoice, status }) {
  const ta = h('textarea', { class: 'field', rows: String(rows), placeholder, 'aria-label': label });
  ta.value = value;
  ta.addEventListener('input', () => onInput && onInput(ta.value));
  let stopVoice = null;
  const mic = voiceSupported() && h('button', { class: 'mic', 'aria-label': 'Speak instead of typing', 'aria-pressed': 'false', html: MIC_SVG, onclick: async () => {
    if (stopVoice) { stopVoice(); return; }
    const before = ta.value.trim();
    try {
      stopVoice = await listen({
        onText: (t) => { ta.value = before ? `${before} ${t}` : t; onInput && onInput(ta.value); },
        onEnd: () => { stopVoice = null; mic.classList.remove('on'); mic.setAttribute('aria-pressed', 'false'); },
      });
      onVoice && onVoice();
      haptic(); mic.classList.add('on'); mic.setAttribute('aria-pressed', 'true');
    } catch (e) {
      if (status) status.textContent = e.message === 'denied' ? 'Microphone is off for ExtaEasy. Turn it on in Settings, or use the keyboard mic.' : 'Voice is not available here. The keyboard mic works too.';
    }
  } });
  return { el: h('div', { class: 'fieldwrap' }, ta, mic), ta, stop: () => stopVoice && stopVoice() };
}
function privateCount(qs, i) {
  let n = 0;
  for (let k = i + 1; k < qs.length && qs[k].type !== 'handoff'; k++) n++;
  return `Next · ${n} private question${n === 1 ? '' : 's'}`;
}
function dots(i, n) { return h('div', { class: 'dots', 'aria-label': `Step ${i + 1} of ${n}` }, Array.from({ length: n }, (_, k) => h('span', { class: k === i ? 'on' : '' }))); }
function bar(i, n) { return h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(n), 'aria-valuenow': String(i + 1) }, h('span', { style: `width:${Math.round(((i + 1) / n) * 100)}%` })); }
function toggleMulti(cur, o, all) {
  let arr = Array.isArray(cur) ? [...cur] : [];
  if (arr.includes(o.value)) return arr.filter((x) => x !== o.value);
  if (isExclusive(o)) return [o.value];
  const excl = all.filter(isExclusive).map((x) => x.value);
  return [...arr.filter((x) => !excl.includes(x)), o.value];
}

/* ---------- Today: read / complete / feedback ---------- */
let insightTimer = null;
function insightTimers(ins, day) {
  clearTimeout(insightTimer);
  const I = store.insights;
  if (route.viewedDay !== day) { route.viewedDay = day; track('daily_insight_viewed', { insight_id: ins.id, insight_category: ins.category, placement: 'today_tab' }); }
  const start = Date.now();
  if (!I.read[day]) insightTimer = setTimeout(() => {
    if (route.name !== 'today') return;
    I.read[day] = ins.id; save();
    track('daily_insight_read', { insight_id: ins.id, read_percentage: 100 }); // short text: fully on screen; read = stayed 3 s
    insightTimer = setTimeout(() => { if (route.name === 'today') completeInsight(ins, day, start); }, 5000);
  }, 3000);
}
function completeInsight(ins, day, start = Date.now()) {
  const I = store.insights;
  if (I.completed[day]) return;
  I.completed[day] = ins.id; save();
  track('daily_insight_completed', { insight_id: ins.id, completion_time_seconds: secs(start) });
}
function feedbackInsight(ins, day, score) {
  store.insights.feedback[ins.id] = score === 1 ? 1 : -1; save();
  track('daily_insight_feedback', { insight_id: ins.id, feedback_score: score, feedback_type: 'helpful_binary' });
  completeInsight(ins, day); render();
}

/* ---------- flow logic ---------- */
function finishOnboardingRoute() { return answers.joined ? { name: 'body' } : { name: 'learn' }; }
function finishOnboarding() {
  store.onboarded = true;
  if (answers.mode === 'together' && !store.coupleId) {
    store.coupleId = uuid(); setCoupleId(store.coupleId);
    track('couple_created', { member_count: 2, creation_source: 'same_device' });
  }
  save();
  track('onboarding_completed', { onboarding_version: 'v2', duration_seconds: store.onboardStart ? secs(store.onboardStart) : undefined });
  track('profile_completed', { profile_completion_status: 'basic' });
  go(finishOnboardingRoute());
}
function finishProfile() {
  const wasDone = answers.done;
  answers.done = true;
  store.answers = answers; save();
  if (!wasDone) {
    track('biomechanics_onboarding_completed', { onboarding_version: 'v2', duration_seconds: store.bioStart ? secs(store.bioStart) : undefined });
    const cats = ['body'];
    if (Object.values(answers.receiver?.variants || {}).some((v) => v?.choice) || Object.values(answers.giver?.variants || {}).some((v) => v?.choice)) cats.push('variations');
    if (Object.values({ ...(answers.receiver?.variants || {}), ...(answers.giver?.variants || {}) }).some((v) => v?.bpm)) cats.push('tempo');
    track('biomechanics_profile_created', { profile_version: 'v2', preference_categories: cats });
  }
  if (answers.mode === 'partner_away' && !answers.paired && pairApi.enabled()) { go(store.pair?.joined ? { name: 'waiting' } : { name: 'invite' }); return; }
  go({ name: 'reading' });
}
function schedulePairCheck() {
  clearTimeout(pairTimer);
  pairTimer = setTimeout(async () => {
    const p = store.pair;
    if (route.name !== 'waiting' || !p || p.done) return;
    const r = await pairApi.status(p.code, p.token);
    if (route.name !== 'waiting') return;
    if (r.ok && r.complete) {
      answers = { ...mergePair(r), done: true };
      store.answers = answers; p.done = true;
      if (!store.coupleId) { store.coupleId = uuid(); setCoupleId(store.coupleId); track('couple_created', { member_count: 2, creation_source: 'invite' }); }
      save();
      go({ name: 'reading' });
      return;
    }
    route.err = r.ok ? null : r.error;
    schedulePairCheck();
  }, 4000);
}
function computeAndShow(reshuffle = false) {
  const couple = store.couple || {};
  const st = reshuffle && result ? { ...couple, recent: [...(couple.recent || []), ...result.items.map((i) => i.id)] } : couple;
  result = recommend(answers, tonight, st);
  store.firstResult = true; save();
  bodySession = bodySession || { start: Date.now(), viewed: new Set() };
  for (const it of result.items) track('position_recommended', { position_id: it.id, recommendation_type: reshuffle ? 'reshuffle' : 'tonight' });
  go({ name: 'results' });
}
function endBodySession() {
  if (!bodySession) return;
  track('biomechanics_session_completed', { session_duration_seconds: secs(bodySession.start), positions_viewed_count: bodySession.viewed.size });
  bodySession = null;
}
function saveToDiary() {
  const id = Date.now().toString(36);
  store.diary = [...(store.diary || []), { id, at: new Date().toISOString(), tonight: { ...tonight }, items: result.items, rated: false }];
  store.couple = { ...(store.couple || {}), recent: result.items.map((i) => i.id) };
  save();
  result.savedId = id; render();
}
function submitRating(entry, item, st) {
  const ratings = {}; if (st.receiver) ratings.receiver = st.receiver; if (st.giver) ratings.giver = st.giver;
  rate(item, ratings, st.changes);
  const vals = Object.values(ratings);
  Object.assign(entry, { rated: true, ratedItem: item.id, ratings, changes: st.changes, note: (st.note || '').trim(), score: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) });
  save();
  for (const [who, score] of Object.entries(ratings)) track('position_feedback_submitted', { position_id: item.id, feedback_type: `rating_${who}`, feedback_score: score });
  tonight = {}; result = null;
  go({ name: 'body' });
}
/** Feedback → engine learning. Exported for tests / console. */
export function rate(item, ratings, changes) {
  const full = item.contrib ? item : { ...item, contrib: [], match: item.match ?? 50 };
  store.couple = applyFeedback(store.couple || {}, full, ratings, changes); save();
}
function wipe() {
  try { Object.keys(localStorage).filter((k) => k.startsWith('extaeasy.')).forEach((k) => localStorage.removeItem(k)); } catch { /* */ }
  store = {}; answers = freshAnswers(); tonight = {}; result = null; setCoupleId(null); setAnalyticsConsent(false, { decided: false });
  go({ name: 'splash' });
}

/* ---------- haptics + metronome ---------- */
let nativeHaptics = null;
if (window.Capacitor?.isNativePlatform?.()) {
  import('@capacitor/haptics').then((m) => { nativeHaptics = m.Haptics; }).catch(() => {});
}
function haptic() {
  if (nativeHaptics) { nativeHaptics.impact({ style: 'MEDIUM' }).catch(() => {}); return; }
  if (tgHaptic('medium')) return;
  if (navigator.vibrate) navigator.vibrate(30);
}
let metro = null, ctx = null;
function toggleMetro(bpm) { metro ? stopMetro() : startMetro(bpm); }
function startMetro(bpm) {
  try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  const el = document.getElementById('metro');
  el?.classList.add('playing');
  const tick = () => {
    if (ctx) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 180; g.gain.setValueAtTime(0.12, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18); o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.2); }
    haptic();
    if (el) { el.classList.add('beat'); setTimeout(() => el.classList.remove('beat'), 160); }
  };
  tick(); metro = setInterval(tick, 60000 / bpm);
}
function stopMetro() { clearInterval(metro); metro = null; document.getElementById('metro')?.classList.remove('playing'); }

window.__ee = { get route() { return route; }, go, byId };
render();
