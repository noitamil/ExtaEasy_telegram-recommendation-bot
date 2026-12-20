// Product analytics — implements "COID — Product Event Tracking v1.0" (Event_Tracking.pdf), for PostHog.
// The ONLY place events leave from. Rules from the spec + GDPR Art. 9:
//  · every event: event_id (dedupe), event_name, timestamp (UTC ISO), user_id, session_id, platform, app_version; couple_id when paired
//  · NO answer text, intimate details or raw onboarding values: only the properties whitelisted below
//  · nothing is recorded or sent unless the person switched on "Anonymous usage stats"
//  · fire after the action succeeded, not on tap
import { POSTHOG_KEY, POSTHOG_HOST, APP_VERSION } from '../config.js';

const KEY = 'extaeasy.events';
const IDS = 'extaeasy.ids';
const MAX = 500;
const SESSION_GAP_MS = 30 * 60 * 1000;

/** Allowed properties per event (from the spec). Anything else is dropped before sending. */
export const SCHEMA = {
  app_opened: [], onboarding_started: [], onboarding_completed: ['onboarding_version', 'duration_seconds'],
  account_created: ['signup_method'], profile_completed: ['profile_completion_status'],
  partner_invited: ['invite_channel'], partner_invite_accepted: ['invite_id'], couple_created: ['member_count', 'creation_source'],
  subscription_viewed: ['placement', 'plan_shown'], subscription_started: ['plan_id', 'billing_period', 'currency'],
  subscription_cancelled: ['plan_id', 'cancellation_reason_category'],
  daily_insight_generated: ['insight_id', 'insight_category', 'content_type', 'generation_version'],
  daily_insight_viewed: ['insight_id', 'insight_category', 'placement'], daily_insight_read: ['insight_id', 'read_percentage'],
  daily_insight_completed: ['insight_id', 'completion_time_seconds'], daily_insight_saved: ['insight_id', 'insight_category'],
  daily_insight_shared: ['insight_id', 'share_channel'], daily_insight_feedback: ['insight_id', 'feedback_score', 'feedback_type'],
  biomechanics_onboarding_started: ['onboarding_version', 'entry_point'], biomechanics_onboarding_completed: ['onboarding_version', 'duration_seconds'],
  biomechanics_profile_created: ['profile_version', 'preference_categories'],
  position_recommended: ['position_id', 'recommendation_type'], position_viewed: ['position_id', 'position_category'],
  position_saved: ['position_id'], position_feedback_submitted: ['position_id', 'feedback_type', 'feedback_score'],
  biomechanics_session_completed: ['session_duration_seconds', 'positions_viewed_count'],
  partner_question_generated: ['question_id', 'question_category', 'question_type', 'content_version'],
  partner_question_viewed: ['question_id', 'question_category'], partner_answer_started: ['question_id'],
  partner_answer_submitted: ['question_id', 'answer_type', 'time_to_submit_seconds'], partner_answer_completed: ['question_id'],
  both_partners_answered: ['question_id', 'completion_latency_seconds'], partner_discussion_started: ['question_id', 'discussion_entry_point'],
  partner_discussion_completed: ['question_id', 'completion_method'], partner_question_skipped: ['question_id', 'skip_reason_category'],
};

let consent = false;
let decided = false; // has the person answered the stats question yet?
let pending = []; // events before that answer: kept in memory only, sent only if they say yes
let coupleId = null;

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
}));
function ids() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(IDS) || '{}'); } catch { /* */ }
  const now = Date.now();
  if (!s.user_id) s.user_id = uuid(); // anonymous install id, not the account email
  if (!s.session_id || !s.last || now - s.last > SESSION_GAP_MS) { s.session_id = uuid(); s.newSession = true; } else s.newSession = false;
  s.last = now;
  try { localStorage.setItem(IDS, JSON.stringify({ user_id: s.user_id, session_id: s.session_id, last: s.last })); } catch { /* */ }
  return s;
}
export const platform = () => (window.Telegram?.WebApp?.initData ? 'telegram' : window.Capacitor?.isNativePlatform?.() ? 'ios' : 'web');

export function setAnalyticsConsent(on, { decided: d = true } = {}) {
  consent = !!on; decided = d;
  if (consent) { const q = pending; pending = []; q.forEach((e) => send(e)); } else { pending = []; clearEvents(); }
}
export function setCoupleId(id) { coupleId = id || null; }

async function send(evt) {
  try {
    const log = JSON.parse(localStorage.getItem(KEY) || '[]');
    log.push(evt);
    localStorage.setItem(KEY, JSON.stringify(log.slice(-MAX)));
  } catch { /* storage off */ }
  if (!POSTHOG_KEY) return; // no key yet: events stay in the local log (see readEvents())
  try {
    await fetch(POSTHOG_HOST.replace(/\/$/, '') + '/capture/', {
      method: 'POST', headers: { 'content-type': 'application/json' }, keepalive: true,
      body: JSON.stringify({ api_key: POSTHOG_KEY, event: evt.event_name, distinct_id: evt.user_id, timestamp: evt.timestamp,
        properties: { ...evt, $insert_id: evt.event_id, $process_person_profile: false } }),
    });
  } catch { /* offline: dropped, never retried with a new id */ }
}

/** @param {keyof typeof SCHEMA | string} event @param {Record<string, any>} [props] */
export function track(event, props = {}) {
  if (!consent && decided) return;
  const allowed = SCHEMA[event];
  if (!allowed) return; // unknown events are not sent: the spec is the contract
  const s = ids();
  const safe = {};
  for (const k of allowed) {
    const v = props[k];
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') safe[k] = v;
    else if (Array.isArray(v) && v.every((x) => typeof x === 'string')) safe[k] = v.slice(0, 10);
  }
  const evt = { event_id: uuid(), event_name: event, timestamp: new Date().toISOString(), user_id: s.user_id, session_id: s.session_id,
    platform: platform(), app_version: APP_VERSION, ...(coupleId ? { couple_id: coupleId } : {}), ...safe };
  if (consent) send(evt); else if (pending.length < 50) pending.push(evt);
}

/** app_opened once per new session (30 min of inactivity starts a new one). */
export function trackAppOpened() { if (!consent && decided) return; const s = ids(); if (s.newSession) track('app_opened'); }

export function readEvents() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }
export function clearEvents() { try { localStorage.removeItem(KEY); } catch { /* */ } }
